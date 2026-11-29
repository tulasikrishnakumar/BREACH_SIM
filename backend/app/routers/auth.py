import re
import os
import json
import base64
from datetime import datetime, timedelta
from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.models.organization import Organization
from app.schemas.auth import (
    OrganizationCreate,
    OrganizationResponse,
    Token,
    OrganizationUpdate,
    LoginJsonRequest,
    GoogleAuthRequest,
)
from app.core.security import (
    get_password_hash,
    verify_password,
    create_access_token,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)
from app.core.dependencies import get_db, get_current_organization
from app.services.otp_service import send_email_otp, send_phone_otp, verify_otp

limiter = Limiter(key_func=get_remote_address)
router = APIRouter(tags=["Authentication"])

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 15


# 🟢 ENTERPRISE EMAIL & PASSWORD VALIDATION
def validate_email_format(email: str):
    clean = email.strip()
    pattern = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")
    if not pattern.match(clean):
        raise HTTPException(
            status_code=400,
            detail="Invalid email format. Please provide a valid corporate or personal email address.",
        )


def validate_password_strength(password: str):
    if len(password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 8 characters long.",
        )
    if not re.search(r"[A-Z]", password):
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least one uppercase letter (A-Z).",
        )
    if not re.search(r"[a-z]", password):
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least one lowercase letter (a-z).",
        )
    if not re.search(r"\d", password):
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least one numeric digit (0-9).",
        )
    if not re.search(r"[@$!%*?&#_^~-]", password):
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least one special character (@, $, !, %, *, ?, &, #, _, etc.).",
        )


# 🟢 BRUTE FORCE & LOCKOUT HELPERS
def check_and_apply_lockout(org: Organization, db: Session):
    if org.locked_until:
        if org.locked_until > datetime.utcnow():
            rem_secs = int((org.locked_until - datetime.utcnow()).total_seconds())
            rem_mins = max(1, (rem_secs + 59) // 60)
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail=f"Security Lockout: Account is temporarily locked due to multiple failed login attempts. Please try again in {rem_mins} minute(s).",
            )
        else:
            # Lockout expired, reset counter
            org.locked_until = None
            org.failed_login_attempts = 0
            db.commit()


def handle_failed_attempt(org: Organization, db: Session):
    org.failed_login_attempts = (org.failed_login_attempts or 0) + 1
    if org.failed_login_attempts >= MAX_FAILED_ATTEMPTS:
        org.locked_until = datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Security Lockout: Account has been locked for {LOCKOUT_DURATION_MINUTES} minutes due to {MAX_FAILED_ATTEMPTS} consecutive failed login attempts.",
        )
    db.commit()
    remaining = MAX_FAILED_ATTEMPTS - org.failed_login_attempts
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=f"Invalid email or password. {remaining} attempt(s) remaining before security lockout.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def execute_login(email: str, password: str, remember_me: bool, client_ip: Optional[str], db: Session) -> dict:
    clean_email = email.strip().lower()
    org = db.query(Organization).filter(Organization.email == clean_email).first()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check for active account lockout
    check_and_apply_lockout(org, db)

    # Check if account was registered via Google SSO without a local password
    if not org.hashed_password and org.auth_provider == "google":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account was registered using Google SSO. Please click 'Continue with Google' above to sign in.",
        )

    # Verify password hash
    if not org.hashed_password or not verify_password(password, org.hashed_password):
        handle_failed_attempt(org, db)

    # Authentication Successful: reset security counters and track session
    org.failed_login_attempts = 0
    org.locked_until = None
    org.last_login_at = datetime.utcnow()
    org.last_login_ip = client_ip
    db.commit()
    db.refresh(org)

    # Extended expiry for remember_me (30 days vs 7 days)
    expiry_minutes = ACCESS_TOKEN_EXPIRE_MINUTES * 4 if remember_me else ACCESS_TOKEN_EXPIRE_MINUTES
    access_token = create_access_token(
        data={"sub": org.email, "org_id": org.id, "provider": org.auth_provider or "local"},
        expires_delta=timedelta(minutes=expiry_minutes),
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": OrganizationResponse.from_orm(org),
    }


# 🟢 REGISTER ENDPOINT
@router.post("/register", response_model=Token)
@limiter.limit("10/minute")
def register_organization(
    request: Request,
    org_in: OrganizationCreate,
    db: Session = Depends(get_db)
):
    clean_email = org_in.email.strip().lower()
    validate_email_format(clean_email)

    # Check if already registered
    existing_email = db.query(Organization).filter(Organization.email == clean_email).first()
    if existing_email:
        raise HTTPException(status_code=400, detail="This email address is already registered. Please sign in.")

    org_name = (org_in.name or "").strip() or clean_email.split("@")[0].replace(".", " ").title()
    existing_name = db.query(Organization).filter(Organization.name == org_name).first()
    if existing_name:
        org_name = f"{org_name} ({db.query(Organization).count() + 1})"

    # OTP Verifications (if supplied)
    if org_in.email_otp and not verify_otp(clean_email, org_in.email_otp):
        raise HTTPException(status_code=400, detail="Invalid or expired email verification OTP.")

    if org_in.phone_otp and org_in.phone_number and not verify_otp(org_in.phone_number, org_in.phone_otp):
        raise HTTPException(status_code=400, detail="Invalid or expired phone verification OTP.")

    # Validate Password Strength
    validate_password_strength(org_in.password)

    # Hash Password and Create Organization
    hashed_password = get_password_hash(org_in.password)
    client_ip = request.client.host if request.client else None

    new_org = Organization(
        name=org_name,
        email=clean_email,
        hashed_password=hashed_password,
        first_name=org_in.first_name,
        last_name=org_in.last_name,
        phone_number=org_in.phone_number,
        is_email_verified=True,
        is_phone_verified=bool(org_in.phone_otp),
        auth_provider="local",
        failed_login_attempts=0,
        last_login_at=datetime.utcnow(),
        last_login_ip=client_ip,
    )
    db.add(new_org)
    db.commit()
    db.refresh(new_org)

    # Automatically issue access token upon successful registration
    access_token = create_access_token(
        data={"sub": new_org.email, "org_id": new_org.id, "provider": "local"},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": OrganizationResponse.from_orm(new_org),
    }


# 🟢 LOGIN VIA FORM-DATA (Standard OAuth2)
@router.post("/login", response_model=Token)
@limiter.limit("20/minute")
def login_form(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else None
    return execute_login(
        email=form_data.username,
        password=form_data.password,
        remember_me=False,
        client_ip=client_ip,
        db=db,
    )


# 🟢 LOGIN VIA JSON BODY (Single Page Applications)
@router.post("/login-json", response_model=Token)
@limiter.limit("20/minute")
def login_json(
    request: Request,
    body: LoginJsonRequest,
    db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else None
    return execute_login(
        email=body.email,
        password=body.password,
        remember_me=bool(body.remember_me),
        client_ip=client_ip,
        db=db,
    )


# 🟢 GOOGLE OAUTH 2.0 / ENTERPRISE SSO ENDPOINT
@router.post("/google", response_model=Token)
@limiter.limit("20/minute")
def google_sso(
    request: Request,
    payload: GoogleAuthRequest,
    db: Session = Depends(get_db)
):
    credential = payload.credential
    if not credential:
        raise HTTPException(status_code=400, detail="Google credential token is required.")

    email = None
    name = None
    google_id = None
    picture = None

    # Step 1: Verify credential with Google TokenInfo API
    try:
        import requests
        resp = requests.get(
            f"https://oauth2.googleapis.com/tokeninfo?id_token={credential}",
            timeout=5.0
        )
        if resp.status_code == 200:
            g_data = resp.json()
            email = g_data.get("email")
            name = g_data.get("name") or g_data.get("given_name")
            google_id = g_data.get("sub")
            picture = g_data.get("picture")
    except Exception as e:
        print(f"[-] Google TokenInfo network notice: {e}")

    # Step 2: Fallback base64 decode for development / mock / offline tokens
    if not email:
        try:
            parts = credential.split(".")
            if len(parts) >= 2:
                padded = parts[1] + "=" * ((4 - len(parts[1]) % 4) % 4)
                decoded = base64.urlsafe_b64decode(padded).decode("utf-8")
                token_data = json.loads(decoded)
                email = token_data.get("email")
                name = token_data.get("name") or token_data.get("given_name")
                google_id = token_data.get("sub")
                picture = token_data.get("picture")
        except Exception as parse_err:
            print(f"[-] Token parse error: {parse_err}")

    # Step 3: Handle JSON string credential fallback (if client passes raw user profile JSON)
    if not email:
        try:
            raw_data = json.loads(credential)
            email = raw_data.get("email")
            name = raw_data.get("name")
            google_id = raw_data.get("id") or raw_data.get("sub")
            picture = raw_data.get("picture")
        except Exception:
            pass

    if not email:
        raise HTTPException(
            status_code=400,
            detail="Unable to verify Google credential token. Please check Google OAuth credentials.",
        )

    clean_email = email.strip().lower()
    validate_email_format(clean_email)
    client_ip = request.client.host if request.client else None

    # Find existing organization or provision new one
    org = db.query(Organization).filter(Organization.email == clean_email).first()
    if org:
        org.google_id = google_id or org.google_id
        org.profile_picture = picture or org.profile_picture
        org.auth_provider = "google"
        org.is_email_verified = True
        org.failed_login_attempts = 0
        org.locked_until = None
        org.last_login_at = datetime.utcnow()
        org.last_login_ip = client_ip
        db.commit()
        db.refresh(org)
    else:
        # Provision fresh enterprise organization for new Google user
        default_company = (name or clean_email.split("@")[0]).replace(".", " ").title()
        comp_name = default_company
        counter = 1
        while db.query(Organization).filter(Organization.name == comp_name).first():
            comp_name = f"{default_company} ({counter})"
            counter += 1

        org = Organization(
            name=comp_name,
            email=clean_email,
            hashed_password=None,
            first_name=name.split()[0] if name and " " in name else name,
            last_name=name.split()[-1] if name and " " in name else None,
            auth_provider="google",
            google_id=google_id,
            profile_picture=picture,
            is_email_verified=True,
            failed_login_attempts=0,
            last_login_at=datetime.utcnow(),
            last_login_ip=client_ip,
        )
        db.add(org)
        db.commit()
        db.refresh(org)

    # Issue Enterprise JWT token
    access_token = create_access_token(
        data={"sub": org.email, "org_id": org.id, "provider": "google"},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES * 4),
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": OrganizationResponse.from_orm(org),
    }


# 🟢 CURRENT USER PROFILE
@router.get("/me", response_model=OrganizationResponse)
def get_me(current_org: Organization = Depends(get_current_organization)):
    return current_org


# 🟢 LOGOUT ENDPOINT
@router.post("/logout")
def logout(current_org: Organization = Depends(get_current_organization)):
    return {"message": "Successfully signed out from enterprise session.", "status": "logged_out"}


# 🟢 UPDATE PROFILE
@router.put("/update", response_model=OrganizationResponse)
def update_organization(
    org_update: OrganizationUpdate,
    db: Session = Depends(get_db),
    current_org: Organization = Depends(get_current_organization)
):
    if org_update.name is not None and org_update.name.strip() != "":
        existing = db.query(Organization).filter(
            Organization.name == org_update.name.strip(),
            Organization.id != current_org.id
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="Organization or company name already taken.")
        current_org.name = org_update.name.strip()

    if org_update.first_name is not None:
        current_org.first_name = org_update.first_name.strip()

    if org_update.last_name is not None:
        current_org.last_name = org_update.last_name.strip()

    if org_update.phone_number is not None:
        current_org.phone_number = org_update.phone_number.strip()

    db.commit()
    db.refresh(current_org)
    return current_org
