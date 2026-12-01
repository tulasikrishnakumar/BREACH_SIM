from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session
from datetime import datetime
from app.database import SessionLocal
from app.models.organization import Organization
from app.core.security import SECRET_KEY, ALGORITHM

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login", auto_error=False)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_current_organization(token: Optional[str] = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    if token:
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            email: str = payload.get("sub")
            if email:
                org = db.query(Organization).filter(Organization.email == email.strip().lower()).first()
                if org:
                    if org.locked_until and org.locked_until > datetime.utcnow():
                        rem_secs = int((org.locked_until - datetime.utcnow()).total_seconds())
                        rem_mins = max(1, (rem_secs + 59) // 60)
                        raise HTTPException(
                            status_code=status.HTTP_423_LOCKED,
                            detail=f"Account is temporarily locked. Please try again in {rem_mins} minute(s)."
                        )
                    return org
        except (JWTError, HTTPException) as e:
            if isinstance(e, HTTPException):
                raise e
            pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required. Please sign in to access this resource.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def require_admin(current_org: Organization = Depends(get_current_organization)) -> Organization:
    if (current_org.role or "viewer").lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required. Only the active Admin can perform changes.",
        )
    return current_org


def require_non_learner(current_org: Organization = Depends(get_current_organization)) -> Organization:
    if (current_org.role or "viewer").lower() == "learner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Learner accounts can only access Security Training (LMS).",
        )
    return current_org
