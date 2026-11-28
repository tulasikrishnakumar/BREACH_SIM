from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Index
from datetime import datetime
from app.database import Base

class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"))
    name = Column(String)
    type = Column(String)  # phishing, bruteforce, etc.
    status = Column(String, default="active")  # active, stopped, completed
    subject = Column(String, nullable=True)
    template = Column(String, nullable=True)
    dispatch_mode = Column(String, default="sprint")  # turbo, sprint, balanced, stealth
    total_targets = Column(Integer, default=0)
    dispatched_targets = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

class SimulationDispatchQueue(Base):
    """
    On-disk persistent dispatch ledger for crash recovery & auto-resume.
    Guarantees zero dropped targets and zero duplicate emails across server restarts.
    """
    __tablename__ = "simulation_dispatch_queue"

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), index=True)
    user_email = Column(String, index=True)
    status = Column(String, default="pending", index=True)  # pending, in_progress, sent, failed
    tracking_id = Column(String, nullable=True)
    sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("idx_dispatch_camp_status", "campaign_id", "status"),
    )
