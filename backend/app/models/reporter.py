from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from datetime import datetime
from app.database import Base

class ReportedEmail(Base):
    __tablename__ = "reported_emails"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True, index=True)
    subject = Column(String, index=True)
    sender_email = Column(String, index=True)
    sender_ip = Column(String, default="192.0.2.1")
    recipient_email = Column(String)
    email_body_preview = Column(Text, nullable=True)
    headers_raw = Column(Text, nullable=True)
    is_simulation = Column(Boolean, default=False, index=True)
    classification = Column(String, default="SUSPICIOUS", index=True)  # SIMULATION, MALICIOUS_PHISHING, SUSPICIOUS, BENIGN
    threat_level = Column(String, default="HIGH", index=True)          # CRITICAL, HIGH, MEDIUM, LOW
    spf_status = Column(String, default="PASS")                        # PASS, FAIL, SOFTFAIL, NONE
    dkim_status = Column(String, default="PASS")                       # PASS, FAIL, NONE
    dmarc_status = Column(String, default="PASS")                      # PASS, FAIL, NONE
    status = Column(String, default="TRIAGED", index=True)             # TRIAGED, INVESTIGATING, FORWARDED_TO_REMEDIATOR, RESOLVED
    iocs_detected = Column(Text, nullable=True)                        # JSON string storing extracted malicious URLs, domains, hashes
    time_to_report_mins = Column(Float, default=5.0)
    reported_at = Column(DateTime, default=datetime.utcnow)


class ReporterProfile(Base):
    __tablename__ = "reporter_profiles"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), unique=True, index=True)
    total_reports = Column(Integer, default=0)
    simulations_reported = Column(Integer, default=0)
    live_threats_caught = Column(Integer, default=0)
    false_positives = Column(Integer, default=0)
    sentinel_points = Column(Integer, default=100)
    badge = Column(String, default="Novice Observer")
    last_report_date = Column(DateTime, nullable=True)
