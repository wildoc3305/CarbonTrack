from fastapi import FastAPI, Depends, UploadFile, File, HTTPException, WebSocket, WebSocketDisconnect
from contextlib import asynccontextmanager

from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
import shutil
import os
import asyncio
import io
import csv
from sqlalchemy.orm import Session
from database import engine, get_db, SessionLocal
from models import Base, DeviceReading
from mock_data import generate_all_readings, get_summary, get_historical_data
from ai import ask_ai, get_recommendations, explain_anomaly, generate_report
import influx_writer
from datetime import datetime

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start the background live data loop
    print("CORE: Initializing live data background task...", flush=True)
    task = asyncio.create_task(live_data_loop())
    yield
    # Shutdown
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass

app = FastAPI(lifespan=lifespan)
from fastapi.responses import JSONResponse
import traceback

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    return JSONResponse(
        status_code=500,
        content={
            "error": str(exc),
            "type": type(exc).__name__,
            "trace": traceback.format_exc()
        }
    )

Base.metadata.create_all(bind=engine)

# WebSocket Connection Manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"WS: Client connected. Active: {len(self.active_connections)}", flush=True)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            print(f"WS: Client disconnected. Active: {len(self.active_connections)}", flush=True)

    async def broadcast(self, data: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(data)
            except:
                pass

manager = ConnectionManager()

async def live_data_loop():
    from mock_data import generate_live_readings, live_buffer, get_summary
    while True:
        try:
            print("DEBUG: Generating live readings...", flush=True)
            readings = generate_live_readings()
            timestamp = datetime.utcnow()
            
            print(f"DEBUG: Saving {len(readings)} readings to SQLite...", flush=True)
            db = SessionLocal()
            try:
                for r in readings:
                    db_reading = DeviceReading(
                        device_name=r["device_name"],
                        watts=r["watts"],
                        co2_kg=r["co2_kg"],
                        status=r["status"],
                        timestamp=timestamp
                    )
                    db.add(db_reading)
                db.commit()
            except Exception as db_err:
                print(f"DEBUG: SQLite error: {db_err}", flush=True)
            finally:
                db.close()

            print("DEBUG: Writing to InfluxDB...", flush=True)
            try:
                influx_writer.write_readings(readings, timestamp)
            except Exception as influx_err:
                print(f"DEBUG: Influx error: {influx_err}", flush=True)

            print("DEBUG: Updating live buffer...", flush=True)
            live_buffer.append({"readings": readings, "timestamp": timestamp.isoformat()})
            
            # 4. Broadcast directly to all WebSocket clients
            summary = get_summary(readings)
            print(f"DEBUG: Broadcasting {len(readings)} readings via WebSocket", flush=True)
            await manager.broadcast({"devices": readings, "summary": summary})
            
        except Exception as e:
            print(f"WS Loop Error: {e}")
            import traceback
            traceback.print_exc()
            
        await asyncio.sleep(15)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.websocket("/ws/live")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    # Immediately push latest data so the chart renders on first load
    try:
        from mock_data import generate_live_readings, get_summary
        readings = generate_live_readings()
        summary = get_summary(readings)
        await websocket.send_json({"devices": readings, "summary": summary})
    except Exception as e:
        print(f"Initial WS push error: {e}")
    try:
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

@app.get("/")
def root():
    return {"status": "Carbon Tracker API running"}

@app.get("/api/devices")
def get_devices(db: Session = Depends(get_db)):
    readings = generate_all_readings()
    return readings

@app.get("/api/summary")
def get_summary_endpoint():
    readings = generate_all_readings()
    return get_summary(readings)

@app.get("/api/history/{device_name}")
def get_device_history(device_name: str, db: Session = Depends(get_db)):
    records = db.query(DeviceReading)\
        .filter(DeviceReading.device_name == device_name)\
        .order_by(DeviceReading.timestamp.desc())\
        .limit(20).all()
    return [
        {
            "watts": r.watts,
            "co2_kg": r.co2_kg,
            "status": r.status,
            "timestamp": r.timestamp.isoformat()
        } for r in records
    ]

@app.post("/api/ai/chat")
def chat(payload: dict, mode: str = "dataset"):
    from mock_data import generate_all_readings, live_buffer, get_summary
    if mode == "live" and len(live_buffer) > 0:
        readings = live_buffer[-1]["readings"]
    else:
        readings = generate_all_readings()
    summary = get_summary(readings)
    answer = ask_ai(payload["question"], readings, summary)
    return {"answer": answer}

@app.get("/api/ai/recommendations")
def recommendations(mode: str = "dataset"):
    from mock_data import generate_all_readings, live_buffer, get_summary
    if mode == "live" and len(live_buffer) > 0:
        readings = live_buffer[-1]["readings"]
    else:
        readings = generate_all_readings()
    summary = get_summary(readings)
    return {"recommendations": get_recommendations(readings, summary)}

@app.get("/api/ai/anomalies")
def anomalies(mode: str = "dataset"):
    from mock_data import generate_all_readings, live_buffer
    if mode == "live" and len(live_buffer) > 0:
        readings = live_buffer[-1]["readings"]
    else:
        readings = generate_all_readings()
    result = []
    for r in readings:
        explanation = explain_anomaly(r)
        result.append({**r, "explanation": explanation})
    return result

@app.get("/api/history")
def get_history(hours: int = 24):
    return get_historical_data(hours=hours)

@app.get("/api/daily")
def get_daily():
    from mock_data import get_daily_summary
    return get_daily_summary()

@app.get("/api/ai/report")
def report(mode: str = "dataset"):
    from mock_data import generate_all_readings, live_buffer, get_summary
    if mode == "live" and len(live_buffer) > 0:
        readings = live_buffer[-1]["readings"]
    else:
        readings = generate_all_readings()
    summary = get_summary(readings)
    return {"report": generate_report(readings, summary)}

def get_dynamic_thresholds():
    from mock_data import load_data
    df = load_data()
    
    # Calculate thresholds based on statistical distribution of the dataset
    mean_watts = df['Power_Usage_Watts'].mean()
    std_watts = df['Power_Usage_Watts'].std()
    
    # CO2 threshold: mean + 1 standard deviation (flags genuinely high usage)
    WATT_THRESHOLD = round(mean_watts + std_watts, 2)
    
    # CO2 threshold derived from watt threshold
    factor = 0.82  # fallback emission factor
    try:
        from mock_data import get_emission_factor
        factor = get_emission_factor()
    except:
        pass
    CO2_THRESHOLD = round((WATT_THRESHOLD / 1000) * factor, 4)
    
    return WATT_THRESHOLD, CO2_THRESHOLD

@app.get("/api/alerts")
def get_alerts():
    readings = generate_all_readings()
    
    WATT_THRESHOLD, CO2_THRESHOLD = get_dynamic_thresholds()
    
    alerts = []
    for r in readings:
        if r["co2_kg"] > CO2_THRESHOLD:
            alerts.append({
                "device": r["device_name"],
                "type": "co2",
                "message": f"{r['device_name']} exceeded CO₂ threshold — {r['co2_kg']} kg/hr (limit: {CO2_THRESHOLD} kg/hr)",
                "severity": "critical" if r["co2_kg"] > CO2_THRESHOLD * 1.3 else "high",
                "value": r["co2_kg"]
            })
        elif r["watts"] > WATT_THRESHOLD:
            alerts.append({
                "device": r["device_name"],
                "type": "watts",
                "message": f"{r['device_name']} high power draw — {r['watts']}W (limit: {WATT_THRESHOLD}W)",
                "severity": "high",
                "value": r["watts"]
            })
    return alerts

@app.get("/api/thresholds")
def get_thresholds():
    WATT_THRESHOLD, CO2_THRESHOLD = get_dynamic_thresholds()
    from mock_data import load_data
    df = load_data()
    return {
        "watt_threshold": WATT_THRESHOLD,
        "co2_threshold": CO2_THRESHOLD,
        "based_on": f"{df['Server_ID'].nunique()} servers, {len(df)} readings",
        "method": "mean + 1 standard deviation",
        "dataset_mean_watts": round(df['Power_Usage_Watts'].mean(), 2),
        "dataset_std_watts": round(df['Power_Usage_Watts'].std(), 2),
    }

@app.get("/api/forecast")
def forecast():
    from mock_data import get_forecast
    return get_forecast()


@app.get("/api/live/export")
def export_live_trace(db: Session = Depends(get_db)):
    # Pull chronological sequence from DB with a much higher limit
    records = db.query(DeviceReading).order_by(DeviceReading.timestamp.asc()).limit(20000).all()
    
    def generate():
        # 1. Output UTF-8 BOM explicitly as the first byte sequence
        yield b'\xef\xbb\xbf'
        
        # 2. Yield Header
        output = io.StringIO(newline='')
        writer = csv.writer(output, lineterminator='\r\n')
        writer.writerow(["ID", "Timestamp", "Device_Name", "Watts", "CO2_kg", "Status"])
        yield output.getvalue().encode('utf-8')
        
        # 3. Yield Rows in batches
        for r in records:
            output = io.StringIO(newline='')
            writer = csv.writer(output, lineterminator='\r\n')
            writer.writerow([r.id, r.timestamp.isoformat(), r.device_name, r.watts, r.co2_kg, r.status])
            yield output.getvalue().encode('utf-8')

    return StreamingResponse(
        generate(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=carbontrack_live_trace.csv"}
    )

@app.get("/api/live/forecast")
def live_forecast():
    from mock_data import get_live_forecast
    return get_live_forecast()

@app.post("/api/dataset/upload")
async def upload_dataset(file: UploadFile = File(...)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a .csv file.")
    
    from mock_data import CUSTOM_CSV_PATH, reset_dataset_cache
    import pandas as pd
    
    # Save the uploaded file
    try:
        with open(CUSTOM_CSV_PATH, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Basic validation to ensure the schema is correct
        df = pd.read_csv(CUSTOM_CSV_PATH)
        required_columns = {'Timestamp', 'Server_ID', 'Power_Usage_Watts'}
        if not required_columns.issubset(set(df.columns)):
            os.remove(CUSTOM_CSV_PATH) # Cleanup invalid file
            raise HTTPException(status_code=400, detail=f"Missing required columns. Found: {list(df.columns)}")
            
        reset_dataset_cache()
        from model_rf import invalidate_cache as invalidate_rf_cache
        invalidate_rf_cache()
        return {"status": "success", "message": "Dataset uploaded and activated successfully."}
        
    except Exception as e:
        if os.path.exists(CUSTOM_CSV_PATH):
            os.remove(CUSTOM_CSV_PATH) # Cleanup on failure
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")

@app.get("/api/test-model")
def test_model():
    """Tuned Random Forest accuracy (500 trees, lag + rolling features, 80/20 split)."""
    from mock_data import load_data
    from model_rf import get_rf_accuracy
    df = load_data()
    result = get_rf_accuracy(df)
    return {
        "model":    result["model"],
        "r2_score": result["r2_score"],
        "mae":      result["mae_watts"],
        "rating":   result["rating"],
    }

@app.get("/api/test-model-v2")
def test_model_v2():
    """Full RF accuracy report with feature importances and baseline comparison."""
    from mock_data import load_data
    from model_rf import get_rf_accuracy
    df = load_data()
    return get_rf_accuracy(df)

@app.get("/api/test-model-v3")
def test_model_v3():
    """RF per-server prediction sample — shows 3 next-step predictions."""
    from mock_data import load_data
    from model_rf import predict_next_watts
    df = load_data()
    server_ids = df['Server_ID'].unique().tolist()
    sample_server = server_ids[0]
    predictions = predict_next_watts(df, sample_server, steps=3)
    return {
        "model": "Random Forest (Tuned)",
        "server": sample_server,
        "next_3_predictions": predictions,
    }



@app.get("/api/model/accuracy")
def model_accuracy(db: Session = Depends(get_db)):
    import numpy as np
    import pandas as pd
    from sklearn.metrics import mean_absolute_error, r2_score

    results = {}

    # ── 1. CSV Forecast Model (Tuned Random Forest) ──────────────────
    try:
        from mock_data import load_data
        from model_rf import get_rf_accuracy
        df = load_data()
        rf = get_rf_accuracy(df)
        results["csv_forecast"] = {
            "model":       rf["model"],
            "r2_score":    rf["r2_score"],
            "mae_kg":      round(rf["mae_watts"] / 1000, 4),  # watts → approx kg CO2 scale
            "mae_watts":   rf["mae_watts"],
            "rating":      rf["rating"],
            "rating_color":rf["rating_color"],
            "data_points": rf["train_size"] + rf["test_size"],
            "method":      rf["method"],
            "top5_features": rf["top5_features"],
            "improvement_over_baseline": f"+{rf['improvement_pct']}% over 45% baseline",
        }
    except Exception as e:
        results["csv_forecast"] = {"error": str(e), "r2_score": None}

    # ── 2. Live Telemetry Model (Random Forest on live buffer) ──────────────────
    try:
        from mock_data import live_buffer, load_data, get_emission_factor
        from model_rf import get_rf_model, _engineer_features
        recent = list(live_buffer)[-30:]

        if len(recent) >= 6:
            df = load_data()
            model, features, le = get_rf_model(df)
            engineered, _ = _engineer_features(df, le=le, fit_le=False)
            factor = get_emission_factor()

            actuals_live, predictions_live = [], []
            server_ids = df['Server_ID'].unique().tolist()

            for item in recent:
                for reading in item['readings']:
                    sid = reading['device_name']
                    rows = engineered[engineered['Server_ID'] == sid]
                    if rows.empty:
                        continue
                    last_row = rows.iloc[[-1]]
                    pred_w = float(model.predict(last_row[features])[0])
                    predictions_live.append((pred_w / 1000) * factor)
                    actuals_live.append(reading['co2_kg'])

            if len(actuals_live) >= 2:
                r2_live = r2_score(actuals_live, predictions_live)
                mae_live = mean_absolute_error(actuals_live, predictions_live)
                results["live_forecast"] = {
                    "model": "Random Forest (Tuned)",
                    "r2_score": round(r2_live, 3),
                    "mae_kg": round(mae_live, 4),
                    "rating": "Good" if r2_live > 0.85 else "Acceptable" if r2_live > 0.7 else "Poor",
                    "rating_color": "#22c55e" if r2_live > 0.85 else "#f59e0b" if r2_live > 0.7 else "#ef4444",
                    "buffer_size": len(recent),
                    "method": "RF on live buffer readings"
                }
            else:
                results["live_forecast"] = {"error": "Not enough buffer data", "r2_score": None}
        else:
            results["live_forecast"] = {"error": f"Only {len(recent)} readings in buffer, need 6+", "r2_score": None}
    except Exception as e:
        results["live_forecast"] = {"error": str(e), "r2_score": None}

    return results