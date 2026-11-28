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

from app.models.campaign import Campaign
from app.models.credential import Credential
from app.models.event import Event
from app.schemas.phishing import EmailSchema
from app.services.email_service import get_template, send_email_async
from app.websocket.manager import manager
from app.core.dependencies import get_current_organization, get_db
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
        self.current_url = os.getenv("PHISHING_BASE_URL", os.getenv("PUBLIC_URL", "http://localhost:8000")).rstrip("/")
        self.process = None

    def start_tunnel(self):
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


# 🟢 SYNC SIMULATION EVENT TO RISK PROFILING (BLOCK 1)
def sync_employee_phishing_event(db: Session, email: str, event_type: str, org_id: int = None):
    try:
        if not email or "@" not in email:
            return
        clean_email = email.strip().lower()
        emp = db.query(Employee).filter(Employee.email == clean_email).first()
        if not emp:
            name_parts = clean_email.split("@")[0].replace(".", " ").replace("_", " ").title()
            emp_id_num = random.randint(10000, 99999)
            emp = Employee(
                organization_id=org_id or 1,
                employee_id=f"YB-{emp_id_num}",
                name=name_parts,
                email=clean_email,
                department="Retail Branch Operations",
                branch="Mumbai BKC Flagship",
                region="West",
                role="Banking Officer",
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
    except Exception as e:
        print(f"[!] Warning: Failed to sync employee risk event: {e}")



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

# 🟢 ASYNCHRONOUS PACED DISPATCH WORKER (Priority 2)
async def background_dispatch_worker(
    campaign_id: int,
    org_id: int,
    emails: List[str],
    subject: str,
    template: str,
    base_url: str,
    dispatch_mode: str
):
    """
    Paced background simulation dispatcher.
    Delivers emails in controlled micro-batches to prevent mail server connection
    exhaustion, eliminate spam filter throttling, and broadcast live telemetry.
    """
    total = len(emails)
    if total == 0:
        return

    # Pacing configurations: batch size and inter-batch delay
    mode = (dispatch_mode or "sprint").lower()
    if mode == "turbo":
        batch_size = 50
        delay_seconds = 0.05
    elif mode == "sprint":
        batch_size = 25
        delay_seconds = 0.6  # ~2,500/min; 35k targets in ~14-16 mins
    elif mode == "balanced":
        batch_size = 10
        delay_seconds = 1.8  # ~330/min; 35k targets in ~1.8 hours
    elif mode == "stealth":
        batch_size = 5
        delay_seconds = 4.0  # ~75/min; distributed over business shift
    else:
        batch_size = 25
        delay_seconds = 0.6

    sent_count = 0
    db = SessionLocal()
    try:
        for i in range(0, total, batch_size):
            # Check if campaign was paused or deleted by user mid-flight
            camp = db.query(Campaign).filter(Campaign.id == campaign_id, Campaign.organization_id == org_id).first()
            if not camp or camp.status == "stopped":
                print(f"[*] Simulation dispatch halted for campaign #{campaign_id} ({sent_count}/{total} delivered).")
                await manager.broadcast({
                    "type": "dispatch_paused",
                    "campaign_id": campaign_id,
                    "sent": sent_count,
                    "total": total
                })
                break

            batch = emails[i:i + batch_size]
            for email in batch:
                tracking_id = str(uuid.uuid4())[:8]
                click_link = f"{base_url}/phishing/click/{campaign_id}/{tracking_id}?email={email}"
                open_pixel = f"{base_url}/phishing/open/{campaign_id}/{tracking_id}?email={email}"

                html_content = get_template(template, email.split("@")[0], click_link)
                html_content += f'<img src="{open_pixel}" width="1" height="1" style="display:block; border:0;" />'

                try:
                    await send_email_async(email, subject, html_content)
                except Exception as ex:
                    print(f"[-] Email send error for {email}: {ex}")

                db.add(Event(
                    campaign_id=campaign_id,
                    organization_id=org_id,
                    user_email=email,
                    event_type="sent",
                    ip_address="local"
                ))
                sync_employee_phishing_event(db, email, "sent", org_id)
                sent_count += 1

                # Live per-target telemetry broadcast
                await manager.broadcast({
                    "type": "sent",
                    "email": email,
                    "tracking_id": tracking_id,
                    "link": click_link,
                    "dispatch_progress": {
                        "sent": sent_count,
                        "total": total,
                        "percent": round((sent_count / total) * 100, 1),
                        "mode": mode
                    }
                })

            db.commit()
            if delay_seconds > 0 and (i + batch_size) < total:
                await asyncio.sleep(delay_seconds)

        await manager.broadcast({
            "type": "dispatch_complete",
            "campaign_id": campaign_id,
            "total_sent": sent_count,
            "dispatch_mode": mode
        })
        await manager.broadcast({"type": "campaign_update"})
    except Exception as e:
        print(f"[!] Background dispatch worker error: {e}")
        db.rollback()
    finally:
        db.close()

@router.post("/send")
@limiter.limit("30/minute")
async def send_phishing(
    request: Request,
    data: EmailSchema,
    background_tasks: BackgroundTasks,
    current_org: Organization = Depends(get_current_organization),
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

    # 🟢 Clean and parse email addresses (handle commas, newlines, spaces)
    emails_list = []
    for raw in data.emails:
        for addr in re.split(r'[,\s\n\r]+', raw):
            addr = addr.strip()
            if addr and "@" in addr:
                emails_list.append(addr)

    if not emails_list:
        raise HTTPException(status_code=400, detail="No valid target email addresses provided.")

    mode = (data.dispatch_mode or "sprint").lower()

    # If small test (<= 5 targets) in Turbo mode, execute synchronously for instant single-click test
    if mode == "turbo" and len(emails_list) <= 5:
        first_link = None
        for email in emails_list:
            tracking_id = str(uuid.uuid4())[:8]
            click_link = f"{base_url}/phishing/click/{campaign.id}/{tracking_id}?email={email}"
            open_pixel = f"{base_url}/phishing/open/{campaign.id}/{tracking_id}?email={email}"
            if not first_link:
                first_link = click_link

            html_content = get_template(data.template, email.split("@")[0], click_link)
            html_content += f'<img src="{open_pixel}" width="1" height="1" style="display:block; border:0;" />'

            await send_email_async(email, data.subject, html_content)
            db.add(Event(campaign_id=campaign.id, organization_id=current_org.id, user_email=email, event_type="sent", ip_address="local"))
            sync_employee_phishing_event(db, email, "sent", current_org.id)

            await manager.broadcast({
                "type": "sent",
                "email": email,
                "tracking_id": tracking_id,
                "link": click_link
            })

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

    # Otherwise, launch asynchronous paced background dispatcher
    background_tasks.add_task(
        background_dispatch_worker,
        campaign.id,
        current_org.id,
        emails_list,
        data.subject,
        data.template,
        base_url,
        mode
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

class CampaignCreateSchema(BaseModel):
    name: str
    subject: Optional[str] = "[Action Required] Security Advisory"
    template: Optional[str] = "security"

@router.get("/campaigns")
async def list_phishing_campaigns(current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
    """Returns all simulation campaigns for the organization with breach metrics."""
    campaigns = db.query(Campaign).filter(Campaign.organization_id == current_org.id).order_by(Campaign.created_at.desc()).all()
    result = []
    for c in campaigns:
        sent = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "sent").count()
        opened = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "opened").count()
        clicked = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "clicked").count()
        submitted = db.query(Event).filter(Event.campaign_id == c.id, Event.event_type == "submitted").count()
        result.append({
            "id": c.id,
            "name": c.name,
            "type": c.type or "phishing",
            "status": c.status or "active",
            "subject": c.subject or "",
            "template": c.template or "security",
            "created_at": str(c.created_at),
            "stats": {
                "sent": sent,
                "opened": opened,
                "clicked": clicked,
                "submitted": submitted
            }
        })
    return result

@router.post("/campaign/create")
async def create_new_campaign(data: CampaignCreateSchema, current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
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
async def stop_campaign(campaign_id: int, current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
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
async def delete_all_campaigns(current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
    campaign_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.organization_id == current_org.id).all()]
    if campaign_ids:
        db.query(Event).filter(Event.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
        db.query(Credential).filter(Credential.campaign_id.in_(campaign_ids)).delete(synchronize_session=False)
        db.query(Campaign).filter(Campaign.id.in_(campaign_ids)).delete(synchronize_session=False)
        db.commit()
    manager.reset_counters()
    await manager.broadcast({"type": "campaign_update"})
    return {"status": "success", "message": "All campaigns deleted"}

@router.post("/delete/bulk")
async def delete_bulk_campaigns(data: BulkDeleteSchema, current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
    valid_ids = [c.id for c in db.query(Campaign.id).filter(Campaign.id.in_(data.campaign_ids), Campaign.organization_id == current_org.id).all()]
    if valid_ids:
        db.query(Event).filter(Event.campaign_id.in_(valid_ids)).delete(synchronize_session=False)
        db.query(Credential).filter(Credential.campaign_id.in_(valid_ids)).delete(synchronize_session=False)
        db.query(Campaign).filter(Campaign.id.in_(valid_ids)).delete(synchronize_session=False)
        db.commit()
    await manager.broadcast({"type": "campaign_update"})
    return {"status": "success", "message": f"{len(valid_ids)} campaigns deleted", "deleted_count": len(valid_ids)}

@router.delete("/{campaign_id}")
async def delete_campaign(campaign_id: int, current_org: Organization = Depends(get_current_organization), db: Session = Depends(get_db)):
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id, Campaign.organization_id == current_org.id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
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
        <title>Login | Relish Tech Global</title>
        <style>
            body {{ font-family: sans-serif; background-color: #ffffff; margin: 0; display: flex; flex-direction: column; min-height: 100vh; }}
            .header {{ padding: 10px 50px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e5e7eb; }}
            .logo-text {{ font-weight: bold; font-size: 20px; color: #714b67; letter-spacing: 2px; }}
            .login-container {{ flex: 1; display: flex; justify-content: center; align-items: center; padding: 40px 0; }}
            .login-card {{ width: 100%; max-width: 350px; }}
            input {{ width: 100%; padding: 12px; margin-bottom: 20px; border: 1px solid #d1d5db; border-radius: 4px; box-sizing: border-box; }}
            .btn-login {{ width: 100%; padding: 12px; background-color: #714b67; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; }}
        </style>
    </head>
    <body>
        <div class="header"><div class="logo-text">RELISH</div></div>
        <div class="login-container">
            <div class="login-card">
                <form id="pForm">
                    <label style="font-size:14px; color:#111827;">Email</label>
                    <input type="email" id="u" value="{email}" required />
                    <label style="font-size:14px; color:#111827;">Password</label>
                    <input type="password" id="p" placeholder="Password" required autofocus />
                    <button type="submit" class="btn-login">Log in</button>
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
                    window.location.href = "https://odoo.relishtechglobal.com/web/login";
                }} catch (err) {{
                    window.location.href = "https://odoo.relishtechglobal.com/web/login";
                }}
            }});
        </script>
    </body>
    </html>
    """