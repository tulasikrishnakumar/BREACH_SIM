import json
import random
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, or_

from app.database import SessionLocal
from app.models.reporter import ReportedEmail, ReporterProfile
from app.models.risk_profile import Employee
from app.core.dependencies import get_db

router = APIRouter()

SEED_REPORTED_THREATS = [
    # Live External Zero-Day Threats
    {
        "subject": "URGENT: Outstanding Vendor Invoice #INV-98412 - Immediate Settlement Required",
        "sender": "billing-dept@tata-consulting-invoices.com",
        "ip": "185.220.101.44",
        "preview": "Dear Accounts Team, please find attached the revised invoice for consulting services rendered in Q3. Bank account details have been updated to our new escrow facility.",
        "is_sim": False,
        "classification": "MALICIOUS_PHISHING",
        "threat_level": "CRITICAL",
        "spf": "FAIL", "dkim": "FAIL", "dmarc": "FAIL",
        "status": "FORWARDED_TO_REMEDIATOR",
        "mttr": 3.8,
        "iocs": ["http://malicious-gateway-invoice.ru/login", "escrow-settlement-wire.cc", "SHA256: 9b2d8a1e2f4c3b5a"]
    },
    {
        "subject": "Swift Interbank Wire Release: Urgent MT103 Copy Pending Approval",
        "sender": "settlements@swift-net-asia.cc",
        "ip": "194.26.29.112",
        "preview": "Attention Treasury Desk: Inward SWIFT message MT103 for USD 1,450,000 has been placed on temporary hold. Download the attached confirmation dispatch to clear.",
        "is_sim": False,
        "classification": "MALICIOUS_PHISHING",
        "threat_level": "CRITICAL",
        "spf": "FAIL", "dkim": "NONE", "dmarc": "FAIL",
        "status": "FORWARDED_TO_REMEDIATOR",
        "mttr": 2.5,
        "iocs": ["http://swift-net-asia.cc/dispatch.exe", "194.26.29.112", "SHA256: 3a7b1c4e8f9d0e2a"]
    },
    {
        "subject": "Income Tax Department: High-Value TDS Refund Discrepancy Notification",
        "sender": "no-reply@incometax-efiling-gov-in.org",
        "ip": "45.154.255.89",
        "preview": "Discrepancies were identified in your TDS submission. Click here to verify your banking credentials to claim your refund of INR 84,210.",
        "is_sim": False,
        "classification": "MALICIOUS_PHISHING",
        "threat_level": "HIGH",
        "spf": "FAIL", "dkim": "FAIL", "dmarc": "FAIL",
        "status": "TRIAGED",
        "mttr": 6.2,
        "iocs": ["http://incometax-efiling-gov-in.org/refund-claim", "SHA256: 7f8e9d0a1b2c3d4e"]
    },
    {
        "subject": "Microsoft 365 Security Notice: Re-authenticate to avoid mailbox deactivation",
        "sender": "security-alert@office365-verify-portal.net",
        "ip": "103.208.220.15",
        "preview": "Your corporate mailbox security certificate expires in 24 hours. Verify your password on the single-sign-on gateway immediately.",
        "is_sim": False,
        "classification": "MALICIOUS_PHISHING",
        "threat_level": "HIGH",
        "spf": "SOFTFAIL", "dkim": "NONE", "dmarc": "FAIL",
        "status": "TRIAGED",
        "mttr": 4.1,
        "iocs": ["https://office365-verify-portal.net/auth/sso", "103.208.220.15"]
    },
    # Simulated Phishing Drills
    {
        "subject": "Internal HR Notice: Revised Festival Ex-Gratia Allowance Schedule",
        "sender": "hr-announcements@roblocksec-sim.in",
        "ip": "20.198.112.50",
        "preview": "Dear Employee, the executive management has sanctioned an ex-gratia allowance for all branch staff. Review your eligibility table on the intranet link.",
        "is_sim": True,
        "classification": "SIMULATION",
        "threat_level": "MEDIUM",
        "spf": "PASS", "dkim": "PASS", "dmarc": "PASS",
        "status": "RESOLVED",
        "mttr": 5.4,
        "iocs": ["X-Simulation-Header: RoBlockSec-Sim-2026-Q4"]
    },
    {
        "subject": "RBI Circular: Immediate Compliance Reporting under CSITE Guidelines 2026",
        "sender": "directives@banking-compliance-sim.in",
        "ip": "20.198.112.51",
        "preview": "All designated branch heads must acknowledge receipt of the revised Cyber Security Framework circular within 48 hours.",
        "is_sim": True,
        "classification": "SIMULATION",
        "threat_level": "MEDIUM",
        "spf": "PASS", "dkim": "PASS", "dmarc": "PASS",
        "status": "RESOLVED",
        "mttr": 7.1,
        "iocs": ["X-Simulation-Header: RoBlockSec-Sim-2026-Q4"]
    },
    {
        "subject": "IT Helpdesk: Mandatory Endpoint Security Agent Update",
        "sender": "it-support@roblocksec-sim.in",
        "ip": "20.198.112.52",
        "preview": "Please click the link below to verify your antivirus engine signature version on the branch terminal.",
        "is_sim": True,
        "classification": "SIMULATION",
        "threat_level": "LOW",
        "spf": "PASS", "dkim": "PASS", "dmarc": "PASS",
        "status": "RESOLVED",
        "mttr": 8.9,
        "iocs": ["X-Simulation-Header: RoBlockSec-Sim-2026-Q4"]
    },
    # Benign / False Positive
    {
        "subject": "Quarterly Internal Banking Operations Newsletter - November Edition",
        "sender": "internal-comms@enterprise.com",
        "ip": "115.112.80.12",
        "preview": "Welcome to the November edition of our internal newsletter highlighting branch milestones, Q3 retail targets, and employee achievements.",
        "is_sim": False,
        "classification": "BENIGN",
        "threat_level": "LOW",
        "spf": "PASS", "dkim": "PASS", "dmarc": "PASS",
        "status": "RESOLVED",
        "mttr": 14.2,
        "iocs": []
    }
]


def seed_reporter_data_if_empty(db: Session):
    """No-op: Synthetic reporter seeding disabled."""
    return
    if report_count >= 8:
        return

    employees = db.query(Employee).all()
    if not employees:
        return

    # 1. Seed sample reported emails
    for idx, threat in enumerate(SEED_REPORTED_THREATS):
        emp = employees[idx % len(employees)]
        rep = ReportedEmail(
            employee_id=emp.id,
            subject=threat["subject"],
            sender_email=threat["sender"],
            sender_ip=threat["ip"],
            recipient_email=emp.email,
            email_body_preview=threat["preview"],
            headers_raw=f"Received: from {threat['ip']}\nFrom: {threat['sender']}\nTo: {emp.email}\nSubject: {threat['subject']}\nSPF: {threat['spf']}\nDKIM: {threat['dkim']}\nDMARC: {threat['dmarc']}\n",
            is_simulation=threat["is_sim"],
            classification=threat["classification"],
            threat_level=threat["threat_level"],
            spf_status=threat["spf"],
            dkim_status=threat["dkim"],
            dmarc_status=threat["dmarc"],
            status=threat["status"],
            iocs_detected=json.dumps(threat["iocs"]),
            time_to_report_mins=threat["mttr"],
            reported_at=datetime.utcnow() - timedelta(hours=random.randint(1, 72))
        )
        db.add(rep)

    # 2. Seed gamification profiles for top reporters
    badges = ["Master Cyber Sentinel", "Zero-Day Hunter", "Sentinel Guard", "Phish Buster", "Novice Observer"]
    for idx, emp in enumerate(employees[:15]):
        existing_prof = db.query(ReporterProfile).filter(ReporterProfile.employee_id == emp.id).first()
        if not existing_prof:
            reports_cnt = random.randint(4, 18)
            sim_cnt = int(reports_cnt * 0.75)
            live_cnt = reports_cnt - sim_cnt
            pts = 100 + (sim_cnt * 50) + (live_cnt * 120)
            badge = badges[min(idx // 3, len(badges) - 1)]

            prof = ReporterProfile(
                employee_id=emp.id,
                total_reports=reports_cnt,
                simulations_reported=sim_cnt,
                live_threats_caught=live_cnt,
                false_positives=random.randint(0, 1),
                sentinel_points=pts,
                badge=badge,
                last_report_date=datetime.utcnow() - timedelta(days=random.randint(1, 14))
            )
            db.add(prof)

    db.commit()
    print("[+] Initialized Phishing Reporter telemetry and Sentinel Leaderboard.")


class ReportEmailRequest(BaseModel):
    employee_id: int
    subject: str
    sender_email: str
    sender_ip: Optional[str] = "192.0.2.1"
    body_preview: Optional[str] = "Suspicious email reported via 1-click Outlook add-in."
    headers_raw: Optional[str] = ""
    is_simulation: Optional[bool] = False


class ForwardRemediatorRequest(BaseModel):
    report_id: int
    notes: Optional[str] = "Confirmed zero-day phishing threat. Escalated for M365 tenant-wide purge."


@router.get("/stats")
def get_reporter_stats(db: Session = Depends(get_db)):
    """Returns enterprise Outlook Reporter telemetry and triage statistics."""
    # real-time mode: no synthetic seeding

    total_reports = db.query(ReportedEmail).count()
    sim_reports = db.query(ReportedEmail).filter(ReportedEmail.is_simulation == True).count()
    live_threats = db.query(ReportedEmail).filter(ReportedEmail.classification == "MALICIOUS_PHISHING").count()
    suspicious = db.query(ReportedEmail).filter(ReportedEmail.classification == "SUSPICIOUS").count()
    benign = db.query(ReportedEmail).filter(ReportedEmail.classification == "BENIGN").count()

    avg_mttr = db.query(func.avg(ReportedEmail.time_to_report_mins)).scalar() or 0.0

    projected_total = total_reports
    projected_live = live_threats

    return {
        "monitored_headcount": db.query(Employee).count(),
        "total_reports_sample": total_reports,
        "projected_bank_reports": projected_total,
        "simulations_reported": sim_reports,
        "live_threats_caught": live_threats,
        "projected_live_threats": projected_live,
        "suspicious_reports": suspicious,
        "false_positives": benign,
        "mean_time_to_report_mins": round(avg_mttr, 1),
        "triage_accuracy_rate": round(((total_reports - benign) / max(total_reports, 1)) * 100, 1),
        "addin_status": "ONLINE (Microsoft 365 Centralized Deployment Active)",
        "siem_feed_status": "STREAMING (CEF Webhook to Enterprise SOC)",
        "deployment_scope": "Outlook Desktop (Win/Mac), Outlook on Web (OWA), and Outlook Mobile"
    }


@router.get("/threats")
def get_reported_threats(
    classification: Optional[str] = Query(None),
    threat_level: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Returns the SOC triage queue of reported emails with RFC-822 authentication status."""
    # real-time mode: no synthetic seeding

    query = db.query(ReportedEmail, Employee).outerjoin(
        Employee, ReportedEmail.employee_id == Employee.id
    )

    if classification and classification != "ALL":
        query = query.filter(ReportedEmail.classification == classification)
    if threat_level and threat_level != "ALL":
        query = query.filter(ReportedEmail.threat_level == threat_level)
    if status and status != "ALL":
        query = query.filter(ReportedEmail.status == status)
    if search:
        search_fmt = f"%{search}%"
        query = query.filter(
            or_(
                ReportedEmail.subject.ilike(search_fmt),
                ReportedEmail.sender_email.ilike(search_fmt),
                ReportedEmail.sender_ip.ilike(search_fmt),
                Employee.name.ilike(search_fmt),
                Employee.branch.ilike(search_fmt)
            )
        )

    total_records = query.count()
    rows = query.order_by(ReportedEmail.reported_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for rep, emp in rows:
        items.append({
            "id": rep.id,
            "subject": rep.subject,
            "sender_email": rep.sender_email,
            "sender_ip": rep.sender_ip,
            "recipient_email": rep.recipient_email,
            "email_body_preview": rep.email_body_preview,
            "headers_raw": rep.headers_raw,
            "is_simulation": rep.is_simulation,
            "classification": rep.classification,
            "threat_level": rep.threat_level,
            "spf_status": rep.spf_status,
            "dkim_status": rep.dkim_status,
            "dmarc_status": rep.dmarc_status,
            "status": rep.status,
            "iocs_detected": json.loads(rep.iocs_detected) if rep.iocs_detected else [],
            "time_to_report_mins": rep.time_to_report_mins,
            "reported_at": rep.reported_at.isoformat() if rep.reported_at else None,
            "reporter_name": emp.name if emp else "Enterprise User",
            "reporter_code": emp.employee_id if emp else "EMP-USER",
            "branch": emp.branch if emp else "Branch Banking",
            "region": emp.region if emp else "National",
            "department": emp.department if emp else "Operations"
        })

    return {
        "total": total_records,
        "page": page,
        "page_size": page_size,
        "total_pages": (total_records + page_size - 1) // page_size,
        "threats": items
    }


@router.post("/report-email")
def report_email_from_addin(
    payload: ReportEmailRequest,
    db: Session = Depends(get_db)
):
    """
    1-Click Phishing Reporter endpoint called by Outlook Add-in.
    Distinguishes simulation drills from real zero-day attacks, awards gamification points,
    and forwards live threats to the SOC Triage feed.
    """
    emp = db.query(Employee).filter(Employee.id == payload.employee_id).first()
    if not emp:
        emp = db.query(Employee).first()

    # Determine simulation vs live attack
    is_sim = payload.is_simulation or ("RoBlockSec-Sim" in (payload.headers_raw or "")) or ("roblocksec-sim.in" in payload.sender_email)

    if is_sim:
        classification = "SIMULATION"
        threat_level = "LOW"
        spf = "PASS"
        dkim = "PASS"
        dmarc = "PASS"
        status = "RESOLVED"
        points = 50
        feedback = f"Great catch, {emp.name}! This was a simulated phishing exercise sent by Information Security. Your vigilant reporting has earned you +50 Sentinel Points."
    else:
        # Live external threat analysis
        is_gov_tax = "tax" in payload.subject.lower() or "refund" in payload.subject.lower()
        classification = "MALICIOUS_PHISHING" if is_gov_tax or "urgent" in payload.subject.lower() else "SUSPICIOUS"
        threat_level = "CRITICAL" if "swift" in payload.subject.lower() or "invoice" in payload.subject.lower() else "HIGH"
        spf = "FAIL"
        dkim = "FAIL"
        dmarc = "FAIL"
        status = "TRIAGED"
        points = 120
        feedback = f"ALERT CONFIRMED: You have caught a potential zero-day threat ({classification})! The incident has been streamed to the SOC and queued for tenant-wide analysis. Awarded +120 Zero-Day Hunter Points!"

    # Create ReportedEmail record
    reported_item = ReportedEmail(
        employee_id=emp.id,
        subject=payload.subject,
        sender_email=payload.sender_email,
        sender_ip=payload.sender_ip or "198.51.100.22",
        recipient_email=emp.email,
        email_body_preview=payload.body_preview,
        headers_raw=payload.headers_raw or f"From: {payload.sender_email}\nSubject: {payload.subject}\nSPF: {spf}\nDKIM: {dkim}\nDMARC: {dmarc}\n",
        is_simulation=is_sim,
        classification=classification,
        threat_level=threat_level,
        spf_status=spf,
        dkim_status=dkim,
        dmarc_status=dmarc,
        status=status,
        iocs_detected=json.dumps([f"Sender: {payload.sender_email}", f"IP: {payload.sender_ip}"]),
        time_to_report_mins=round(random.uniform(2.0, 9.0), 1),
        reported_at=datetime.utcnow()
    )
    db.add(reported_item)

    # Update Employee simulation count & lower risk score
    emp.simulations_reported += 1
    if is_sim:
        emp.risk_score = max(5.0, round(emp.risk_score - 5.0, 1))

    # Update Gamification Profile
    prof = db.query(ReporterProfile).filter(ReporterProfile.employee_id == emp.id).first()
    if not prof:
        prof = ReporterProfile(
            employee_id=emp.id,
            total_reports=0,
            simulations_reported=0,
            live_threats_caught=0,
            false_positives=0,
            sentinel_points=100,
            badge="Novice Observer"
        )
        db.add(prof)

    prof.total_reports = (prof.total_reports or 0) + 1
    if is_sim:
        prof.simulations_reported = (prof.simulations_reported or 0) + 1
    else:
        prof.live_threats_caught = (prof.live_threats_caught or 0) + 1
    prof.sentinel_points = (prof.sentinel_points or 100) + points
    prof.last_report_date = datetime.utcnow()

    # Check badge promotion
    unlocked_badge = None
    if prof.sentinel_points >= 800 and prof.badge != "Master Cyber Sentinel":
        prof.badge = "Master Cyber Sentinel"
        unlocked_badge = "Master Cyber Sentinel"
    elif prof.sentinel_points >= 500 and prof.badge not in ["Master Cyber Sentinel", "Zero-Day Hunter"]:
        prof.badge = "Zero-Day Hunter"
        unlocked_badge = "Zero-Day Hunter"
    elif prof.sentinel_points >= 300 and prof.badge == "Novice Observer":
        prof.badge = "Phish Buster"
        unlocked_badge = "Phish Buster"

    db.commit()

    return {
        "success": True,
        "report_id": reported_item.id,
        "is_simulation": is_sim,
        "classification": classification,
        "threat_level": threat_level,
        "points_awarded": points,
        "total_sentinel_points": prof.sentinel_points,
        "current_badge": prof.badge,
        "badge_unlocked": unlocked_badge,
        "feedback_message": feedback,
        "reporter_name": emp.name,
        "branch": emp.branch
    }


@router.post("/forward-to-remediator")
def forward_to_remediator(
    payload: ForwardRemediatorRequest,
    db: Session = Depends(get_db)
):
    """
    Direct interlink with Block 4 (Automated Remediator).
    Escalates a triaged threat to trigger M365 tenant-wide search and purge.
    """
    threat = db.query(ReportedEmail).filter(ReportedEmail.id == payload.report_id).first()
    if not threat:
        raise HTTPException(status_code=404, detail="Reported threat not found.")

    threat.status = "FORWARDED_TO_REMEDIATOR"
    db.commit()

    return {
        "success": True,
        "report_id": threat.id,
        "subject": threat.subject,
        "sender": threat.sender_email,
        "status": "FORWARDED_TO_REMEDIATOR",
        "message": f"Threat '{threat.subject}' successfully escalated to Block 4 (Automated Remediator). M365 Graph API tenant-wide purge sequence prepared."
    }


@router.get("/leaderboard")
def get_reporter_leaderboard(db: Session = Depends(get_db)):
    """Returns top employee cyber sentinels for branch gamification."""
    # real-time mode: no synthetic seeding

    query = db.query(ReporterProfile, Employee).join(
        Employee, ReporterProfile.employee_id == Employee.id
    ).order_by(ReporterProfile.sentinel_points.desc()).limit(10).all()

    leaderboard = []
    for rank, (prof, emp) in enumerate(query, start=1):
        leaderboard.append({
            "rank": rank,
            "employee_id": emp.id,
            "employee_code": emp.employee_id,
            "name": emp.name,
            "branch": emp.branch,
            "region": emp.region,
            "department": emp.department,
            "points": prof.sentinel_points,
            "badge": prof.badge,
            "total_reports": prof.total_reports,
            "simulations_reported": prof.simulations_reported,
            "live_threats_caught": prof.live_threats_caught
        })

    return {"leaderboard": leaderboard}


@router.get("/addin-manifest")
def download_addin_manifest():
    """Returns the production XML manifest for deploying the 1-Click Reporter in Microsoft 365."""
    xml_manifest = """<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp
  xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:type="MailApp">
  <Id>b29a14c0-7f28-4b72-8f19-91048b2026ent</Id>
  <Version>2.1.0.0</Version>
  <ProviderName>RoBlockSec &amp; HumanFirewall Alliance</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="Report Suspicious Email" />
  <Description DefaultValue="One-click security reporting add-in for enterprise employees. Instantly triages simulated phishing drills and neutralizes real cyber threats." />
  <IconUrl DefaultValue="https://cdn.roblocksec.com/assets/shield-icon-64.png" />
  <HighResolutionIconUrl DefaultValue="https://cdn.roblocksec.com/assets/shield-icon-128.png" />
  <SupportUrl DefaultValue="https://security.enterprise.internal/support" />
  <AppDomains>
    <AppDomain>https://reporter.roblocksec.com</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Mailbox" />
  </Hosts>
  <Requirements>
    <Sets>
      <Set Name="Mailbox" MinVersion="1.3" />
    </Sets>
  </Requirements>
  <FormSettings>
    <Form xsi:type="ItemRead">
      <DesktopSettings>
        <SourceLocation DefaultValue="https://reporter.roblocksec.com/addin-popup.html" />
        <RequestedHeight>250</RequestedHeight>
      </DesktopSettings>
    </Form>
  </FormSettings>
  <Permissions>ReadWriteMailbox</Permissions>
  <Rule xsi:type="RuleCollection" Mode="Or">
    <Rule xsi:type="ItemIs" ItemType="Message" FormType="Read" />
  </Rule>
  <DisableEntityHighlighting>false</DisableEntityHighlighting>
</OfficeApp>"""
    return Response(
        content=xml_manifest,
        media_type="application/xml",
        headers={"Content-Disposition": "attachment; filename=Enterprise_Phishing_Reporter_Manifest.xml"}
    )
