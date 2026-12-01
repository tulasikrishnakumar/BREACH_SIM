from pydantic import BaseModel
from typing import List, Optional


class CandidateDetailSchema(BaseModel):
    employee_id: Optional[str] = None
    name: Optional[str] = None
    email: str
    department: Optional[str] = None
    branch: Optional[str] = None
    region: Optional[str] = None
    role: Optional[str] = None


class EmailSchema(BaseModel):
    campaign_name: str
    emails: List[str]
    subject: str
    template: str
    content: Optional[str] = None   # ✅ FIX
    campaign_id: Optional[int] = None
    dispatch_mode: Optional[str] = "sprint" # "turbo", "sprint", "balanced", "stealth"
    candidates: Optional[List[CandidateDetailSchema]] = None
