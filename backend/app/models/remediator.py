from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from datetime import datetime
from app.database import Base

class RemediationJob(Base):
    __tablename__ = "remediation_jobs"

    id = Column(Integer, primary_key=True, index=True)
    incident_code = Column(String, unique=True, index=True)
    threat_name = Column(String, index=True)
    trigger_source = Column(String, default="AUTO_REPORTER_TRIGGER")  # AUTO_REPORTER_TRIGGER, SOC_MANUAL_DIRECTIVE, CISO_EMERGENCY_OVERRIDE
    sender_filter = Column(String, index=True)
    subject_filter = Column(String, index=True)
    attachment_hash = Column(String, nullable=True)
    url_ioc = Column(String, nullable=True)
    action_taken = Column(String, default="MOVE_TO_QUARANTINE")       # MOVE_TO_QUARANTINE, SOFT_DELETE, HARD_DELETE
    mailboxes_scanned = Column(Integer, default=38500)
    copies_found = Column(Integer, default=0)
    copies_purged = Column(Integer, default=0)
    secondary_clicks_prevented = Column(Integer, default=0)
    execution_time_seconds = Column(Float, default=142.0)
    status = Column(String, default="COMPLETED", index=True)          # COMPLETED, IN_PROGRESS, PENDING_AUTHORIZATION
    forensics_hash = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class RemediationRecipient(Base):
    __tablename__ = "remediation_recipients"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("remediation_jobs.id"), index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True, index=True)
    recipient_email = Column(String, index=True)
    branch = Column(String, default="Corporate")
    region = Column(String, default="National")
    status_prior_to_purge = Column(String, default="UNREAD_SAVED")   # UNREAD_SAVED, READ_NO_CLICK, CLICKED_PRE_PURGE
    purged_at = Column(DateTime, default=datetime.utcnow)
