# Carbon track — Intelligent Carbon Footprint Monitoring

> A real-time dashboard for monitoring, calculating, and reducing the carbon footprint of data center compute devices using AI and Predictive Modeling.

---

## Overview

**Carbon track** is a sophisticated system designed to calculate and analyze carbon emissions from compute devices based on their real-time and historical energy consumption. It provides actionable insights, automated sustainability reports, and predictive modeling to help data center operators achieve their net-zero goals.

### Core Features
- **Live WebSocket Telemetry**: Real-time push of power (Watts) and carbon (kg CO₂) metrics from thousands of devices.
- **Historical Analysis**: Support for custom CSV dataset uploads and long-term trend visualization.
- **AI-Driven Insights**: Powered by **LLaMA 3.1 8B (via Groq)**, providing natural language Q&A, power-capping recommendations, and per-device anomaly explanations.
- **Predictive Modeling**: High-accuracy **Tuned Random Forest** engine for multi-step future footprint projections.
- **Multi-Region Support**: Live grid carbon intensity factors for India, USA, UK, Germany, France, and China (with industrial fallbacks).
- **Automated Reporting**: Professional PDF report generation summarizing system performance and environmental impact.
- **Dual-Storage Engine**: Simultaneous persistence to **SQLite** (local) and **InfluxDB** (time-series production).

---

## Architecture

```mermaid
graph TD
    subgraph Frontend [Vite + React 19]
        D[Dashboard]
        I[Insights]
        R[Reports]
        C[AI Chat]
    end

    subgraph Backend [FastAPI / Python]
        API[Rest API]
        WS[WebSocket Streamer]
        ML[ML Engine: Random Forest]
        AI[AI Engine: Llama 3.1 8B]
        PDF[PDF Report Engine]
    end

    subgraph Data_Layer [Dual Storage]
        SQ[SQLite / SQLAlchemy]
        INF[InfluxDB v2]
    end

    subgraph External_APIs
        CO2[CO2 Signal API]
        Groq[Groq AI API]
    end

    Frontend -- REST/WS --> Backend
    Backend --> Data_Layer
    Backend -- Live Grid --> CO2
    Backend -- Inference --> Groq
    PDF -- Generation --> R
```

---

## Tech Stack

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | React 19 + Vite | High-performance, reactive UI |
| **Charts** | Recharts | Dynamic telemetry and forecast visualization |
| **Backend** | FastAPI (Python) | High-speed async API and WebSocket handling |
| **Primary DB** | SQLite | Serverless local storage for device catalog |
| **Time Series** | InfluxDB v2 | Optimized storage for high-frequency telemetry |
| **AI Engine** | Groq (LLaMA 3.1 8B) | Real-time recommendations and data analysis |
| **ML Engine** | scikit-learn (Random Forest) | Feature-engineered predictive modeling |
| **PDF Engine** | ReportLab / pdf_report | Automated sustainability reporting |

---

## Carbon Calculation Methodology

The system uses the standard carbon footprint formula:
```
CO₂ (kg/hr) = Power (Watts) ÷ 1000 × Emission Factor (kgCO₂/kWh)
```

### Emission Factors
Carbon intensity is fetched dynamically based on the selected region. If the live API is unreachable, the system reverts to these **IEA 2023** compliant fallbacks:
- **India**: 0.82 kgCO₂/kWh
- **USA**: 0.37 kgCO₂/kWh
- **United Kingdom**: 0.19 kgCO₂/kWh
- **Germany**: 0.35 kgCO₂/kWh
- **France**: 0.05 kgCO₂/kWh
- **China**: 0.54 kgCO₂/kWh

---

## Setup & Execution

### Prerequisites
- Python 3.11+
- Node.js 18+

### 1. Backend Setup
```bash
cd backend
# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\activate   # Windows
source venv/bin/activate  # Linux/macOS

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn main:app --port 8005 --reload
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
# Dashboard available at http://localhost:5173
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/devices` | Latest readings for all devices |
| `GET` | `/api/summary` | Aggregated CO₂ and power metrics |
| `GET` | `/api/forecast` | 7-day projections via Random Forest |
| `GET` | `/api/model/accuracy` | R2 and MAE metrics for the ML engine |
| `GET` | `/api/ai/recommendations` | AI-generated power-capping steps |
| `GET` | `/api/ai/anomalies` | Per-device status and anomaly explanations |
| `GET` | `/api/ai/report` | Natural language daily summary |
| `GET` | `/api/regions` | List available carbon monitoring regions |
| `POST` | `/api/dataset/upload` | Upload custom CSV for historical analysis |
| `GET` | `/api/live/export` | Download live session as CSV |

---

## Predictive Modeling (Random Forest)

The system utilizes a tuned `RandomForestRegressor` with extensive feature engineering:
- **Lag Features**: Power draw from previous time steps.
- **Rolling Metrics**: 3-step and 5-step rolling means/std.
- **Categorical Encoding**: Server-specific behavior profiles.

**Model Target**: Predicting next-step `Watts` to calculate future `CO₂_kg` impact before it happens.
Check `/api/model/accuracy` for real-time performance validation (targeting R² > 0.85).

---

## Contributing

Designed for integration with **Lenovo XClarity Energy Manager (LXEM)** and generic power telemetry endpoints. All logic is decoupled via the `mock_data.py` generator for easy hardware swapping.
