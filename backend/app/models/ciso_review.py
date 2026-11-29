from sqlalchemy import Column, Integer, String, Float, DateTime, Text, Boolean
from datetime import datetime
from app.database import Base

class BoardAuditPack(Base):
    """
    Persisted Board of Directors & RBI CSITE Audit Inspection Pack.
    Contains cryptographic SHA-256 seal, CISO sign-off, and cross-block metrics.
    """
    __tablename__ = "board_audit_packs"

    id = Column(Integer, primary_key=True, index=True)
    pack_ref = Column(String(64), unique=True, index=True, nullable=False) # e.g. CSITE-AUDIT-2026-Q4-001
    quarter = Column(String(32), nullable=False)                         # e.g. Q4 FY2025-26
    period_start = Column(DateTime, nullable=False)
    period_end = Column(DateTime, nullable=False)
    generated_at = Column(DateTime, default=datetime.utcnow)
    
    # Executive Indices
    overall_resilience_score = Column(Float, default=87.2)
    risk_reduction_percentage = Column(Float, default=68.4)
    rbi_csite_compliance_index = Column(Float, default=96.8)
    audit_grade = Column(String(32), default="SATISFACTORY / GREEN BAND")

    # Scope Summary
    total_monitored_seats = Column(Integer, default=38500)
    vip_cohort_seats = Column(Integer, default=500)
    remediation_purge_sla_seconds = Column(Float, default=132.3)
    lms_certification_rate = Column(Float, default=94.6)
    reporting_mttr_minutes = Column(Float, default=6.5)

    # Cryptographic Verification
    sha256_hash = Column(String(64), nullable=False)
    ciso_sign_off_name = Column(String(128), default="Sanjay Sharma, Chief Information Security Officer")
    ciso_approval_status = Column(String(32), default="BOARD_APPROVED")
    rbi_circular_reference = Column(String(128), default="RBI/2015-16/418 DBS.CO/CSITE/BC.11/33.01.001/2015-16")

    # Serialized Audit Evidence Payload
    evidence_payload_json = Column(Text, nullable=True)
