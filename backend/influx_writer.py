"""
influx_writer.py
----------------
Optional InfluxDB dual-write layer for CarbonTrack.

Reads connection details from environment variables. If INFLUXDB_URL is not
set, all writes are silently skipped so local development continues to work
uninterrupted using SQLite.

To enable, set these variables in backend/.env:
    INFLUXDB_URL    = http://localhost:8086
    INFLUXDB_TOKEN  = <your-influxdb-token>
    INFLUXDB_ORG    = <your-org-name>
    INFLUXDB_BUCKET = carbontrack
"""

import os
import logging
from datetime import datetime, timezone
from dotenv import load_dotenv

load_dotenv()

INFLUXDB_URL    = os.getenv("INFLUXDB_URL")
INFLUXDB_TOKEN  = os.getenv("INFLUXDB_TOKEN")
INFLUXDB_ORG    = os.getenv("INFLUXDB_ORG")
INFLUXDB_BUCKET = os.getenv("INFLUXDB_BUCKET", "carbontrack")

_client = None
_write_api = None
_enabled = False

def _init():
    """Lazily initialise the InfluxDB client on first write attempt."""
    global _client, _write_api, _enabled
    if _enabled:
        return True
    if not INFLUXDB_URL or not INFLUXDB_TOKEN or not INFLUXDB_ORG:
        logging.info("[InfluxDB] Not configured — skipping dual-write (SQLite only).")
        return False
    try:
        from influxdb_client import InfluxDBClient, WriteOptions
        _client = InfluxDBClient(url=INFLUXDB_URL, token=INFLUXDB_TOKEN, org=INFLUXDB_ORG)
        _write_api = _client.write_api(write_options=WriteOptions(batch_size=20))
        _enabled = True
        logging.info(f"[InfluxDB] Connected → {INFLUXDB_URL} / bucket={INFLUXDB_BUCKET}")
        return True
    except Exception as e:
        logging.warning(f"[InfluxDB] Failed to connect: {e}")
        return False


def write_readings(readings: list, timestamp: datetime = None):
    """
    Write a batch of device telemetry readings to InfluxDB.

    Each reading is stored as a point in the 'device_telemetry' measurement
    with the following tags and fields:

        Tags:   device_name, status
        Fields: watts (float), co2_kg (float)

    Args:
        readings:  List of dicts from generate_live_readings()
        timestamp: UTC datetime for this batch (defaults to utcnow)
    """
    if not _init():
        return

    if timestamp is None:
        timestamp = datetime.now(timezone.utc)

    try:
        from influxdb_client.client.write_api import SYNCHRONOUS
        from influxdb_client import Point

        points = []
        for r in readings:
            point = (
                Point("device_telemetry")
                .tag("device_name", r["device_name"])
                .tag("status", r["status"])
                .field("watts", float(r["watts"]))
                .field("co2_kg", float(r["co2_kg"]))
                .time(timestamp)
            )
            points.append(point)

        _write_api.write(bucket=INFLUXDB_BUCKET, org=INFLUXDB_ORG, record=points)

    except Exception as e:
        logging.warning(f"[InfluxDB] Write failed: {e}")
