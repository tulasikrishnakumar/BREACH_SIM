from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from datetime import datetime
from app.database import Base

class VipCohortMember(Base):
    __tablename__ = "vip_cohort_members"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True, index=True)
    vip_code = Column(String, unique=True, index=True)
    name = Column(String, index=True)
    email = Column(String, index=True)
    role = Column(String)
    tier = Column(String, index=True)  # CXO_BOARD, TREASURY_FOREX, WIRE_AUTHORIZER, PRIVILEGED_IT
    department = Column(String, index=True)
    branch = Column(String, default="Corporate HQ Mumbai BKC")
    region = Column(String, default="West")
    resilience_score = Column(Float, default=85.0)  # 0.0 to 100.0 (higher = more resilient)
    risk_level = Column(String, default="MEDIUM")   # CRITICAL, HIGH, MEDIUM, LOW
    simulations_sent = Column(Integer, default=0)
    simulations_clicked = Column(Integer, default=0)
    simulations_reported = Column(Integer, default=0)
    white_glove_status = Column(String, default="CLEARED")  # CLEARED, DEBRIEF_SCHEDULED, UNDER_TESTING
    last_test_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class AiSpearCampaign(Base):
    __tablename__ = "ai_spear_campaigns"

    id = Column(Integer, primary_key=True, index=True)
    campaign_code = Column(String, unique=True, index=True)
    title = Column(String, index=True)
    target_tier = Column(String, index=True)  # CXO_BOARD, TREASURY_FOREX, WIRE_AUTHORIZER, PRIVILEGED_IT, ALL_VIP
    ai_model = Column(String, default="Gemini 1.5 Pro Cyber-Recon / DeepSeek-R1")
    attack_vector = Column(String, default="EXECUTIVE_IMPERSONATION")  # EXECUTIVE_IMPERSONATION, VENDOR_BANK_CHANGE, REGULATORY_AUDIT, SWIFT_MANDATE
    difficulty_level = Column(String, default="LEVEL_4_CONVERSATIONAL") # LEVEL_3_TARGETED, LEVEL_4_CONVERSATIONAL, LEVEL_5_ZERO_DAY_ADAPTIVE
    multi_stage_dialogue = Column(Text, nullable=True)  # JSON-encoded multi-stage email exchanges
    targets_enrolled = Column(Integer, default=0)
    clicks_detected = Column(Integer, default=0)
    reports_detected = Column(Integer, default=0)
    compromise_rate = Column(Float, default=0.0)
    status = Column(String, default="ACTIVE", index=True)  # ACTIVE, SCHEDULED, COMPLETED
    created_at = Column(DateTime, default=datetime.utcnow)
