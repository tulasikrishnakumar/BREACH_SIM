from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Index
from datetime import datetime
from app.database import Base

class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=True, index=True)
    employee_id = Column(String, unique=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    department = Column(String, index=True)
    branch = Column(String, index=True)
    region = Column(String, index=True)  # North, South, East, West
    role = Column(String)
    risk_score = Column(Float, default=20.0, index=True)  # 0.0 - 100.0
    risk_level = Column(String, default="LOW", index=True)  # LOW, MEDIUM, HIGH, CRITICAL
    simulations_sent = Column(Integer, default=0)
    simulations_clicked = Column(Integer, default=0)
    simulations_submitted = Column(Integer, default=0)
    simulations_reported = Column(Integer, default=0)
    trainings_assigned = Column(Integer, default=0)
    trainings_completed = Column(Integer, default=0)
    is_repeat_clicker = Column(Boolean, default=False, index=True)
    remediation_status = Column(String, default="CLEARED", index=True)  # CLEARED, PENDING_ASSIGNMENT, TRAINING_IN_PROGRESS, OVERDUE
    last_simulation_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("idx_emp_region_risk", "region", "risk_level"),
        Index("idx_emp_dept_risk", "department", "risk_level"),
        Index("idx_emp_repeat_score", "is_repeat_clicker", "risk_score"),
        Index("idx_emp_branch_region", "branch", "region"),
    )
