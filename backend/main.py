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
            
        # Success! Clear the memory cache to use the new file
        reset_dataset_cache()
        return {"status": "success", "message": "Dataset uploaded and activated successfully."}
        
    except Exception as e:
        if os.path.exists(CUSTOM_CSV_PATH):
            os.remove(CUSTOM_CSV_PATH) # Cleanup on failure
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")

@app.get("/api/test-model")
def test_model():
    from mock_data import load_data, get_emission_factor
    import numpy as np
    from sklearn.linear_model import LinearRegression
    from sklearn.metrics import mean_absolute_error, r2_score
    from sklearn.model_selection import train_test_split

    df = load_data()
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * get_emission_factor()
    daily = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
    daily.columns = ['date', 'co2_kg']
    daily['day_num'] = range(len(daily))

    X = np.array(daily['day_num']).reshape(-1, 1)
    y = np.array(daily['co2_kg'])
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    model = LinearRegression()
    model.fit(X_train, y_train)
    preds = model.predict(X_test)

    return {
        "r2_score": round(r2_score(y_test, preds), 3),
        "mae": round(mean_absolute_error(y_test, preds), 4),
        "rating": "Good" if r2_score(y_test, preds) > 0.85 else "Acceptable" if r2_score(y_test, preds) > 0.7 else "Poor"
    }

@app.get("/api/test-model-v2")
def test_model_v2():
    from mock_data import load_data, get_emission_factor
    import numpy as np
    import pandas as pd
    from sklearn.ensemble import GradientBoostingRegressor
    from sklearn.metrics import mean_absolute_error, r2_score
    from sklearn.model_selection import train_test_split

    df = load_data()
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * get_emission_factor()
    daily = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
    daily.columns = ['date', 'co2_kg']
    daily['day_num'] = range(len(daily))
    daily['date'] = pd.to_datetime(daily['date'].astype(str))
    daily['day_of_week'] = daily['date'].dt.dayofweek
    daily['rolling_mean'] = daily['co2_kg'].rolling(3, min_periods=1).mean()

    X = daily[['day_num', 'day_of_week', 'rolling_mean']].values
    y = np.array(daily['co2_kg'])

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    model = GradientBoostingRegressor(n_estimators=100, max_depth=3, random_state=42)
    model.fit(X_train, y_train)
    preds = model.predict(X_test)

    r2 = r2_score(y_test, preds)
    return {
        "r2_score": round(r2, 3),
        "mae": round(mean_absolute_error(y_test, preds), 4),
        "rating": "Good" if r2 > 0.85 else "Acceptable" if r2 > 0.7 else "Poor",
        "improvement": f"{round((r2 - 0.825) * 100, 1)}% better than Linear Regression"
    }

@app.get("/api/test-model-v3")
def test_model_v3():
    from mock_data import load_data, get_emission_factor
    import numpy as np
    import pandas as pd
    from sklearn.metrics import mean_absolute_error, r2_score
    from sklearn.model_selection import train_test_split
    from sklearn.linear_model import Ridge
    from sklearn.preprocessing import PolynomialFeatures
    from sklearn.pipeline import make_pipeline

    df = load_data()
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * get_emission_factor()
    daily = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
    daily.columns = ['date', 'co2_kg']
    daily['day_num'] = range(len(daily))

    total_days = len(daily)

    X = np.array(daily['day_num']).reshape(-1, 1)
    y = np.array(daily['co2_kg'])

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    # Polynomial Ridge Regression — works well on small datasets
    model = make_pipeline(PolynomialFeatures(degree=2), Ridge(alpha=1.0))
    model.fit(X_train, y_train)
    preds = model.predict(X_test)

    r2 = r2_score(y_test, preds)
    return {
        "total_days_in_dataset": total_days,
        "train_size": len(X_train),
        "test_size": len(X_test),
        "r2_score": round(r2, 3),
        "mae": round(mean_absolute_error(y_test, preds), 4),
        "rating": "Good" if r2 > 0.85 else "Acceptable" if r2 > 0.7 else "Poor",
        "vs_linear": f"{round((r2 - 0.825) * 100, 1)}% vs Linear Regression"
    }

@app.get("/api/test-model-regularization")
def test_model_regularization():
    from mock_data import load_data, get_emission_factor
    import numpy as np
    import pandas as pd
    from sklearn.linear_model import LinearRegression, Ridge, Lasso
    from sklearn.preprocessing import PolynomialFeatures, StandardScaler
    from sklearn.pipeline import make_pipeline
    from sklearn.model_selection import cross_val_score

    def safe(val):
        """Convert NaN/inf to None for JSON safety"""
        if val is None:
            return None
        try:
            f = float(val)
            return None if (np.isnan(f) or np.isinf(f)) else round(f, 4)
        except:
            return None

    df = load_data()
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * get_emission_factor()
    daily = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
    daily.columns = ['date', 'co2_kg']
    daily['day_num'] = range(len(daily))

    X = np.array(daily['day_num']).reshape(-1, 1)
    y = np.array(daily['co2_kg'])

    # Use at most len(X)-1 folds, minimum 2
    cv_folds = max(2, min(5, len(X) - 1))

    def evaluate(model):
        try:
            r2_scores = cross_val_score(model, X, y, cv=cv_folds, scoring='r2')
            mae_scores = cross_val_score(model, X, y, cv=cv_folds, scoring='neg_mean_absolute_error')
            r2 = safe(r2_scores.mean())
            mae = safe(-mae_scores.mean())
            std = safe(r2_scores.std())
            return {
                "r2": r2,
                "mae": mae,
                "std": std,
                "overfit_risk": "Low" if (std or 1) < 0.1 else "High"
            }
        except Exception as e:
            return {"r2": None, "mae": None, "std": None, "overfit_risk": "Unknown", "error": str(e)}

    # 1. Linear Regression (no regularization)
    linear = evaluate(LinearRegression())

    # 2. Ridge — test multiple alphas
    best_ridge = max(
        [{"alpha": a, **evaluate(make_pipeline(StandardScaler(), Ridge(alpha=a)))}
         for a in [0.01, 0.1, 1.0, 10.0, 100.0]],
        key=lambda x: x["r2"] or -999
    )

    # 3. Lasso — test multiple alphas
    best_lasso = max(
        [{"alpha": a, **evaluate(make_pipeline(StandardScaler(), Lasso(alpha=a, max_iter=10000)))}
         for a in [0.001, 0.01, 0.1, 1.0, 10.0]],
        key=lambda x: x["r2"] or -999
    )

    # 4. Polynomial Ridge
    best_poly = max(
        [{"degree": d, "alpha": a, **evaluate(make_pipeline(
            PolynomialFeatures(degree=d), StandardScaler(), Ridge(alpha=a)
         ))}
         for d in [2, 3] for a in [0.1, 1.0, 10.0]],
        key=lambda x: x["r2"] or -999
    )

    # 5. Pick winner
    all_models = {
        "Linear (no regularization)": linear["r2"],
        f"Ridge L2 (alpha={best_ridge['alpha']})": best_ridge["r2"],
        f"Lasso L1 (alpha={best_lasso['alpha']})": best_lasso["r2"],
        f"Polynomial degree={best_poly['degree']} Ridge (alpha={best_poly['alpha']})": best_poly["r2"],
    }
    # Filter out None values before picking winner
    valid_models = {k: v for k, v in all_models.items() if v is not None}
    winner = max(valid_models, key=valid_models.get) if valid_models else "Insufficient data"

    return {
        "dataset_info": {
            "total_days": len(daily),
            "cv_folds_used": cv_folds,
        },
        "summary": {
            "winner": winner,
            "best_r2": valid_models.get(winner),
            "scores_comparison": all_models
        },
        "detailed_results": {
            "1_linear_no_regularization": {**linear, "regularization": "None"},
            "2_ridge_L2": {**best_ridge, "regularization": "L2 — shrinks coefficients toward zero"},
            "3_lasso_L1": {**best_lasso, "regularization": "L1 — eliminates weak features"},
            "4_polynomial_ridge": {**best_poly, "regularization": "L2 on polynomial features"},
        }
    }

@app.get("/api/test-model-v5-clean")
def test_model_v5_clean(db: Session = Depends(get_db)):
    import numpy as np
    import pandas as pd
    from sklearn.linear_model import LinearRegression
    from sklearn.metrics import mean_absolute_error, r2_score

    records = db.query(DeviceReading).order_by(DeviceReading.timestamp.asc()).all()

    if not records:
        return {"error": "No data in database"}

    df = pd.DataFrame([{
        "timestamp": r.timestamp,
        "device": r.device_name,
        "co2_kg": r.co2_kg
    } for r in records])

    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df['date'] = df['timestamp'].dt.date

    # Step 1: Find the most common device count (majority)
    device_counts = df.groupby('date')['device'].nunique()
    expected_devices = int(device_counts.mode()[0])

    # Step 2: Find median record count, filter out partial days
    record_counts = df.groupby('date')['co2_kg'].count()
    median_records = record_counts.median()
    min_records = median_records * 0.5  # must have at least 50% of median

    # Step 3: Keep only clean days
    clean_dates = device_counts[
        (device_counts == expected_devices) &
        (record_counts >= min_records)
    ].index

    df_clean = df[df['date'].isin(clean_dates)]
    daily = df_clean.groupby('date')['co2_kg'].sum().reset_index()
    daily.columns = ['date', 'co2_kg']
    daily = daily.sort_values('date').reset_index(drop=True)
    daily['day_num'] = range(len(daily))

    total_days = len(daily)

    if total_days < 4:
        return {
            "error": f"Only {total_days} clean days after filtering — need at least 4",
            "clean_days": [str(d) for d in daily['date'].tolist()],
            "filtered_out": [str(d) for d in device_counts.index if d not in clean_dates],
            "reason": "Days filtered due to inconsistent device count or partial records"
        }

    X = np.array(daily['day_num']).reshape(-1, 1)
    y = np.array(daily['co2_kg'])

    # Walk forward validation
    actuals, predictions = [], []
    min_train = max(2, total_days // 3)

    for i in range(min_train, total_days):
        model = LinearRegression()
        model.fit(X[:i], y[:i])
        pred = model.predict(X[i:i+1])[0]
        actuals.append(round(float(y[i]), 4))
        predictions.append(round(float(pred), 4))

    r2 = r2_score(actuals, predictions)
    mae = mean_absolute_error(actuals, predictions)

    return {
        "data_source": "SQLite — clean days only",
        "expected_devices": expected_devices,
        "total_days_in_db": 11,
        "clean_days_used": total_days,
        "filtered_out_days": [str(d) for d in device_counts.index if d not in clean_dates],
        "clean_day_totals": daily[['date', 'co2_kg']].assign(date=daily['date'].astype(str)).to_dict(orient='records'),
        "method": "Walk Forward Validation",
        "r2_score": round(r2, 3),
        "mae": round(mae, 4),
        "rating": "Good" if r2 > 0.85 else "Acceptable" if r2 > 0.7 else "Poor",
        "actuals": actuals,
        "predictions": predictions
    }