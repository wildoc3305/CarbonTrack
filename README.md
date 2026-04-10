# CarbonTrack — Carbon Footprint Analysis for Compute Devices

> A real-time dashboard for monitoring, calculating, and reducing the carbon footprint of data center server hardware.

---

## Problem Statement

Data centers are major consumers of electricity, and their carbon footprint depends directly on energy usage and the carbon intensity of the local power grid. This project focuses on **calculating and analyzing carbon emissions from compute devices based on their energy consumption**, providing visualizations and actionable insights to help data center operators reduce their environmental impact.

**The system:**
- Collects power consumption data from Lenovo servers (via LXEM telemetry)
- Converts energy usage into carbon emissions using live regional emission factors
- Visualizes carbon footprint trends and provides AI-driven optimization recommendations

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       FRONTEND (React)                      │
│  Dashboard │ Emissions │ Insights │ Reports │ AI Chat       │
│            Vite + React + Recharts                          │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API + WebSocket
┌────────────────────▼────────────────────────────────────────┐
│                   BACKEND (FastAPI / Python)                 │
│                                                             │
│  ┌──────────────┐   ┌───────────┐   ┌────────────────────┐ │
│  │  Telemetry   │   │ AI Engine │   │  Emission Factor   │ │
│  │  Generator   │   │  (Groq /  │   │  CO2 Signal API    │ │
│  │  mock_data   │   │  LLaMA)   │   │  (+ IEA fallback)  │ │
│  └──────┬───────┘   └───────────┘   └────────────────────┘ │
│         │                                                   │
│  ┌──────▼───────────────────────────────────────┐          │
│  │              Storage Layer                   │          │
│  │  SQLite (local dev)   InfluxDB (production)  │          │
│  └──────────────────────────────────────────────┘          │
└─────────────────────────────────────────────────────────────┘
         │                            │
    WebSocket /ws/live          REST /api/*
```

---

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | React 19 + Vite | Fast HMR, component-based UI |
| **Charts** | Recharts | Flexible, React-native charting |
| **Backend** | FastAPI (Python) | Async support, auto OpenAPI docs |
| **Primary DB** | SQLite (via SQLAlchemy) | Zero-config local development |
| **Time Series DB** | InfluxDB v2 *(optional)* | Optimized for time-series metrics |
| **AI / LLM** | Groq API (LLaMA 3.3 70B) | Fast inference for recommendations |
| **Emission Factor** | CO2 Signal API | Live India grid intensity (IEA reference) |
| **Streaming** | WebSocket | Real-time push to all connected clients |
| **ML Forecasting** | scikit-learn (RandomForestRegressor) | Multi-step predictive modeling with feature engineering |

---

## Carbon Calculation Methodology

The core formula used throughout the system:

```
CO₂ (kg/hr) = Power (Watts) ÷ 1000 × Emission Factor (kgCO₂/kWh)
```

### Emission Factor Source
- **Primary:** Live grid carbon intensity for India fetched from [CO2 Signal API](https://www.co2signal.com/) (refreshed every hour).
- **Fallback:** `0.82 kgCO₂/kWh` — India grid emission factor per the **IEA (International Energy Agency) Emission Factors 2023** report and the **Central Electricity Authority of India**.
- The factor is cached in memory and renewed automatically every 60 minutes.

### Server Status Classification
| Status | Condition |
|---|---|
| `normal` | Power draw ≤ 110% of server's historical average |
| `high` | Power draw between 110%–130% of baseline |
| `critical` | Power draw > 130% of baseline |

### Daily & Weekly Projections
```
co2_today  = sum(co2_kg per server) × 24
co2_week   = co2_today × 7
trees_needed = co2_today ÷ 21.77   (kg CO₂ absorbed per tree per year ÷ 365)
```

---

## Control Strategies Implemented

### 1. Carbon Calculation ✅
- Converts raw power readings (Watts) to energy (kWh).
- Applies live regional emission factor (kgCO₂/kWh) sourced externally.

### 2. Power Capping Recommendations ✅
- The AI engine generates 3 targeted recommendations per analysis cycle.
- At least **one recommendation always specifies a concrete power cap watt target** (e.g., *"Cap Server_04 to 140W — reduces CO₂ by ~4.2 kg/month"*).
- Other recommendations address workload scheduling, cooling efficiency, and idle server shutdown.

### 3. Alerting ✅
- Threshold-based alerting fires when a server exceeds:
  - CO₂ threshold: `> 0.10 kg/hr`
  - Power threshold: `> 130 Watts`
- Alerts are classified as `high` or `critical` and displayed in the dashboard banner.

---

## Expected Results — Status

| Requirement | Status |
|---|---|
| Detailed documentation of Carbon Footprint Analysis | ✅ This README |
| Accurate carbon footprint calculation per server | ✅ Per-device `co2_kg` on every reading |
| Dashboard: Real-time carbon emissions | ✅ WebSocket stream, 15s interval |
| Dashboard: Historical trends | ✅ Emissions page, configurable time range |
| Dashboard: Breakdown by server/component | ✅ Server table, pie chart |
| Recommendations for reducing emissions | ✅ AI-powered with power capping targets |
| **Stretch Goal:** Predictive modeling | ✅ Multi-step ML forecast via Tuned Random Forest |

---

## Running Locally

### Prerequisites
- Python 3.11+
- Node.js 18+

### Backend
```bash
cd backend
# Activate virtual environment
.\freshenv\Scripts\activate   # Windows
source freshenv/bin/activate  # Linux/macOS

# Start the API server
uvicorn main:app --port 8005 --reload
# API available at http://localhost:8005
# Interactive docs at http://localhost:8005/docs
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# App available at http://localhost:5173
```

---

## Enabling InfluxDB (Production)

To use InfluxDB v2 as the time-series database, fill in `backend/.env`:

```env
INFLUXDB_URL=http://localhost:8086
INFLUXDB_TOKEN=your-influxdb-auth-token
INFLUXDB_ORG=your-org-name
INFLUXDB_BUCKET=carbontrack
```

When these are set, every live telemetry packet is **simultaneously written to both SQLite and InfluxDB**. If they are not set, the app works normally using SQLite only.

**InfluxDB Measurement Schema:**
```
Measurement: device_telemetry
Tags:   device_name (string), status (string)
Fields: watts (float), co2_kg (float)
Time:   UTC timestamp of the reading batch
```

---

## Connecting Real LXEM Hardware

The backend is architected to be hardware-ready. The `generate_live_readings()` function in `mock_data.py` is the single swap point. To connect real Lenovo XClarity Energy Manager (LXEM) hardware:

1. Replace `generate_live_readings()` with API calls to your LXEM endpoint.
2. Map the LXEM response fields to the existing schema: `device_name`, `watts`, `co2_kg`, `status`.
3. All downstream logic (database writes, WebSocket broadcast, AI analysis) works without modification.

---

## Dataset Upload

The dashboard supports custom CSV datasets. Upload via the **Data Source** panel in the UI or via `POST /api/dataset/upload`.

**Required CSV columns:**

| Column | Type | Description |
|---|---|---|
| `Timestamp` | datetime | ISO 8601 or pandas-parseable |
| `Server_ID` | string | Unique identifier for each server |
| `Power_Usage_Watts` | float | Instantaneous power draw in Watts |

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/devices` | All server readings (latest) |
| `GET` | `/api/summary` | Aggregated CO₂ and power summary |
| `GET` | `/api/history` | Historical readings (default: 24h) |
| `GET` | `/api/daily` | Daily CO₂ totals |
| `GET` | `/api/alerts` | Active threshold alerts |
| `GET` | `/api/forecast` | 7-day ML prediction |
| `GET` | `/api/ai/recommendations` | AI power-capping recommendations |
| `POST` | `/api/ai/chat` | Natural language Q&A on live data |
| `GET` | `/api/ai/anomalies` | Per-device anomaly explanations |
| `GET` | `/api/ai/report` | Full daily carbon report text |
| `GET` | `/api/live/export` | Download live session as CSV |
| `WS` | `/ws/live` | Real-time telemetry stream |

---

## Predictive Modeling (Stretch Goal)

A tuned `RandomForestRegressor` from **scikit-learn** powers the predictive modeling. It uses rigorous feature engineering (lag features, rolling means) to provide accurate multi-step power and carbon projections for each individual server, significantly outperforming basic linear models.

```python
Features: [Watt_Lag1, Watt_RollMean3, Server_Enc, Hour_Enc]
Target:   Next_Watt_Value

Model: RandomForestRegressor(n_estimators=500, max_depth=15).fit(X, y)
Output: Multi-step future device-level watts & CO₂ projections
```

The system provides dual forecasting:
- **Dataset Forecast:** Projects future trends based on historical CSV data uploads.
- **Live Telemetry Forecast:** Generates predictions in real-time leveraging the live WebSocket buffer dataset.

---

## Factors Impacting Carbon Footprint

| Factor | Impact |
|---|---|
| **Power draw spikes** | Transient overloads increase instantaneous CO₂ significantly |
| **Grid carbon intensity** | India's grid mix varies — coal-heavy periods raise the factor |
| **Server utilization** | Idle servers still draw 40–60% of peak power |
| **Cooling systems** | Typically add 30–50% overhead (PUE ratio) — not included in current calc |
| **Time of day** | Renewable energy availability varies; off-peak scheduling reduces impact |
| **Workload consolidation** | Fewer active servers = lower total draw = lower emissions |
