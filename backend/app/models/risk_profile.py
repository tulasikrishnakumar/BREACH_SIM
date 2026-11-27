from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from datetime import datetime
from app.database import Base

class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=True)
    employee_id = Column(String, unique=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    department = Column(String, index=True)
    branch = Column(String, index=True)
    region = Column(String, index=True)  # North, South, East, West
    role = Column(String)
    risk_score = Column(Float, default=20.0)  # 0.0 - 100.0
    risk_level = Column(String, default="LOW")  # LOW, MEDIUM, HIGH, CRITICAL
    simulations_sent = Column(Integer, default=0)
    simulations_clicked = Column(Integer, default=0)
    simulations_submitted = Column(Integer, default=0)
    simulations_reported = Column(Integer, default=0)
    trainings_assigned = Column(Integer, default=0)
    trainings_completed = Column(Integer, default=0)
    is_repeat_clicker = Column(Boolean, default=False)
    remediation_status = Column(String, default="CLEARED")  # CLEARED, PENDING_ASSIGNMENT, TRAINING_IN_PROGRESS, OVERDUE
    last_simulation_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
