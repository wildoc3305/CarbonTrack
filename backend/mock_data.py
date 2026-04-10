import pandas as pd
import os
import random
import numpy as np
from datetime import datetime
import time
from collections import deque
import requests

_EMISSION_FACTOR_CACHE = {"value": 0.82, "fetched_at": None}
_CACHE_TTL_SECONDS = 3600  # refresh every 1 hour

def get_emission_factor() -> float:
    """Read India's live grid carbon intensity.
    Returns the factor in kgCO2/kWh. Caches the result for 1 hour."""
    now = time.time()
    
    if _EMISSION_FACTOR_CACHE["fetched_at"] and (now - _EMISSION_FACTOR_CACHE["fetched_at"] < _CACHE_TTL_SECONDS):
        return _EMISSION_FACTOR_CACHE["value"]

    print(f"[EmissionFactor] Cache stale or missing, attempting fetch...")
    try:
        resp = requests.get(
            "https://api.co2signal.com/v1/latest?countryCode=IN",
            headers={"auth-token": os.getenv("CO2_SIGNAL_TOKEN") or ""},
            timeout=2 
        )
        if resp.status_code == 200:
            data = resp.json()
            g_per_kwh = data.get("data", {}).get("carbonIntensity", 820)
            kg_per_kwh = round(g_per_kwh / 1000, 4)
            _EMISSION_FACTOR_CACHE["value"] = kg_per_kwh
            _EMISSION_FACTOR_CACHE["fetched_at"] = now
            print(f"[EmissionFactor] Live factor updated: {kg_per_kwh} kgCO2/kWh")
            return kg_per_kwh
    except Exception as e:
        print(f"[EmissionFactor] API fetch failed ({e}), using last known: {_EMISSION_FACTOR_CACHE['value']}")
    
    _EMISSION_FACTOR_CACHE["fetched_at"] = now
    return _EMISSION_FACTOR_CACHE["value"]

# ────────────────────────────────────────────────────────────────────────────
CSV_PATH = os.path.join(os.path.dirname(__file__), "carbon_footprint_raw_dataset_1.csv")
CUSTOM_CSV_PATH = os.path.join(os.path.dirname(__file__), "customer_dataset.csv")

df_cache = None
live_buffer = deque(maxlen=60)

def load_data():
    global df_cache
    if df_cache is None:
        path = CUSTOM_CSV_PATH if os.path.exists(CUSTOM_CSV_PATH) else CSV_PATH
        df = pd.read_csv(path)
        df['Timestamp'] = pd.to_datetime(df['Timestamp'])
        df_cache = df
    return df_cache

def reset_dataset_cache():
    global df_cache
    df_cache = None

def get_status(watts, mean_watts):
    ratio = watts / mean_watts
    if ratio > 1.3:
        return "critical"
    elif ratio > 1.1:
        return "high"
    return "normal"

def generate_all_readings():
    df = load_data()
    baselines = df.groupby('Server_ID')['Power_Usage_Watts'].mean().to_dict()
    latest = df.groupby('Server_ID').last().reset_index()
    factor = get_emission_factor()
    readings = []
    for _, row in latest.iterrows():
        watts = float(row['Power_Usage_Watts'])
        co2_kg = round((watts / 1000) * factor, 4)
        readings.append({
            "device_name": row['Server_ID'],
            "watts": watts,
            "co2_kg": co2_kg,
            "status": get_status(watts, baselines[row['Server_ID']]),
            "timestamp": row['Timestamp'].isoformat(),
        })
    return readings

def get_summary(readings):
    total_co2_today = round(sum(r["co2_kg"] for r in readings) * 24, 2)
    total_co2_week = round(total_co2_today * 7, 2)
    trees_to_offset = round(total_co2_today / 21.77, 1)
    worst = max(readings, key=lambda r: r["watts"])
    return {
        "co2_today": total_co2_today,
        "co2_week": total_co2_week,
        "trees_to_offset": trees_to_offset,
        "worst_device": worst["device_name"],
        "worst_watts": worst["watts"],
    }

def get_historical_data(server_id=None, hours=24):
    df = load_data()
    factor = get_emission_factor()
    if server_id:
        df = df[df['Server_ID'] == server_id]
    cutoff = df['Timestamp'].max() - pd.Timedelta(hours=hours)
    df = df[df['Timestamp'] >= cutoff].copy()
    df['co2_kg'] = round((df['Power_Usage_Watts'] / 1000) * factor, 4)
    df['Timestamp'] = df['Timestamp'].dt.strftime('%Y-%m-%d %H:%M')
    return df.rename(columns={
        'Timestamp': 'timestamp',
        'Server_ID': 'device_name',
        'Power_Usage_Watts': 'watts'
    }).to_dict(orient='records')

def get_daily_summary():
    df = load_data()
    factor = get_emission_factor()
    df['date'] = df['Timestamp'].dt.date
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * factor
    daily = df.groupby('date')['co2_kg'].sum().reset_index()
    daily['co2_kg'] = daily['co2_kg'].round(2)
    daily['date'] = daily['date'].astype(str)
    return daily.to_dict(orient='records')

def get_forecast():
    """
    7-day CO2 forecast using the tuned Random Forest (500 trees, lag + rolling features).
    Aggregates per-server RF predictions into a daily total CO2 figure.
    """
    from model_rf import get_rf_model, _engineer_features
    import numpy as np

    df = load_data()
    factor = get_emission_factor()

    # ── History: last 7 days of actual daily CO2 ────────────────────────────
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * factor
    daily_actual = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
    daily_actual.columns = ['date', 'co2_kg']
    daily_actual['co2_kg'] = daily_actual['co2_kg'].round(2)

    history = daily_actual.tail(7).copy()
    history['date'] = history['date'].astype(str)
    history['type'] = 'actual'
    history['forecast_co2'] = None
    history = history[['date', 'co2_kg', 'forecast_co2', 'type']].to_dict(orient='records')

    # ── Forecast: use RF to predict next 7 days per server, then sum ────────
    model, features, le = get_rf_model(df)
    engineered, _ = _engineer_features(df, le=le, fit_le=False)

    server_ids = df['Server_ID'].unique().tolist()
    last_date = pd.Timestamp(str(daily_actual['date'].max()))

    # Detect median interval between readings
    sample_server = df[df['Server_ID'] == server_ids[0]].sort_values('Timestamp')
    if len(sample_server) >= 2:
        median_interval = sample_server['Timestamp'].diff().dropna().median()
    else:
        median_interval = pd.Timedelta(minutes=15)

    readings_per_day = max(1, int(pd.Timedelta(hours=24) / median_interval))

    daily_forecast = {i: 0.0 for i in range(1, 8)}

    last_rows_list = []
    for server_id in server_ids:
        server_rows = engineered[engineered['Server_ID'] == server_id]
        if not server_rows.empty:
            last_rows_list.append(server_rows.iloc[[-1]].copy())

    if last_rows_list:
        batch_df = pd.concat(last_rows_list).reset_index(drop=True)

        for step in range(1, readings_per_day * 7 + 1):
            X_batch = batch_df[features]
            pred_watts = model.predict(X_batch)
            pred_co2 = (pred_watts / 1000) * factor
            
            day_index = min(((step - 1) // readings_per_day) + 1, 7)
            daily_forecast[day_index] += pred_co2.sum() / readings_per_day

            batch_df = batch_df.copy()
            for lag in [24, 12, 6, 3, 2]:
                prev = lag - 1 if lag - 1 in [1, 2, 3, 6, 12, 24] else None
                if prev and f"lag_{prev}" in batch_df.columns:
                    batch_df[f"lag_{lag}"] = batch_df[f"lag_{prev}"].values
            
            batch_df['lag_1'] = pred_watts
            for w in [3, 6, 12, 24]:
                col = f"rolling_mean_{w}"
                if col in batch_df.columns:
                    batch_df[col] = round(((batch_df[col] * (w - 1)) + pred_watts) / w, 4)

    forecast = []
    for i in range(1, 8):
        pred_date = (last_date + pd.Timedelta(days=i)).strftime('%Y-%m-%d')
        forecast.append({
            'date': pred_date,
            'co2_kg': None,
            'forecast_co2': round(daily_forecast[i], 2),
            'type': 'forecast'
        })

    return history + forecast

def generate_live_readings():
    df = load_data()
    factor = get_emission_factor()
    baselines = df.groupby('Server_ID')['Power_Usage_Watts'].agg(['mean']).to_dict('index')
    readings = []
    timestamp = datetime.utcnow().isoformat()
    for server_id, stats in baselines.items():
        base_mean = stats['mean']
        watts = max(50, np.random.normal(base_mean, base_mean * 0.05))
        if random.random() < 0.05:
            watts *= random.uniform(1.2, 1.5)
        watts = round(watts, 2)
        co2_kg = round((watts / 1000) * factor, 4)
        readings.append({
            "device_name": server_id,
            "watts": watts,
            "co2_kg": co2_kg,
            "status": get_status(watts, base_mean),
            "timestamp": timestamp,
        })
    return readings

def get_live_forecast():
    """
    Short-horizon live forecast using the tuned Random Forest.
    Predicts next 3 readings (45 s ahead) for each server, then sums to total CO2.
    Falls back to last known value if buffer is too small to train the RF.
    """
    if len(live_buffer) < 2:
        return []

    recent = list(live_buffer)[-30:]
    time_series = [datetime.fromisoformat(item['timestamp']) for item in recent]

    # ── Build history points ─────────────────────────────────────────────────
    history = []
    for item in recent:
        co2 = round(sum(r['co2_kg'] for r in item['readings']), 3)
        dt = datetime.fromisoformat(item['timestamp'])
        history.append({
            'date': dt.strftime('%H:%M:%S'),
            'co2_kg': co2,
            'forecast_co2': None,
            'type': 'actual'
        })
    if history:
        history[-1]['forecast_co2'] = history[-1]['co2_kg']

    # ── RF-based 3-step ahead forecast ──────────────────────────────────────
    try:
        from model_rf import get_rf_model, _engineer_features

        df = load_data()
        model, features, le = get_rf_model(df)
        engineered, _ = _engineer_features(df, le=le, fit_le=False)

        last_dt = time_series[-1]
        factor = get_emission_factor()
        server_ids = df['Server_ID'].unique().tolist()

        forecasts = []
        for step in range(1, 4):
            pred_dt = last_dt + pd.Timedelta(seconds=15 * step)
            step_total_co2 = 0.0

            for server_id in server_ids:
                server_rows = engineered[engineered['Server_ID'] == server_id]
                if server_rows.empty:
                    continue
                last_row = server_rows.iloc[[-1]].copy()

                # Advance time features to the predicted timestamp
                last_row['hour']        = pred_dt.hour
                last_row['minute']      = pred_dt.minute
                last_row['time_of_day'] = pred_dt.hour * 60 + pred_dt.minute
                last_row['day_of_week'] = pred_dt.weekday()
                last_row['day_of_month']= pred_dt.day
                last_row['is_weekend']  = int(pred_dt.weekday() >= 5)

                pred_watts = float(model.predict(last_row[features])[0])
                step_total_co2 += (pred_watts / 1000) * factor

            forecasts.append({
                'date': pred_dt.strftime('%H:%M:%S'),
                'co2_kg': None,
                'forecast_co2': max(0, round(step_total_co2, 3)),
                'type': 'forecast'
            })

        return history + forecasts

    except Exception as e:
        print(f"[RF live forecast] Falling back — {e}", flush=True)
        # Fallback: repeat last known value
        last_co2 = history[-1]['co2_kg'] if history else 0
        last_dt = time_series[-1]
        fallback = []
        for i in range(1, 4):
            pred_dt = last_dt + pd.Timedelta(seconds=15 * i)
            fallback.append({
                'date': pred_dt.strftime('%H:%M:%S'),
                'co2_kg': None,
                'forecast_co2': last_co2,
                'type': 'forecast'
            })
        return history + fallback