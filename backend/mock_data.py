import pandas as pd
import os
import random
import numpy as np
from datetime import datetime
import time
from collections import deque
import requests

# ── Regional Emission Factors (kg CO₂/kWh) ───────────────────────────────────
# Optional "source" documents the authority (EPA eGRID, IEA-class, etc.).
REGIONS = {
    "India":        {"country": "India",          "factor": 0.80, "category": "High-carbon",
                      "source": "IEA / CEA-class default when CO2 Signal is unavailable"},
    "China":        {"country": "China",          "factor": 0.67, "category": "High-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Poland":       {"country": "Poland",         "factor": 0.73, "category": "High-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Germany":      {"country": "Germany",        "factor": 0.38, "category": "Medium-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Italy":        {"country": "Italy",          "factor": 0.29, "category": "Medium-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "South Korea":  {"country": "South Korea",    "factor": 0.51, "category": "Medium-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Russia":       {"country": "Russia",         "factor": 0.43, "category": "Medium-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Brazil":       {"country": "Brazil",         "factor": 0.21, "category": "Low-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "France":       {"country": "France",         "factor": 0.06, "category": "Very low-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Denmark":      {"country": "Denmark",        "factor": 0.18, "category": "Low-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "USA (avg)":    {"country": "USA",            "factor": 0.37, "category": "Medium-carbon",
                      "source": "Indicative U.S. blend (not EPA official)"},
    # EPA eGRID: generation-weighted U.S. CO2 output rate (annual tables). Update when new eGRID ships.
    "USA (EPA eGRID)": {
        "country": "USA",
        "factor": 0.401,
        "category": "Medium-carbon",
        "source": "EPA eGRID U.S. annual avg (CO2, kg/kWh; approximate — see www.epa.gov/egrid)",
    },
    "UK":           {"country": "United Kingdom", "factor": 0.23, "category": "Low-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Canada":       {"country": "Canada",         "factor": 0.13, "category": "Low-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Australia":    {"country": "Australia",      "factor": 0.56, "category": "Medium-carbon",
                      "source": "IEA-style grid average (indicative)"},
    "Sweden":       {"country": "Sweden",         "factor": 0.04, "category": "Very low-carbon",
                      "source": "IEA-style grid average (indicative)"},
}

# In-memory selected region (resets on server restart — intentional, keeps it simple)
_SELECTED_REGION = {
    "name": "India", "factor": 0.80, "category": "High-carbon", "user_set": False, "source": REGIONS["India"]["source"],
}


def _region_payload_from_state() -> dict:
    out = {
        "name": _SELECTED_REGION["name"],
        "factor": _SELECTED_REGION["factor"],
        "category": _SELECTED_REGION["category"],
    }
    if _SELECTED_REGION.get("source"):
        out["source"] = _SELECTED_REGION["source"]
    return out


def get_selected_region() -> dict:
    """Return the currently active region dict (name, factor, category, optional source)."""
    return _region_payload_from_state()


def set_selected_region(region_name: str) -> dict:
    """Set the active region by name. Raises ValueError if unknown."""
    global _SELECTED_REGION
    if region_name not in REGIONS:
        raise ValueError(f"Unknown region '{region_name}'. Valid options: {list(REGIONS.keys())}")
    info = REGIONS[region_name]
    _SELECTED_REGION = {
        "name": region_name,
        "factor": info["factor"],
        "category": info["category"],
        "user_set": True,
        "source": info.get("source"),
    }
    print(f"[EmissionFactor] Region set to '{region_name}' → {info['factor']} kg CO₂/kWh", flush=True)
    return get_selected_region()


_EMISSION_FACTOR_CACHE = {"value": 0.80, "fetched_at": None, "country": None}
_CACHE_TTL_SECONDS = 3600  # refresh every 1 hour

def get_emission_factor() -> float:
    """Return the active emission factor (kg CO₂/kWh).
    Priority: user-selected region (includes EPA eGRID / IEA-class catalog) >
              CO2 Signal live fetch for CO2_SIGNAL_COUNTRY (default IN) >
              cached fallback.
    Once the user explicitly sets a region, it always takes precedence.
    """
    # If user has explicitly selected a region, always use it
    if _SELECTED_REGION["user_set"]:
        return _SELECTED_REGION["factor"]

    # Live grid mix from Electricity Maps / CO2 Signal (token required for production)
    country = (os.getenv("CO2_SIGNAL_COUNTRY") or "IN").strip().upper()[:2] or "IN"
    now = time.time()
    cache_ok = (
        _EMISSION_FACTOR_CACHE["fetched_at"]
        and (now - _EMISSION_FACTOR_CACHE["fetched_at"] < _CACHE_TTL_SECONDS)
        and _EMISSION_FACTOR_CACHE.get("country") == country
    )
    if cache_ok:
        return _EMISSION_FACTOR_CACHE["value"]

    print("[EmissionFactor] Cache stale or missing, attempting fetch...")
    try:
        resp = requests.get(
            f"https://api.co2signal.com/v1/latest?countryCode={country}",
            headers={"auth-token": os.getenv("CO2_SIGNAL_TOKEN") or ""},
            timeout=2
        )
        if resp.status_code == 200:
            data = resp.json()
            g_per_kwh = data.get("data", {}).get("carbonIntensity", 800)
            kg_per_kwh = round(g_per_kwh / 1000, 4)
            _EMISSION_FACTOR_CACHE["value"] = kg_per_kwh
            _EMISSION_FACTOR_CACHE["fetched_at"] = now
            _EMISSION_FACTOR_CACHE["country"] = country
            print(f"[EmissionFactor] Live factor ({country}) updated: {kg_per_kwh} kgCO2/kWh")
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

# ── Forecast result cache (5-minute TTL) ─────────────────────────────────────
_forecast_cache = {"result": None, "computed_at": 0.0, "dataset_hash": None}
_FORECAST_CACHE_TTL = 300  # seconds (5 min)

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
    # Also bust the forecast cache so a fresh CSV upload triggers recomputation
    _forecast_cache["result"] = None
    _forecast_cache["dataset_hash"] = None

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

def _emission_factor_note() -> str:
    """Short label: what drove get_emission_factor() for this process."""
    if _SELECTED_REGION["user_set"]:
        return f"User-selected grid: {_SELECTED_REGION['name']}"
    cc = (os.getenv("CO2_SIGNAL_COUNTRY") or "IN").strip().upper()[:2] or "IN"
    return f"Live/cached CO₂ signal ({cc}) — matches device CO₂ calculations"


def get_summary(readings):
    region = get_selected_region()
    factor_used = float(get_emission_factor())
    if not readings:
        return {
            "co2_today": 0,
            "co2_week": 0,
            "trees_to_offset": 0,
            "worst_device": None,
            "worst_watts": None,
            "worst_co2_kg_per_hr": None,
            "server_count": 0,
            "region_name": region["name"],
            "region_factor": region["factor"],
            "region_category": region["category"],
            "region_source": region.get("source"),
            "emission_factor_kg_per_kwh": round(factor_used, 4),
            "emission_factor_note": _emission_factor_note(),
        }

    total_co2_today = round(sum(float(r["co2_kg"]) for r in readings) * 24, 2)
    total_co2_week = round(total_co2_today * 7, 2)
    trees_to_offset = round(total_co2_today / 21.77, 1) if total_co2_today > 0 else 0
    worst = max(readings, key=lambda r: float(r["co2_kg"]))
    worst_co2 = round(float(worst["co2_kg"]), 4)
    return {
        "co2_today": total_co2_today,
        "co2_week": total_co2_week,
        "trees_to_offset": trees_to_offset,
        "worst_device": worst["device_name"],
        "worst_watts": worst["watts"],
        "worst_co2_kg_per_hr": worst_co2,
        "server_count": len(readings),
        "region_name": region["name"],
        "region_factor": region["factor"],
        "region_category": region["category"],
        "region_source": region.get("source"),
        "emission_factor_kg_per_kwh": round(factor_used, 4),
        "emission_factor_note": _emission_factor_note(),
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

# Bound RF autoregressive rollout: high-resolution CSVs can imply 10k+ steps otherwise.
_MAX_FORECAST_ROLLOUT_STEPS = 224  # ~32 steps/day × 7 — keeps batched predict() loop fast


def _apply_timestamp_to_feature_matrix(feat_arr, feat_idx, ts: pd.Timestamp) -> None:
    """Set time-of-day / calendar columns on every server row (same wall clock for the fleet)."""
    ts = pd.Timestamp(ts)
    if "hour" in feat_idx:
        feat_arr[:, feat_idx["hour"]] = ts.hour
    if "minute" in feat_idx:
        feat_arr[:, feat_idx["minute"]] = ts.minute
    if "time_of_day" in feat_idx:
        feat_arr[:, feat_idx["time_of_day"]] = ts.hour * 60 + ts.minute
    if "day_of_week" in feat_idx:
        feat_arr[:, feat_idx["day_of_week"]] = ts.dayofweek
    if "day_of_month" in feat_idx:
        feat_arr[:, feat_idx["day_of_month"]] = ts.day
    if "is_weekend" in feat_idx:
        feat_arr[:, feat_idx["is_weekend"]] = 1.0 if ts.dayofweek >= 5 else 0.0


def _rf_rollout_predicted_daily(
    model,
    features: list,
    engineered: pd.DataFrame,
    server_ids: list,
    factor: float,
    sim_anchor: pd.Timestamp,
    forecast_dates: list,
    median_interval: pd.Timedelta,
) -> dict:
    """
    Autoregressive RF rollout; sums predicted CO2 into each calendar day in forecast_dates.
    forecast_dates: ordered list of datetime.date (typically 7 days).
    """
    import numpy as np

    n_days = len(forecast_dates)
    if n_days < 1:
        return {}

    target_days = {d: 0.0 for d in forecast_dates}

    readings_per_day = max(1, int(pd.Timedelta(hours=24) / median_interval))
    total_steps_orig = readings_per_day * n_days
    total_steps = total_steps_orig
    contrib_scale = 1.0
    if total_steps_orig > _MAX_FORECAST_ROLLOUT_STEPS:
        total_steps = _MAX_FORECAST_ROLLOUT_STEPS
        contrib_scale = total_steps_orig / total_steps

    time_stride = median_interval * contrib_scale

    last_rows_list = []
    for server_id in server_ids:
        server_rows = engineered[engineered["Server_ID"] == server_id]
        if not server_rows.empty:
            last_rows_list.append(server_rows.iloc[[-1]].copy())

    if not last_rows_list:
        return target_days

    batch_df = pd.concat(last_rows_list).reset_index(drop=True)
    feat_arr = batch_df[features].values.astype(float)
    feat_idx = {f: i for i, f in enumerate(features)}

    _LAG_CHAIN = [24, 12, 6, 3, 2, 1]
    roll_idx = {
        w: feat_idx[f"rolling_mean_{w}"]
        for w in [3, 6, 12, 24]
        if f"rolling_mean_{w}" in feat_idx
    }

    for step in range(1, total_steps + 1):
        sim_ts = sim_anchor + time_stride * step
        _apply_timestamp_to_feature_matrix(feat_arr, feat_idx, sim_ts)

        pred_watts = model.predict(feat_arr)
        pred_co2 = (pred_watts / 1000) * factor

        d = sim_ts.date()
        if d in target_days:
            target_days[d] += float(pred_co2.sum()) * contrib_scale

        for i in range(len(_LAG_CHAIN) - 1):
            src_lag = _LAG_CHAIN[i + 1]
            dest_lag = _LAG_CHAIN[i]
            s_col = f"lag_{src_lag}"
            d_col = f"lag_{dest_lag}"
            if s_col in feat_idx and d_col in feat_idx:
                feat_arr[:, feat_idx[d_col]] = feat_arr[:, feat_idx[s_col]]

        if "lag_1" in feat_idx:
            feat_arr[:, feat_idx["lag_1"]] = pred_watts

        for w, ridx in roll_idx.items():
            old_mean = feat_arr[:, ridx]
            feat_arr[:, ridx] = np.round((old_mean * (w - 1) + pred_watts) / w, 4)

    return target_days


def get_forecast_backtest() -> dict:
    """
    Train on all data strictly before the last 7 calendar days, predict those 7 days,
    compare daily totals to actuals (same rollup as the dashboard).
    """
    from model_rf import fit_rf_uncached
    from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error

    df = load_data().copy()
    factor = get_emission_factor()
    df["co2_kg"] = (df["Power_Usage_Watts"] / 1000) * factor
    daily_series = df.groupby(df["Timestamp"].dt.date)["co2_kg"].sum()

    if len(daily_series) < 14:
        return {
            "error": "Need at least 14 distinct calendar days in the dataset to run a 7-day backtest.",
            "metrics": None,
            "per_day": [],
        }

    holdout_dates = sorted(daily_series.index)[-7:]
    first_holdout = holdout_dates[0]
    df_train = df[df["Timestamp"].dt.date < first_holdout].copy()

    if len(df_train) < 200:
        return {
            "error": "Not enough training rows before the holdout week (need 200+).",
            "metrics": None,
            "per_day": [],
        }

    try:
        model, features, _, engineered_train = fit_rf_uncached(df_train)
    except ValueError as e:
        return {"error": str(e), "metrics": None, "per_day": []}

    server_ids = df_train["Server_ID"].unique().tolist()
    sample = df_train[df_train["Server_ID"] == server_ids[0]].sort_values("Timestamp")
    if len(sample) >= 2:
        median_interval = sample["Timestamp"].diff().dropna().median()
    else:
        median_interval = pd.Timedelta(minutes=15)

    sim_anchor = pd.Timestamp(df_train["Timestamp"].max())

    daily_pred = _rf_rollout_predicted_daily(
        model,
        features,
        engineered_train,
        server_ids,
        factor,
        sim_anchor,
        holdout_dates,
        median_interval,
    )

    per_day = []
    actuals = []
    preds = []
    for d in holdout_dates:
        act = float(daily_series.loc[d])
        pr = float(daily_pred.get(d, 0.0))
        actuals.append(act)
        preds.append(pr)
        per_day.append({
            "date": d.isoformat(),
            "actual_kg": round(act, 3),
            "predicted_kg": round(pr, 3),
            "error_kg": round(pr - act, 3),
        })

    actuals_np = np.array(actuals)
    preds_np = np.array(preds)
    mae = float(mean_absolute_error(actuals_np, preds_np))
    rmse = float(np.sqrt(mean_squared_error(actuals_np, preds_np)))
    r2 = float(r2_score(actuals_np, preds_np)) if len(actuals) >= 2 else None
    apes = [abs(a - p) / a * 100.0 for a, p in zip(actuals, preds) if a > 1e-6]
    mape = float(np.mean(apes)) if apes else None

    return {
        "error": None,
        "method": "Train on data before holdout week; RF rollout matches /api/forecast.",
        "holdout_start": holdout_dates[0].isoformat(),
        "holdout_end": holdout_dates[-1].isoformat(),
        "metrics": {
            "mae_kg": round(mae, 4),
            "rmse_kg": round(rmse, 4),
            "mape_percent": round(mape, 2) if mape is not None else None,
            "r2_daily": round(r2, 4) if r2 is not None else None,
            "days": 7,
        },
        "per_day": per_day,
    }


def get_forecast():
    """
    7-day CO2 forecast using the tuned Random Forest (lag + rolling features).
    Results are cached for 5 minutes so repeated frontend polls return instantly.
    Long rollouts are subsampled with scaled contributions so latency stays bounded.
    Simulated timestamps advance through the forecast week so the model sees realistic
    hours/weekdays instead of freezing on the last history row (which caused flat lines).
    """
    from model_rf import get_rf_model, get_engineered_training_frame, _dataset_hash
    import time

    df = load_data()
    factor = get_emission_factor()

    # ── Forecast cache check ────────────────────────────────────────────────
    dhash = _dataset_hash(df)
    now   = time.time()
    if (
        _forecast_cache["result"] is not None
        and _forecast_cache["dataset_hash"] == dhash
        and (now - _forecast_cache["computed_at"]) < _FORECAST_CACHE_TTL
    ):
        print("[Forecast] Serving cached result.", flush=True)
        return _forecast_cache["result"]

    print("[Forecast] Computing 7-day forecast…", flush=True)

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

    # ── Forecast: RF predictions rolled forward 7 days ──────────────────────
    model, features, _ = get_rf_model(df)
    engineered = get_engineered_training_frame(df)

    server_ids = df['Server_ID'].unique().tolist()
    last_date = pd.Timestamp(str(daily_actual['date'].max()))

    # Detect median interval between readings
    sample_server = df[df['Server_ID'] == server_ids[0]].sort_values('Timestamp')
    if len(sample_server) >= 2:
        median_interval = sample_server['Timestamp'].diff().dropna().median()
    else:
        median_interval = pd.Timedelta(minutes=15)

    readings_per_day = max(1, int(pd.Timedelta(hours=24) / median_interval))
    total_steps_orig = readings_per_day * 7
    if total_steps_orig > _MAX_FORECAST_ROLLOUT_STEPS:
        print(
            f"[Forecast] Capping rollout {total_steps_orig} -> {_MAX_FORECAST_ROLLOUT_STEPS} steps "
            f"(scale {total_steps_orig / _MAX_FORECAST_ROLLOUT_STEPS:.2f}x per step)",
            flush=True,
        )

    sim_anchor = pd.Timestamp(df["Timestamp"].max())
    forecast_dates = [(last_date + pd.Timedelta(days=i)).date() for i in range(1, 8)]

    daily_by_date = _rf_rollout_predicted_daily(
        model,
        features,
        engineered,
        server_ids,
        factor,
        sim_anchor,
        forecast_dates,
        median_interval,
    )

    forecast = []
    for i in range(1, 8):
        pred_date = (last_date + pd.Timedelta(days=i)).strftime('%Y-%m-%d')
        d = forecast_dates[i - 1]
        forecast.append({
            'date': pred_date,
            'co2_kg': None,
            'forecast_co2': round(daily_by_date.get(d, 0.0), 2),
            'type': 'forecast'
        })

    result = history + forecast

    # Store in cache
    _forecast_cache["result"]       = result
    _forecast_cache["computed_at"]  = now
    _forecast_cache["dataset_hash"] = dhash
    print("[Forecast] Done. Result cached for 5 min.", flush=True)

    return result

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
        from model_rf import get_rf_model, get_engineered_training_frame

        df = load_data()
        model, features, _ = get_rf_model(df)
        engineered = get_engineered_training_frame(df)

        last_dt = time_series[-1]
        factor = get_emission_factor()
        server_ids = df['Server_ID'].unique().tolist()

        forecasts = []
        for step in range(1, 4):
            pred_dt = last_dt + pd.Timedelta(seconds=15 * step)
            batch_rows = []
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

                batch_rows.append(last_row)

            if batch_rows:
                batch_df = pd.concat(batch_rows, ignore_index=True)
                pred_watts_arr = model.predict(batch_df[features])
                step_total_co2 = float(((pred_watts_arr / 1000) * factor).sum())
            else:
                step_total_co2 = 0.0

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