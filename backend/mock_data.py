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
    df = load_data()
    factor = get_emission_factor()
    df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * factor
    daily = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
    daily.columns = ['date', 'co2_kg']
    daily['co2_kg'] = daily['co2_kg'].round(2)
    daily['day_num'] = range(len(daily))

    from sklearn.linear_model import LinearRegression
    import numpy as np

    X = np.array(daily['day_num']).reshape(-1, 1)
    y = np.array(daily['co2_kg'])

    model = LinearRegression()
    model.fit(X, y)

    last_day = int(daily['day_num'].max())
    last_date = pd.Timestamp(str(daily['date'].max()))

    forecast = []
    for i in range(1, 8):
        pred_day = last_day + i
        pred_co2 = round(float(model.predict([[pred_day]])[0]), 2)
        pred_date = (last_date + pd.Timedelta(days=i)).strftime('%Y-%m-%d')
        forecast.append({'date': pred_date, 'co2_kg': None, 'forecast_co2': pred_co2, 'type': 'forecast'})

    history = daily.tail(7).copy()
    history['date'] = history['date'].astype(str)
    history['type'] = 'actual'
    history['forecast_co2'] = None
    history = history[['date', 'co2_kg', 'forecast_co2', 'type']].to_dict(orient='records')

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
    # Current: uses last 60 in-memory readings — resets on every restart
    if len(live_buffer) < 2:
        return []
    
    # Problem: buffer resets every restart so model never improves
    # Fix: use more points from the buffer for better trend detection
    recent = list(live_buffer)[-30:]  # use last 30 readings instead of all 60
    
    co2_series = [sum(r['co2_kg'] for r in item['readings']) for item in recent]
    time_series = [datetime.fromisoformat(item['timestamp']) for item in recent]
    
    from sklearn.linear_model import Ridge  # swap to Ridge for stability
    from sklearn.preprocessing import StandardScaler
    from sklearn.pipeline import make_pipeline
    import numpy as np
    
    X = np.array(range(len(co2_series))).reshape(-1, 1)
    y = np.array(co2_series)
    
    # Ridge instead of plain Linear — handles noisy live data better
    model = make_pipeline(StandardScaler(), Ridge(alpha=1.0))
    model.fit(X, y)
    
    history = []
    for i, (item, co2) in enumerate(zip(recent, co2_series)):
        dt = datetime.fromisoformat(item['timestamp'])
        history.append({
            'date': dt.strftime('%H:%M:%S'),
            'co2_kg': round(co2, 3),
            'forecast_co2': None,
            'type': 'actual'
        })
    
    # Bridge last point
    if history:
        history[-1]['forecast_co2'] = history[-1]['co2_kg']
    
    last_dt = time_series[-1]
    last_idx = len(co2_series) - 1
    
    forecasts = []
    for i in range(1, 4):
        pred_idx = last_idx + i
        pred_co2 = round(float(model.predict([[pred_idx]])[0]), 3)
        pred_dt = last_dt + pd.Timedelta(seconds=15 * i)
        forecasts.append({
            'date': pred_dt.strftime('%H:%M:%S'),
            'co2_kg': None,
            'forecast_co2': max(0, pred_co2),  # prevent negative predictions
            'type': 'forecast'
        })
    
    return history + forecasts