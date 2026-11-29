from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from datetime import datetime
from app.database import Base

class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, unique=True, index=True)
    title = Column(String, index=True)
    category = Column(String, index=True)  # Payment Security, Data Protection, Social Engineering, Regulatory Governance
    role_track = Column(String, index=True)  # Branch Banking, Operations, IT/DevOps, Senior Management, New Joiners, All
    duration_mins = Column(Integer, default=5)
    passing_score = Column(Integer, default=80)
    languages = Column(String, default="English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali")
    description = Column(Text)
    quiz_data = Column(Text)  # JSON-encoded questions, choices, answers, explanations
    scorm_package = Column(String, default="SCORM_2004_ENTERPRISE.zip")
    created_at = Column(DateTime, default=datetime.utcnow)


class TrainingEnrollment(Base):
    __tablename__ = "training_enrollments"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), index=True)
    status = Column(String, default="ASSIGNED")  # ASSIGNED, IN_PROGRESS, COMPLETED, OVERDUE
    score = Column(Float, nullable=True)
    attempts = Column(Integer, default=0)
    certificate_id = Column(String, nullable=True, unique=True, index=True)
    completion_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
