import uuid
import subprocess
import threading
import time
import re
import asyncio
from fastapi import APIRouter, Request, Depends, HTTPException, Response, Query, BackgroundTasks
from fastapi.responses import RedirectResponse, HTMLResponse
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from typing import Optional, List

from app.models.campaign import Campaign, SimulationDispatchQueue
from app.models.credential import Credential
from app.models.event import Event
from app.schemas.phishing import EmailSchema
from app.services.email_service import get_template, send_email_async
from app.websocket.manager import manager
from app.core.dependencies import get_current_organization, get_db, require_admin
from app.database import SessionLocal
from app.models.organization import Organization
from app.models.risk_profile import Employee
import random
from datetime import datetime

limiter = Limiter(key_func=get_remote_address)
router = APIRouter()

import os

# 🟢 AUTOMATION ENGINE: Cloudflare Tunnel Manager
class TunnelManager:
    def __init__(self):
        self.current_url = os.getenv("PHISHING_BASE_URL", os.getenv("PUBLIC_URL", os.getenv("RENDER_EXTERNAL_URL", "http://localhost:8000"))).rstrip("/")
        self.process = None

    def start_tunnel(self):
        # Skip local tunnel if running in cloud (Render) or if a public base URL is provided
        if os.getenv("RENDER") or os.getenv("PUBLIC_URL") or os.getenv("PHISHING_BASE_URL") or os.getenv("RENDER_EXTERNAL_URL"):
            return
        def run():
            try:
                # Launch cloudflared as a subprocess
                cmd = ["cloudflared", "tunnel", "--url", "http://localhost:8000"]
                self.process = subprocess.Popen(
                    cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
                )
                
                # Pattern to match the trycloudflare URL
                url_pattern = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")
                
                for line in iter(self.process.stdout.readline, ""):
                    match = url_pattern.search(line)
                    if match:
                        self.current_url = match.group(0)
                        print(f"[*] AUTOMATED BASE_URL UPDATED: {self.current_url}")
            except FileNotFoundError:
                print("[-] 'cloudflared' not found. Phishing links will use localhost instead of public URLs.")
            except Exception as e:
                print(f"[-] Error starting cloudflared tunnel: {e}")

        thread = threading.Thread(target=run, daemon=True)
        thread.start()

# Initialize and start the tunnel automatically on router load
tunnel = TunnelManager()
tunnel.start_tunnel()

class LoginData(BaseModel):
    email: str
    password: str


# 🟢 STRICT RFC 5322 EMAIL & TYPO VALIDATOR
EMAIL_REGEX = re.compile(
    r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$"
)

COMMON_DOMAIN_TYPOS = {
    "ggmail.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gmial.com": "gmail.com",
    "gmai.com": "gmail.com",
    "outlok.com": "outlook.com",
    "outluk.com": "outlook.com",
    "yaho.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "hotmial.com": "hotmail.com",
    "hotmaill.com": "hotmail.com",
}

def validate_target_email(addr: str) -> tuple[bool, str]:
    """
    Validates recipient email address for RFC 5322 syntax, domain validity,
    and common typos (e.g. @@, missing TLD, .ccom, ggmail.com).
    """
    if not addr or not isinstance(addr, str):
        return False, "Email address is empty."
    clean = addr.strip()
    if clean.count("@") == 0:
        return False, f"Missing '@' symbol in '{clean}'."
    if clean.count("@") > 1:
        return False, f"Multiple '@' symbols detected in '{clean}'."
    local_part, domain = clean.split("@", 1)
    if not local_part:
        return False, f"Missing username before '@' in '{clean}'."
    if not domain:
        return False, f"Missing domain after '@' in '{clean}'."
    if domain.startswith("."):
        return False, f"Domain cannot start with a dot in '{clean}'."
    if domain.endswith("."):
        return False, f"Domain cannot end with a dot in '{clean}'."
    if ".." in domain:
        return False, f"Consecutive dots detected in domain in '{clean}'."
    if "." not in domain:
        return False, f"Missing domain extension (e.g. .com, .org) in '{clean}'."
    tld = domain.split(".")[-1].lower()
    if len(tld) < 2 or not tld.isalpha():
        return False, f"Invalid top-level domain extension '.{tld}' in '{clean}'."
    domain_lower = domain.lower()
    if domain_lower in COMMON_DOMAIN_TYPOS:
        return False, f"Suspicious domain '{domain}' in '{clean}'. Did you mean '@{COMMON_DOMAIN_TYPOS[domain_lower]}'?"
    if domain_lower.endswith(".ccom") or domain_lower.endswith(".coom") or domain_lower.endswith(".comm"):
        return False, f"Misspelled domain extension in '{clean}'. Did you mean '.com'?"
    if not EMAIL_REGEX.match(clean):
        return False, f"Invalid characters in email format in '{clean}'."
    return True, ""


# 🟢 LIVE EMAIL & SMTP DIAGNOSTICS ENDPOINT
@router.get("/diagnostics/email")
def check_email_diagnostics():
    from app.settings import EMAIL_USER, EMAIL_PASS, SMTP_SERVER, SMTP_PORT
    import socket
    import smtplib

    has_user = bool(EMAIL_USER and EMAIL_USER.strip())
    has_pass = bool(EMAIL_PASS and EMAIL_PASS.strip())

    # 1. Test basic TCP connectivity to SMTP port 587
    port_587_open = False
    port_587_error = None
    try:
        s = socket.create_connection((SMTP_SERVER, 587), timeout=5)
        s.close()
        port_587_open = True
    except Exception as e:
        port_587_error = str(e)

    # 2. Test basic TCP connectivity to SMTP port 465
    port_465_open = False
    port_465_error = None
    try:
        s = socket.create_connection((SMTP_SERVER, 465), timeout=5)
        s.close()
        port_465_open = True
    except Exception as e:
        port_465_error = str(e)

    # 3. Test SMTP authentication if ports open and credentials provided
    auth_success = False
    auth_error = None
    if has_user and has_pass:
        if port_587_open:
            try:
                server = smtplib.SMTP(SMTP_SERVER, 587, timeout=6)
                server.starttls()
                server.login(EMAIL_USER, EMAIL_PASS)
                server.quit()
                auth_success = True
            except Exception as e:
                auth_error = str(e)
        elif port_465_open:
            try:
                server_ssl = smtplib.SMTP_SSL(SMTP_SERVER, 465, timeout=6)
                server_ssl.login(EMAIL_USER, EMAIL_PASS)
                server_ssl.quit()
                auth_success = True
            except Exception as e:
                auth_error = str(e)

    # Detect if host is Render
    is_render = bool(os.getenv("RENDER") or os.getenv("RENDER_EXTERNAL_URL"))
    cloud_firewall_blocked = is_render and not port_587_open and not port_465_open

    return {
        "is_render": is_render,
        "smtp_server": SMTP_SERVER,
        "credentials_configured": has_user and has_pass,
        "email_user": EMAIL_USER[:3] + "***@" + EMAIL_USER.split("@")[-1] if has_user and "@" in EMAIL_USER else ("Configured" if has_user else "NOT_CONFIGURED"),
        "port_587_open": port_587_open,
        "port_587_error": port_587_error,
        "port_465_open": port_465_open,
        "port_465_error": port_465_error,
        "auth_success": auth_success,
        "auth_error": auth_error,
        "cloud_firewall_blocked": cloud_firewall_blocked,
        "recommendation": (
            "Render Free Tier blocks outbound SMTP ports (25, 465, 587). To send live emails from Render, use an HTTPS REST API (Resend / Brevo) or test on your local development environment where ports are unblocked."
            if cloud_firewall_blocked else (
                "Configure EMAIL_USER and EMAIL_PASS environment variables in Render Dashboard."
                if not (has_user and has_pass) else (
                    "SMTP is fully operational!" if auth_success else f"SMTP connection/auth issue: {auth_error}"
                )
            )
        )
    }


# 🟢 SYNC SIMULATION EVENT TO RISK PROFILING (BLOCK 1)
def sync_employee_phishing_event(db: Session, email: str, event_type: str, org_id: int = None, candidate_info: dict = None):
    try:
        if not email or "@" not in email:
            return
        clean_email = email.strip().lower()
        info = candidate_info or {}
        emp = db.query(Employee).filter(Employee.email == clean_email).first()
        if not emp:
            fallback_name = clean_email.split("@")[0].replace(".", " ").replace("_", " ").title()
            emp_id_num = random.randint(10000, 99999)
            emp = Employee(
                organization_id=org_id or 1,
                employee_id=(info.get("employee_id") or "").strip() or f"EMP-{emp_id_num}",
                name=(info.get("name") or "").strip() or fallback_name,
                email=clean_email,
                department=(info.get("department") or "").strip() or "Unassigned",
                branch=(info.get("branch") or "").strip() or "Unassigned",
                region=(info.get("region") or "").strip() or "Unassigned",
                role=(info.get("role") or "").strip() or "Staff",
                risk_score=20.0,
                risk_level="LOW",
                simulations_sent=0,
                simulations_clicked=0,
                simulations_submitted=0,
                simulations_reported=0,
                is_repeat_clicker=False,
                remediation_status="CLEARED",
                created_at=datetime.utcnow()
            )
            db.add(emp)
            db.flush()
        elif info:
            if (info.get("employee_id") or "").strip(): emp.employee_id = info["employee_id"].strip()
            if (info.get("name") or "").strip(): emp.name = info["name"].strip()
            if (info.get("department") or "").strip(): emp.department = info["department"].strip()
            if (info.get("branch") or "").strip(): emp.branch = info["branch"].strip()
            if (info.get("region") or "").strip(): emp.region = info["region"].strip()
            if (info.get("role") or "").strip(): emp.role = info["role"].strip()

        if event_type == "sent":
            emp.simulations_sent += 1
            emp.last_simulation_date = datetime.utcnow()
        elif event_type == "clicked":
            emp.simulations_clicked += 1
            emp.risk_score = min(100.0, round(emp.risk_score + 15.0, 1))
            if emp.simulations_clicked >= 2:
                emp.is_repeat_clicker = True
                emp.remediation_status = "PENDING_ASSIGNMENT"
            emp.risk_level = "CRITICAL" if emp.risk_score >= 75 else ("HIGH" if emp.risk_score >= 50 else ("MEDIUM" if emp.risk_score >= 30 else "LOW"))
        elif event_type == "submitted":
            emp.simulations_submitted += 1
            emp.risk_score = min(100.0, round(emp.risk_score + 25.0, 1))
            emp.is_repeat_clicker = True
            emp.remediation_status = "PENDING_ASSIGNMENT"
            emp.risk_level = "CRITICAL"
        db.commit()
        from app.routers.risk_profile import invalidate_summary_cache
        invalidate_summary_cache()
    except Exception as e:
        print(f"[!] Warning: Failed to sync employee risk event: {e}")


def ensure_employees_registered(db: Session, emails: list[str], org_id: int, candidates_map: dict = None):
    """Ensure every targeted simulation candidate exists in the Employee directory with user-entered details immediately on launch."""
    try:
        clean_emails = list({e.strip().lower() for e in emails if e and "@" in e})
        if not clean_emails:
            return
        cmap = candidates_map or {}
        existing_rows = db.query(Employee).filter(Employee.email.in_(clean_emails)).all()
        existing_map = {row.email.lower(): row for row in existing_rows if row.email}

        new_employees = []
        updated_any = False
        for clean_email in clean_emails:
            info = cmap.get(clean_email) or {}
            if clean_email in existing_map:
                emp = existing_map[clean_email]
                if (info.get("employee_id") or "").strip():
                    emp.employee_id = info["employee_id"].strip()
                    updated_any = True
                if (info.get("name") or "").strip():
                    emp.name = info["name"].strip()
                    updated_any = True
                if (info.get("department") or "").strip():
                    emp.department = info["department"].strip()
                    updated_any = True
                if (info.get("branch") or "").strip():
                    emp.branch = info["branch"].strip()
                    updated_any = True
                if (info.get("region") or "").strip():
                    emp.region = info["region"].strip()
                    updated_any = True
                if (info.get("role") or "").strip():
                    emp.role = info["role"].strip()
                    updated_any = True
                continue

            fallback_name = clean_email.split("@")[0].replace(".", " ").replace("_", " ").title()
            emp_id_num = random.randint(10000, 99999)
            new_employees.append(
                Employee(
                    organization_id=org_id or 1,
                    employee_id=(info.get("employee_id") or "").strip() or f"EMP-{emp_id_num}",
                    name=(info.get("name") or "").strip() or fallback_name,
                    email=clean_email,
                    department=(info.get("department") or "").strip() or "Unassigned",
                    branch=(info.get("branch") or "").strip() or "Unassigned",
                    region=(info.get("region") or "").strip() or "Unassigned",
                    role=(info.get("role") or "").strip() or "Staff",
                    risk_score=20.0,
                    risk_level="LOW",
                    simulations_sent=0,
                    simulations_clicked=0,
                    simulations_submitted=0,
                    simulations_reported=0,
                    is_repeat_clicker=False,
                    remediation_status="CLEARED",
                    created_at=datetime.utcnow()
                )
            )
        if new_employees:
            db.add_all(new_employees)
        if new_employees or updated_any:
            db.commit()
            from app.routers.risk_profile import invalidate_summary_cache
            invalidate_summary_cache()
    except Exception as e:
        db.rollback()
        print(f"[!] Warning: Failed to pre-register simulation employees: {e}")



# 🟢 BOT DETECTION UTILITY
def is_bot(request: Request):
    ua = request.headers.get("user-agent", "").lower()
    # List of common security scanners and bot signatures
    bot_keywords = [
        "bot", "spider", "crawl", "google", "outlook", "office", "microsoft", 
        "preview", "scanner", "slurp", "bing", "yandex", "facebot", "ia_archiver"
    ]
    # Check if any bot keyword is in User-Agent or if it's not a standard browser
    if any(bot in ua for bot in bot_keywords) or not ua or "mozilla" not in ua:
        return True
    return False

# 🟢 ASYNCHRONOUS PACED DISPATCH WORKER (Priority 2 & 3: Crash Recovery & Pacing)
async def background_dispatch_worker(campaign_id: int, org_id: int):
    """
    On-disk persistent paced simulation dispatcher.
    Fetches pending targets from SimulationDispatchQueue, sends in calibrated batches,
    and updates database records so any interruption can auto-resume without duplicates.
    """
    db = SessionLocal()
    try:
        camp = db.query(Campaign).filter(Campaign.id == campaign_id, Campaign.organization_id == org_id).first()
        if not camp or camp.status == "stopped":
            return

        base_url = tunnel.current_url
        subject = camp.subject or "[Action Required] Security Advisory"
        template = camp.template or "security"
        mode = (camp.dispatch_mode or "sprint").lower()

        # Pacing configurations
        if mode == "turbo":
            batch_size = 50
            delay_seconds = 0.05
        elif mode == "sprint":
            batch_size = 25
            delay_seconds = 0.6
        elif mode == "balanced":
            batch_size = 10
            delay_seconds = 1.8
        elif mode == "stealth":
            batch_size = 5
            delay_seconds = 4.0
        else:
            batch_size = 25
            delay_seconds = 0.6

        # Fetch pending targets from persistent queue
        pending_items = db.query(SimulationDispatchQueue).filter(
            SimulationDispatchQueue.campaign_id == campaign_id,
            SimulationDispatchQueue.status == "pending"
        ).order_by(SimulationDispatchQueue.id.asc()).all()

        total_pending = len(pending_items)
        if total_pending == 0:
            camp.status = "completed"
            db.commit()
            return

        total_campaign_targets = camp.total_targets or total_pending

        for i in range(0, total_pending, batch_size):
            # Check if campaign was paused or stopped mid-flight
            db.refresh(camp)
            if camp.status == "stopped":
                print(f"[*] Simulation dispatch halted for campaign #{campaign_id} ({camp.dispatched_targets}/{total_campaign_targets} delivered).")
                await manager.broadcast({
                    "type": "dispatch_paused",
                    "campaign_id": campaign_id,
                    "sent": camp.dispatched_targets,
                    "total": total_campaign_targets
                })
                break

            batch = pending_items[i:i + batch_size]
            for item in batch:
                email = item.user_email
                tracking_id = str(uuid.uuid4())[:8]
                click_link = f"{base_url}/phishing/click/{campaign_id}/{tracking_id}?email={email}"
                open_pixel = f"{base_url}/phishing/open/{campaign_id}/{tracking_id}?email={email}"

                html_content = get_template(template, email.split("@")[0], click_link)
                html_content += f'<img src="{open_pixel}" width="1" height="1" style="display:block; border:0;" />'

                try:
                    await send_email_async(email, subject, html_content)
                except Exception as ex:
                    print(f"[-] Email send error for {email}: {ex}")

                # Update persistent queue item
                item.status = "sent"
                item.tracking_id = tracking_id
                item.sent_at = datetime.utcnow()

                # Add telemetry event & sync risk profile
                db.add(Event(
                    campaign_id=campaign_id,
                    organization_id=org_id,
                    user_email=email,
                    event_type="sent",
                    ip_address="local"
                ))
                sync_employee_phishing_event(db, email, "sent", org_id)

                camp.dispatched_targets = (camp.dispatched_targets or 0) + 1

                # Live per-target telemetry broadcast (optimized for high-scale 35k targets)
                should_broadcast = (
                    total_campaign_targets <= 100 or
                    camp.dispatched_targets <= 3 or
                    camp.dispatched_targets % batch_size == 0 or
                    camp.dispatched_targets >= total_campaign_targets
                )
                if should_broadcast:
                    await manager.broadcast({
                        "type": "sent",
                        "email": email,
                        "tracking_id": tracking_id,
                        "link": click_link,
                        "dispatch_progress": {
                            "sent": camp.dispatched_targets,
                            "total": total_campaign_targets,
                            "percent": round((camp.dispatched_targets / max(total_campaign_targets, 1)) * 100, 1),
                            "mode": mode
                        }
                    })

            db.commit()
            if delay_seconds > 0 and (i + batch_size) < total_pending:
                await asyncio.sleep(delay_seconds)

        # Check if all items are now sent
        remaining = db.query(SimulationDispatchQueue).filter(
            SimulationDispatchQueue.campaign_id == campaign_id,
            SimulationDispatchQueue.status == "pending"
        ).count()

        if remaining == 0:
            camp.status = "completed"
            db.commit()
            await manager.broadcast({
                "type": "dispatch_complete",
                "campaign_id": campaign_id,
                "total_sent": camp.dispatched_targets,
                "dispatch_mode": mode
            })
        await manager.broadcast({"type": "campaign_update"})
    except Exception as e:
        print(f"[!] Persistent dispatch worker error: {e}")
        db.rollback()
    finally:
        db.close()

# 🟢 STARTUP CRASH RECOVERY AUTO-RESUMER (Priority 3)
async def auto_resume_interrupted_campaigns():
    """
    Auto-resumes any in-flight simulation campaigns interrupted by server restarts.
    """
    await asyncio.sleep(2.5)  # Let server & DB connections stabilize
    db = SessionLocal()
    try:
        active_camps = db.query(Campaign).filter(Campaign.status == "active").all()
        for camp in active_camps:
            pending_count = db.query(SimulationDispatchQueue).filter(
                SimulationDispatchQueue.campaign_id == camp.id,
                SimulationDispatchQueue.status == "pending"
            ).count()
            if pending_count > 0:
                print(f"[*] AUTO-RESUME TRIGGERED: Found interrupted campaign #{camp.id} ('{camp.name}') with {pending_count} pending targets. Resuming dispatch...")
                asyncio.create_task(background_dispatch_worker(camp.id, camp.organization_id))
                await manager.broadcast({
                    "type": "dispatch_resumed",
                    "campaign_id": camp.id,
                    "campaign_name": camp.name,
                    "pending_count": pending_count,
                    "total_targets": camp.total_targets or (camp.dispatched_targets + pending_count),
                    "message": f"Auto-resumed campaign #{camp.id} ({pending_count} targets remaining)."
                })
    except Exception as e:
        print(f"[-] Auto-resume initialization warning: {e}")
    finally:
        db.close()

@router.post("/send")
@limiter.limit("30/minute")
async def send_phishing(
    request: Request,
    data: EmailSchema,
    background_tasks: BackgroundTasks,
    current_org: Organization = Depends(require_admin),
    db: Session = Depends(get_db)
):
    # 🟢 MULTI-TENANCY: Assign campaign to current organization or reuse existing
    campaign = None
    if data.campaign_id:
        campaign = db.query(Campaign).filter(Campaign.id == data.campaign_id, Campaign.organization_id == current_org.id).first()
        if campaign:
            campaign.status = "active" # Reactivate if stopped
            campaign.name = data.campaign_name # Update name if changed
            campaign.subject = data.subject    # Save subject
            campaign.template = data.template  # Save template
            db.commit()
            db.refresh(campaign)

    if not campaign:
        # Auto-deactivate previous active phishing campaigns for this organization to prevent state collisions
        db.query(Campaign).filter(
            Campaign.organization_id == current_org.id,
            Campaign.type == "phishing",
            Campaign.status == "active"
        ).update({"status": "stopped"})
        db.commit()

        campaign = Campaign(
            name=data.campaign_name,
            type="phishing",
            organization_id=current_org.id,
            status="active",
            subject=data.subject,
            template=data.template
        )
        db.add(campaign)
        db.commit()
        db.refresh(campaign)

    # 🟢 Use the Dynamic Tunnel URL
    base_url = tunnel.current_url

    # 🟢 Clean, parse, and strictly validate email addresses & collect manual candidate details
    candidates_map = {}
    raw_candidates = []
    if data.candidates:
        for c in data.candidates:
            c_email = (c.email or "").strip()
            if c_email:
                raw_candidates.append(c_email)
                candidates_map[c_email.lower()] = {
                    "employee_id": c.employee_id,
                    "name": c.name,
                    "department": c.department,
                    "branch": c.branch,
                    "region": c.region,
                    "role": c.role,
                }
    for raw in data.emails:
        for addr in re.split(r'[,\s\n\r]+', raw):
            addr = addr.strip()
            if addr and addr.lower() not in {x.lower() for x in raw_candidates}:
                raw_candidates.append(addr)

    if not raw_candidates:
        raise HTTPException(status_code=400, detail="No target email addresses provided. Please enter at least one recipient email address.")

    invalid_errors = []
    emails_list = []
    for addr in raw_candidates:
        is_valid, reason = validate_target_email(addr)
        if not is_valid:
            invalid_errors.append(f"'{addr}': {reason}")
        else:
            emails_list.append(addr)

    if invalid_errors:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid target email address format: {'; '.join(invalid_errors[:3])}"
        )

    mode = (data.dispatch_mode or "sprint").lower()

    # Deduplicate against already sent targets in this campaign (guarantees zero duplicate emails)
    existing_sent = db.query(SimulationDispatchQueue.user_email).filter(
        SimulationDispatchQueue.campaign_id == campaign.id,
        SimulationDispatchQueue.status == "sent"
    ).all()
    sent_set = {row[0].lower() for row in existing_sent}

    # Clear previous pending records for this campaign to refresh
    db.query(SimulationDispatchQueue).filter(
        SimulationDispatchQueue.campaign_id == campaign.id,
        SimulationDispatchQueue.status == "pending"
    ).delete(synchronize_session=False)

    unsent_emails = [e for e in emails_list if e.lower() not in sent_set]
    if unsent_emails:
        new_items = [
            {
                "campaign_id": campaign.id,
                "organization_id": current_org.id,
                "user_email": e,
                "status": "pending",
                "created_at": datetime.utcnow()
            }
            for e in unsent_emails
        ]
        db.bulk_insert_mappings(SimulationDispatchQueue, new_items)

    campaign.dispatch_mode = mode
    campaign.total_targets = len(emails_list)
    campaign.dispatched_targets = len(sent_set)
    db.commit()

    # Immediately register all targeted candidates in the Employee directory with their full details
    ensure_employees_registered(db, emails_list, current_org.id, candidates_map=candidates_map)

    # If small test (<= 5 targets) in Turbo mode, execute synchronously for instant single-click test
    if mode == "turbo" and len(emails_list) <= 5:
        first_link = None
        for email in emails_list:
            tracking_id = str(uuid.uuid4())[:8]
            click_link = f"{base_url}/phishing/click/{campaign.id}/{tracking_id}?email={email}"
            open_pixel = f"{base_url}/phishing/open/{campaign.id}/{tracking_id}?email={email}"
            if not first_link:
                first_link = click_link

            c_info = candidates_map.get(email.lower()) or {}
            recipient_display = (c_info.get("name") or "").strip() or email.split("@")[0]
            html_content = get_template(data.template, recipient_display, click_link)
            html_content += f'<img src="{open_pixel}" width="1" height="1" style="display:block; border:0;" />'

            await send_email_async(email, data.subject, html_content)
            db.add(Event(campaign_id=campaign.id, organization_id=current_org.id, user_email=email, event_type="sent", ip_address="local"))
            sync_employee_phishing_event(db, email, "sent", current_org.id, candidate_info=c_info)

            # Update queue item to sent
            q_item = db.query(SimulationDispatchQueue).filter(
                SimulationDispatchQueue.campaign_id == campaign.id,
                SimulationDispatchQueue.user_email == email
            ).first()
            if q_item:
                q_item.status = "sent"
                q_item.tracking_id = tracking_id
                q_item.sent_at = datetime.utcnow()

            await manager.broadcast({
                "type": "sent",
                "email": email,
                "tracking_id": tracking_id,
                "link": click_link
            })

        campaign.dispatched_targets = len(emails_list)
        campaign.status = "completed"
        db.commit()
        await manager.broadcast({"type": "campaign_update"})
        return {
            "message": f"Dispatched {len(emails_list)} simulation target(s) instantly (Turbo Mode).",
            "campaign_id": campaign.id,
            "tunnel": base_url,
            "test_link": first_link,
            "status": "completed",
            "dispatch_mode": "turbo",
            "count": len(emails_list)
        }

    # Otherwise, launch asynchronous persistent background dispatcher
    background_tasks.add_task(
        background_dispatch_worker,
        campaign.id,
        current_org.id
    )

    first_sample_tracking = str(uuid.uuid4())[:8]
    sample_click_link = f"{base_url}/phishing/click/{campaign.id}/{first_sample_tracking}?email={emails_list[0]}"

    return {
        "message": f"Simulation attack queued for {len(emails_list):,} targets via {mode.upper()} mode.",
        "campaign_id": campaign.id,
        "tunnel": base_url,
        "test_link": sample_click_link,
        "status": "queued",
        "dispatch_mode": mode,
        "count": len(emails_list)
    }

@router.post("/{campaign_id}/resume")
async def resume_campaign(
    campaign_id: int,
    background_tasks: BackgroundTasks,
    current_org: Organization = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """Resumes a paused or interrupted simulation campaign from its persistent queue."""
    campaign = db.query(Campaign).filter(
        Campaign.id == campaign_id,
        Campaign.organization_id == current_org.id
    ).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found.")

    pending_count = db.query(SimulationDispatchQueue).filter(
        SimulationDispatchQueue.campaign_id == campaign_id,
        SimulationDispatchQueue.status == "pending"
    ).count()

    if pending_count == 0:
        return {"success": False, "message": "All targets in this campaign have already been delivered."}

    campaign.status = "active"
    db.commit()

    background_tasks.add_task(background_dispatch_worker, campaign.id, current_org.id)

    await manager.broadcast({
        "type": "dispatch_resumed",
        "campaign_id": campaign.id,
        "campaign_name": campaign.name,
        "pending_count": pending_count,
        "total_targets": campaign.total_targets
    })
    await manager.broadcast({"type": "campaign_update"})

    return {
        "success": True,
        "message": f"Campaign '{campaign.name}' resumed. Delivering {pending_count} remaining targets.",
        "pending_count": pending_count
    }

class CampaignCreateSchema(BaseModel):
    name: str
    subject: Optional[str] = "[Action Required] Security Advisory"
    template: Optional[str] = "security"

@router.get("/campaigns")
async def list_phishing_campaigns(current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
    """Returns all simulation campaigns for the organization with breach metrics and queue telemetry."""
    campaigns = db.query(Campaign).filter(Campaign.organization_id == current_org.id).order_by(Campaign.created_at.desc()).all()
    result = []
    for c in campaigns:
        sent = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "sent").count()
        clicked = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "clicked").count()
        submitted = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "submitted").count()
        pending_targets = db.query(SimulationDispatchQueue).filter(
            SimulationDispatchQueue.campaign_id == c.id,
            SimulationDispatchQueue.status == "pending"
        ).count()
        result.append({
            "id": c.id,
            "name": c.name,
            "type": c.type or "phishing",
            "status": c.status or "active",
            "subject": c.subject or "",
            "template": c.template or "security",
            "dispatch_mode": c.dispatch_mode or "sprint",
            "total_targets": c.total_targets or 0,
            "dispatched_targets": c.dispatched_targets or sent,
            "pending_targets": pending_targets,
            "created_at": str(c.created_at),
            "stats": {
                "sent": sent,
                "clicked": clicked,
                "submitted": submitted
            }
        })
    return result

@router.post("/campaign/create")
async def create_new_campaign(data: CampaignCreateSchema, current_org: Organization = Depends(require_admin), db: Session = Depends(get_db)):
    """Provisions a fresh simulation campaign for the organization."""
    if not data.name or not data.name.strip():
        raise HTTPException(status_code=400, detail="Campaign name cannot be empty.")
    
    new_campaign = Campaign(
        name=data.name.strip(),
        type="phishing",
        organization_id=current_org.id,
        status="active",
        subject=data.subject,
        template=data.template,
        created_at=datetime.utcnow()
    )
    db.add(new_campaign)
    db.commit()
    db.refresh(new_campaign)
    await manager.broadcast({"type": "campaign_update"})
    return {
        "success": True,
        "message": f"Campaign '{new_campaign.name}' provisioned successfully.",
        "campaign": {
            "id": new_campaign.id,
            "name": new_campaign.name,
            "status": new_campaign.status,
            "subject": new_campaign.subject,
            "template": new_campaign.template,
            "created_at": str(new_campaign.created_at),
            "stats": {"sent": 0, "opened": 0, "clicked": 0, "submitted": 0}
        }
    }

@router.post("/{campaign_id}/stop")
async def stop_campaign(campaign_id: int, current_org: Organization = Depends(require_admin), db: Session = Depends(get_db)):
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id, Campaign.organization_id == current_org.id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    campaign.status = "stopped"
    db.commit()
    await manager.broadcast({"type": "campaign_update"})
    return {"status": "success", "message": "Campaign stopped", "campaign_id": campaign_id}

class BulkDeleteSchema(BaseModel):
    campaign_ids: list[int]

@router.delete("/delete/all")
async def delete_all_campaigns(current_org: Organization = Depends(require_admin), db: Session = Depends(get_db)):
    campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.organization_id == current_org.id).all()]
    if campaign_ids:
        db.query(SimulationDispatchQueue).filter(SimulationDispatchQueue.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
        db.query(Event).filter(Event.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
        db.query(Credential).filter(Credential.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
        db.query(Campaign).filter(Campaign.id.in_(campaign_ids)).delete(synchronize_session=False)
        db.commit()
    manager.reset_counters()
    await manager.broadcast({"type": "campaign_update"})
    return {"status": "success", "message": "All campaigns deleted"}

@router.post("/delete/bulk")
async def delete_bulk_campaigns(data: BulkDeleteSchema, current_org: Organization = Depends(require_admin), db: Session = Depends(get_db)):
    valid_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.id.in_(data.campaign_ids), Campaign.organization_id == current_org.id).all()]
    if valid_ids:
        db.query(SimulationDispatchQueue).filter(SimulationDispatchQueue.campaign_id.in_(valid_ids)).delete(synchronize_session=False)
        db.query(Event).filter(Event.campaign_id.in_(valid_ids)).delete(synchronize_session=False)
        db.query(Credential).filter(Credential.campaign_id.in_(valid_ids)).delete(synchronize_session=False)
        db.query(Campaign).filter(Campaign.id.in_(valid_ids)).delete(synchronize_session=False)
        db.commit()
    await manager.broadcast({"type": "campaign_update"})
    return {"status": "success", "message": f"{len(valid_ids)} campaigns deleted", "deleted_count": len(valid_ids)}

@router.delete("/{campaign_id}")
async def delete_campaign(campaign_id: int, current_org: Organization = Depends(require_admin), db: Session = Depends(get_db)):
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id, Campaign.organization_id == current_org.id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    db.query(SimulationDispatchQueue).filter(SimulationDispatchQueue.campaign_id == campaign_id).delete(synchronize_session=False)
    db.query(Event).filter(Event.campaign_id == campaign_id).delete(synchronize_session=False)
    db.query(Credential).filter(Credential.campaign_id == campaign_id).delete(synchronize_session=False)
    db.delete(campaign)
    db.commit()
    await manager.broadcast({"type": "campaign_update"})
    return {"status": "success", "message": "Campaign deleted", "campaign_id": campaign_id}

@router.get("/open/{campaign_id}/{tracking_id}")
async def track_open(campaign_id: int, tracking_id: str, email: str, request: Request, db: Session = Depends(get_db)):
    # 🟢 Bot Filtering
    if is_bot(request):
        print(f"[BOT] Bot detected in OPEN for {email}. Ignoring stats update.")
        return Response(status_code=204)

    campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not campaign or campaign.status == "stopped":
        return Response(status_code=204)
    org_id = campaign.organization_id if campaign else None

    ip_address = request.client.host if request.client else "unknown"
    db.add(Event(campaign_id=campaign_id, organization_id=org_id, user_email=email, event_type="opened", ip_address=ip_address))
    db.commit()
    await manager.broadcast({"type": "opened", "email": email, "tracking_id": tracking_id})
    return Response(status_code=204)

@router.get("/click/{campaign_id}/{tracking_id}")
async def track_click(campaign_id: int, tracking_id: str, request: Request, email: str = Query(None), db: Session = Depends(get_db)):
    if email:
        sync_employee_phishing_event(db, email, "clicked")

    campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not campaign or campaign.status == "stopped":
        return HTMLResponse(content="<h1>Campaign Inactive</h1><p>This security awareness exercise has concluded.</p>", status_code=200)

    # Determine base URL for redirect - prefer tunnel URL unless it points to localhost
    base_url = tunnel.current_url
    if "localhost" in base_url:
        # Use the host from the incoming request (includes scheme and port)
        base_url = str(request.base_url).rstrip('/')

    redirect_url = f"{base_url}/phishing-site/login.html?cid={campaign_id}&tid={tracking_id}&email={email}"

    # 🟢 Bot Filtering
    if is_bot(request):
        print(f"[BOT] Bot detected in CLICK for {email}. Redirecting without database log.")
        return RedirectResponse(url=redirect_url)

    org_id = campaign.organization_id if campaign else None

    ip_address = request.client.host if request.client else "unknown"
    db.add(Event(campaign_id=campaign_id, organization_id=org_id, user_email=email, event_type="clicked", ip_address=ip_address))
    sync_employee_phishing_event(db, email, "clicked", org_id)
    db.commit()
    await manager.broadcast({"type": "clicked", "email": email, "tracking_id": tracking_id})

    return RedirectResponse(url=redirect_url)

@router.post("/submit/{campaign_id}")
async def capture_credentials(campaign_id: int, data: LoginData, db: Session = Depends(get_db), request: Request = None):
    try:
        ip = request.client.host if request and request.client else "unknown"
        tid = request.query_params.get("tid", "unknown") if request else "unknown"

        campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
        if not campaign or campaign.status == "stopped":
            raise HTTPException(status_code=400, detail="This campaign has been stopped.")
        org_id = campaign.organization_id if campaign else None

        db.add(Credential(campaign_id=campaign_id, organization_id=org_id, user_email=data.email, captured_data=data.password))
        db.add(Event(campaign_id=campaign_id, organization_id=org_id, user_email=data.email, event_type="submitted", ip_address=ip))
        sync_employee_phishing_event(db, data.email, "submitted", org_id)
        db.commit()

        await manager.broadcast({
            "type": "submitted",
            "email": data.email, 
            "password": data.password,
            "tracking_id": tid,
            "campaign_id": campaign_id
        })
        return {"status": "success"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/login-portal", response_class=HTMLResponse)
async def login_portal(cid: int, tid: str, email: str):
    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Enterprise Single Sign-On | Verification Portal</title>
        <style>
            body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; background-color: #f8fafc; margin: 0; display: flex; flex-direction: column; min-height: 100vh; }}
            .header {{ padding: 14px 40px; display: flex; justify-content: space-between; align-items: center; background: #ffffff; border-bottom: 1px solid #e2e8f0; }}
            .logo-text {{ font-weight: 800; font-size: 18px; color: #1e293b; letter-spacing: 0.5px; }}
            .login-container {{ flex: 1; display: flex; justify-content: center; align-items: center; padding: 40px 20px; }}
            .login-card {{ width: 100%; max-width: 380px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }}
            input {{ width: 100%; padding: 10px 12px; margin-bottom: 18px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-size: 14px; color: #0f172a; }}
            .btn-login {{ width: 100%; padding: 11px; background-color: #2563eb; color: white; border: none; border-radius: 6px; font-size: 14px; font-weight: 600; cursor: pointer; }}
            .btn-login:hover {{ background-color: #1d4ed8; }}
        </style>
    </head>
    <body>
        <div class="header"><div class="logo-text">ENTERPRISE SINGLE SIGN-ON</div></div>
        <div class="login-container">
            <div class="login-card">
                <h3 style="margin-top:0; color:#0f172a;">Sign in to your account</h3>
                <form id="pForm">
                    <label style="font-size:13px; font-weight:600; color:#334155;">Work Email</label>
                    <input type="email" id="u" value="{email}" required />
                    <label style="font-size:13px; font-weight:600; color:#334155;">Password</label>
                    <input type="password" id="p" placeholder="Enter password" required autofocus />
                    <button type="submit" class="btn-login">Verify Identity</button>
                </form>
            </div>
        </div>
        <script>
            document.getElementById('pForm').addEventListener('submit', async (e) => {{
                e.preventDefault();
                const payload = {{
                    email: document.getElementById('u').value,
                    password: document.getElementById('p').value
                }};
                try {{
                    const res = await fetch('/phishing/submit/{cid}?tid={tid}', {{
                        method: 'POST',
                        headers: {{ 'Content-Type': 'application/json' }},
                        body: JSON.stringify(payload)
                    }});
                    window.location.href = "/phishing-site/awareness.html";
                }} catch (err) {{
                    window.location.href = "/phishing-site/awareness.html";
                }}
            }});
        </script>
    </body>
    </html>
    """