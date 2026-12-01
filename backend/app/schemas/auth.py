from pydantic import BaseModel
from typing import Optional

class OrganizationCreate(BaseModel):
    username: str
    email: str
    password: str
    name: Optional[str] = None
    role: Optional[str] = "viewer"  # 'admin', 'analyst', 'viewer', 'learner'
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone_number: Optional[str] = None
    email_otp: Optional[str] = None
    phone_otp: Optional[str] = None

class LoginJsonRequest(BaseModel):
    email: str  # accepts email or username
    password: str
    remember_me: Optional[bool] = False

class GoogleAuthRequest(BaseModel):
    credential: str
    client_id: Optional[str] = None

class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone_number: Optional[str] = None

class OrganizationResponse(BaseModel):
    id: int
    name: str
    username: Optional[str] = None
    email: str
    role: str = "viewer"
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone_number: Optional[str] = None
    auth_provider: Optional[str] = "local"
    profile_picture: Optional[str] = None
    is_email_verified: Optional[bool] = False

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: Optional[OrganizationResponse] = None
    message: Optional[str] = None
    escalation_requested: Optional[bool] = False

class RoleEscalationCreate(BaseModel):
    reason: Optional[str] = None

class RoleEscalationReview(BaseModel):
    action: str  # 'approve' or 'reject'
