from sqlalchemy import Column, Integer, String, Float, DateTime
from datetime import datetime
from database import Base

class DeviceReading(Base):
    __tablename__ = "device_readings"

    id = Column(Integer, primary_key=True, index=True)
    device_name = Column(String, index=True)
    watts = Column(Float)
    co2_kg = Column(Float)
    status = Column(String)
    timestamp = Column(DateTime, default=datetime.utcnow)