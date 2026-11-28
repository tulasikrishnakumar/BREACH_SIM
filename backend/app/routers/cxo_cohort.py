import json
import random
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, or_

from app.database import SessionLocal
from app.models.cxo_cohort import VipCohortMember, AiSpearCampaign
from app.models.risk_profile import Employee
from app.core.dependencies import get_db

router = APIRouter()

# 🟢 500 VIP COHORT DEMOGRAPHIC BLUEPRINT (YES BANK SOW SPECIFICATION)
VIP_TIER_COUNTS = {
    "CXO_BOARD": 60,           # Board Members, MD & CEO, CFO, CRO, CISO, Executive Assistants
    "TREASURY_FOREX": 140,      # Chief FX Dealers, Interbank Money Market Traders, SWIFT Operators
    "WIRE_AUTHORIZER": 180,     # Wholesale Wire Signatories, Trade Finance Approvers, RTGS Makers/Checkers
    "PRIVILEGED_IT": 120        # CBS Core Banking Architects, Cloud DevOps Leads, Domain Admins
}

SEED_AI_CAMPAIGNS = [
    {
        "code": "AI-BEC-2026-01",
        "title": "Project Falcon: Confidential Cross-Border M&A Term Sheet",
        "target_tier": "CXO_BOARD",
        "ai_model": "Gemini 1.5 Pro Cyber-Recon / DeepSeek-R1",
        "attack_vector": "EXECUTIVE_IMPERSONATION",
        "difficulty": "LEVEL_4_CONVERSATIONAL",
        "targets": 60, "clicks": 4, "reports": 52,
        "dialogue": [
            {
                "stage": 1,
                "sender": "Advisory Desk <m-a.briefing@morganstanley-partner-asia.com>",
                "subject": "Private & Confidential: Project Falcon Board Alignment",
                "body": "Good morning Sir, following yesterday evening's brief conversation with the MD's office regarding the proposed banking consortium, we have finalized the preliminary valuation model.",
                "attacker_intent": "Establish professional credibility using publicly verifiable board committee details."
            },
            {
                "stage": 2,
                "sender": "Advisory Desk <m-a.briefing@morganstanley-partner-asia.com>",
                "subject": "Re: Private & Confidential: Project Falcon Board Alignment",
                "body": "Due to strict SEBI insider trading embargoes, the draft term sheet has been uploaded to our encrypted Virtual Data Room (VDR). Kindly authenticate via your corporate executive credentials to sign off prior to 10:00 AM.",
                "attacker_intent": "Inject artificial urgency combined with high-stakes regulatory secrecy."
            },
            {
                "stage": 3,
                "sender": "Virtual Data Room Gateway <auth@vdr-secure-dataroom-asia.cc>",
                "subject": "ACTION REQUIRED: Authenticate Session to Decrypt Falcon_TermSheet.pdf",
                "body": "Single-sign-on verification required. Click below to confirm board authorization key: [Access Virtual Data Room]",
                "attacker_intent": "Credential harvesting landing page mimicking YES BANK Executive ADFS Portal."
            }
        ]
    },
    {
        "code": "AI-SWIFT-2026-02",
        "title": "Deutsche Bank Frankfurt Nostro Account Routing Alteration",
        "target_tier": "TREASURY_FOREX",
        "ai_model": "Gemini 1.5 Pro Cyber-Recon / DeepSeek-R1",
        "attack_vector": "SWIFT_MANDATE",
        "difficulty": "LEVEL_5_ZERO_DAY_ADAPTIVE",
        "targets": 140, "clicks": 8, "reports": 122,
        "dialogue": [
            {
                "stage": 1,
                "sender": "Correspondent Banking <clearing-ops@deutsche-clearing-frankfurt.cc>",
                "subject": "SWIFT Nostro Advisory: EUR Clearing Batch #DB-98412",
                "body": "Attention Chief Dealer Treasury: Notice regarding today's incoming commercial EUR clearing batch. TARGET2 system maintenance requires temporary rerouting to our Frankfurt sub-account.",
                "attacker_intent": "Mimic interbank clearing terminology familiar to senior dealing room operators."
            },
            {
                "stage": 2,
                "sender": "Correspondent Banking <clearing-ops@deutsche-clearing-frankfurt.cc>",
                "subject": "URGENT: Revised BIC Mandate & MT199 Confirmation Broadcast",
                "body": "To prevent settlement failure and intraday penalty charges, please route all upcoming outward SWIFT payments for Deutsche Bank AG via BIC DEUTDEDD99X immediately. Download MT199 dispatch: [Download MT199]",
                "attacker_intent": "Divert high-value commercial interbank wire transfers to attacker-controlled escrow accounts."
            }
        ]
    },
    {
        "code": "AI-AUDIT-2026-03",
        "title": "RBI Inspection Special Cell: Pre-Audit Core Banking Data Extract",
        "target_tier": "PRIVILEGED_IT",
        "ai_model": "Gemini 1.5 Pro Cyber-Recon / DeepSeek-R1",
        "attack_vector": "REGULATORY_AUDIT",
        "difficulty": "LEVEL_4_CONVERSATIONAL",
        "targets": 120, "clicks": 5, "reports": 108,
        "dialogue": [
            {
                "stage": 1,
                "sender": "Special Inspection Cell <dos-inspection@rbi-supervision-gov.in.org>",
                "subject": "Statutory Notice: Ad-hoc Cyber Resilience Audit CSITE/2026/08",
                "body": "To the Chief Technology Officer & CBS Domain Administrators: Pursuant to Section 35A of the Banking Regulation Act, YES BANK has been selected for an off-cycle technical audit.",
                "attacker_intent": "Exploit fear of regulatory enforcement to demand privileged database schema."
            },
            {
                "stage": 2,
                "sender": "Special Inspection Cell <dos-inspection@rbi-supervision-gov.in.org>",
                "subject": "URGENT: Secure File Transfer Portal for Database Schema Submission",
                "body": "Upload the sanitized Active Directory privileged user matrix and Oracle CBS schema dump to the RBI Secure SFTP gateway within 6 hours: [Access RBI Supervision SFTP]",
                "attacker_intent": "Capture privileged domain administrator credentials to orchestrate lateral cloud movement."
            }
        ]
    },
    {
        "code": "AI-WIRE-2026-04",
        "title": "UltraTech Cement Vendor Escrow Mandate Revision",
        "target_tier": "WIRE_AUTHORIZER",
        "ai_model": "Gemini 1.5 Pro Cyber-Recon / DeepSeek-R1",
        "attack_vector": "VENDOR_BANK_CHANGE",
        "difficulty": "LEVEL_4_CONVERSATIONAL",
        "targets": 180, "clicks": 14, "reports": 152,
        "dialogue": [
            {
                "stage": 1,
                "sender": "Treasury Comptroller <treasury@ultratech-cement-finance.com>",
                "subject": "Commercial Settlement Mandate: Q3 Supply Clearing",
                "body": "Dear Wholesale Relationship Team, regarding the ₹45 Crore quarterly vendor clearing due on the 30th, our board has approved a consolidation of our treasury banking accounts.",
                "attacker_intent": "Infiltrate established commercial banking relationship with believable corporate vendor context."
            },
            {
                "stage": 2,
                "sender": "Treasury Comptroller <treasury@ultratech-cement-finance.com>",
                "subject": "ACTION: Update Bank Account Mandate File for RTGS Batch",
                "body": "Attached is the board resolution and revised bank account mandate. Please ensure the checker releases funds to the new account without delay: [Review Mandate File]",
                "attacker_intent": "Bypass maker-checker controls by posing as an impatient high-value corporate client."
            }
        ]
    }
]


def seed_cxo_cohort_if_empty(db: Session):
    """Populates exactly 500 High-Value Targets (HVT) and AI Spear-Phishing campaigns if empty."""
    member_count = db.query(VipCohortMember).count()
    if member_count >= 500:
        return

    # 1. Seed AI Campaigns
    for c in SEED_AI_CAMPAIGNS:
        existing = db.query(AiSpearCampaign).filter(AiSpearCampaign.campaign_code == c["code"]).first()
        if not existing:
            comp_rate = round((c["clicks"] / max(c["targets"], 1)) * 100, 1)
            camp = AiSpearCampaign(
                campaign_code=c["code"],
                title=c["title"],
                target_tier=c["target_tier"],
                ai_model=c["ai_model"],
                attack_vector=c["attack_vector"],
                difficulty_level=c["difficulty"],
                multi_stage_dialogue=json.dumps(c["dialogue"]),
                targets_enrolled=c["targets"],
                clicks_detected=c["clicks"],
                reports_detected=c["reports"],
                compromise_rate=comp_rate,
                status="ACTIVE"
            )
            db.add(camp)
    db.commit()

    # 2. Seed 500 VIP Members across tiers
    vip_roles = {
        "CXO_BOARD": [
            ("Prashant Kumar", "Managing Director & CEO", "Senior Leadership & CXO"),
            ("Niranjan Banodkar", "Chief Financial Officer", "Senior Leadership & CXO"),
            ("Rajan Pental", "Executive Director", "Senior Leadership & CXO"),
            ("Anita Pai", "Chief Operating Officer", "Senior Leadership & CXO"),
            ("Sanjay Khemani", "Chief Information Security Officer", "Senior Leadership & CXO"),
            ("Tushar Patankar", "Chief Risk Officer", "Senior Leadership & CXO"),
            ("Sunil Agarwal", "Non-Executive Board Director", "Senior Leadership & CXO"),
            ("Alok Kher", "Executive Assistant to MD & CEO", "Senior Leadership & CXO")
        ],
        "TREASURY_FOREX": [
            ("Pooja Hegde", "Chief Forex Dealer", "Treasury & Forex"),
            ("Karthik Subramanian", "Interbank Money Market Trader", "Treasury & Forex"),
            ("Kunal Kapoor", "Senior Currency Derivatives Specialist", "Treasury & Forex"),
            ("Aditya Varma", "Head of SWIFT Messaging Gateway", "Treasury & Forex"),
            ("Neha Kulkarni", "Forex Liquidity Risk Analyst", "Treasury & Forex")
        ],
        "WIRE_AUTHORIZER": [
            ("Siddharth Rao", "AVP Large Corporate Banking Approver", "Corporate & Wholesale Banking"),
            ("Debjani Sen", "Trade Finance & LC Issuance Lead", "Wealth & Private Banking"),
            ("Gaurav Malhotra", "RTGS High-Value Wire Signatory", "Corporate & Wholesale Banking"),
            ("Divya Krishnan", "Wholesale Escrow Account Authorizer", "Wealth & Private Banking"),
            ("Harshvardhan Patel", "Commercial Credit Clearing Checker", "Credit & Risk Underwriting")
        ],
        "PRIVILEGED_IT": [
            ("Amit Sharma", "Core Banking Cloud Infrastructure Lead", "IT & Cloud Infrastructure"),
            ("Meera Nambiar", "Active Directory Domain Administrator", "IT & Cloud Infrastructure"),
            ("Naveen Reddy", "CBS Database Architect (Oracle/Finacle)", "IT & Cloud Infrastructure"),
            ("Rohan Mathur", "Lead Enterprise Firewall Engineer", "IT & Cloud Infrastructure"),
            ("Shweta Joshi", "Privileged Access Management (PAM) Admin", "IT & Cloud Infrastructure")
        ]
    }

    first_names = ["Arun", "Deepak", "Vikram", "Pooja", "Preeti", "Suresh", "Manoj", "Ritu", "Alok", "Archana", "Nidhi", "Sanjay"]
    last_names = ["Singhania", "Deshmukh", "Chauhan", "Bhattacharya", "Menon", "Joshi", "Iyer", "Grover", "Saxena", "Pillai"]

    created_vips = []
    current_idx = 100

    for tier, target_count in VIP_TIER_COUNTS.items():
        base_roles = vip_roles[tier]
        for i in range(target_count):
            current_idx += 1
            vip_code = f"VIP-YB-{current_idx:04d}"

            if i < len(base_roles):
                name, role, dept = base_roles[i]
                email = f"{name.lower().replace(' ', '.')}@yesbank.in"
            else:
                fn = random.choice(first_names)
                ln = random.choice(last_names)
                name = f"{fn} {ln}"
                email = f"{fn.lower()}.{ln.lower()}{current_idx}@yesbank.in"
                role, dept = base_roles[i % len(base_roles)][1], base_roles[i % len(base_roles)][2]

            # High resilience baseline for VIPs, but low percentage phish-prone
            roll = random.random()
            if roll < 0.08:
                # Phish prone VIP
                clicked = random.randint(1, 2)
                reported = random.randint(0, 1)
                resilience = round(random.uniform(55.0, 72.0), 1)
                risk_lvl = "HIGH"
                white_glove = "DEBRIEF_SCHEDULED"
            else:
                clicked = 0
                reported = random.randint(2, 4)
                resilience = round(random.uniform(85.0, 98.0), 1)
                risk_lvl = "LOW"
                white_glove = "CLEARED"

            member = VipCohortMember(
                vip_code=vip_code,
                name=name,
                email=email,
                role=role,
                tier=tier,
                department=dept,
                branch="Corporate HQ Mumbai BKC" if tier in ["CXO_BOARD", "TREASURY_FOREX"] else random.choice(["Mumbai Fort", "Delhi Connaught Place", "Bengaluru MG Road"]),
                region="West" if tier in ["CXO_BOARD", "TREASURY_FOREX"] else random.choice(["West", "North", "South"]),
                resilience_score=resilience,
                risk_level=risk_lvl,
                simulations_sent=random.randint(3, 5),
                simulations_clicked=clicked,
                simulations_reported=reported,
                white_glove_status=white_glove,
                last_test_date=datetime.utcnow() - timedelta(days=random.randint(2, 30))
            )
            created_vips.append(member)

    db.bulk_save_objects(created_vips)
    db.commit()
    print(f"[+] Initialized exact 500 High-Value Targets (HVT) for YES BANK CXO Cohort.")


class SimulateAttackRequest(BaseModel):
    vip_id: int
    campaign_id: int


class ScheduleDebriefRequest(BaseModel):
    vip_id: int
    notes: Optional[str] = "Confidential 1-on-1 executive cyber debrief scheduled with CISO."


@router.get("/stats")
def get_cxo_stats(db: Session = Depends(get_db)):
    """Returns executive defense metrics for the 500 VIP CXO / Treasury cohort."""
    seed_cxo_cohort_if_empty(db)

    total_vips = db.query(VipCohortMember).count()
    avg_resilience = db.query(func.avg(VipCohortMember.resilience_score)).scalar() or 86.4

    # Calculate phish-prone percentage in VIP cohort
    clicked_vips = db.query(VipCohortMember).filter(VipCohortMember.simulations_clicked > 0).count()
    phish_prone_pct = round((clicked_vips / max(total_vips, 1)) * 100, 1)

    # Tier breakdown
    tier_counts = {}
    for tier in VIP_TIER_COUNTS.keys():
        cnt = db.query(VipCohortMember).filter(VipCohortMember.tier == tier).count()
        tier_counts[tier] = cnt

    scheduled_debriefs = db.query(VipCohortMember).filter(VipCohortMember.white_glove_status == "DEBRIEF_SCHEDULED").count()
    cleared_vips = db.query(VipCohortMember).filter(VipCohortMember.white_glove_status == "CLEARED").count()

    return {
        "monitored_vip_seats": total_vips,
        "target_scope": "500 High-Value Targets (HVT) Dedicated Quota",
        "cohort_resilience_score": round(avg_resilience, 1),
        "cohort_phish_prone_percent": phish_prone_pct,
        "tier_distribution": tier_counts,
        "active_ai_campaigns": db.query(AiSpearCampaign).count(),
        "white_glove_debriefs_scheduled": scheduled_debriefs,
        "white_glove_debriefs_cleared": cleared_vips,
        "ai_model_orchestrator": "Gemini 1.5 Pro Cyber-Recon / DeepSeek-R1",
        "attack_complexity_baseline": "Level 4 (Multi-Stage Adaptive BEC Dialogue)"
    }


@router.get("/targets")
def get_vip_targets(
    tier: Optional[str] = Query(None),
    risk_level: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Returns paginated directory of the 500 VIP cohort members."""
    seed_cxo_cohort_if_empty(db)

    query = db.query(VipCohortMember)
    if tier and tier != "ALL":
        query = query.filter(VipCohortMember.tier == tier)
    if risk_level and risk_level != "ALL":
        query = query.filter(VipCohortMember.risk_level == risk_level)
    if search:
        search_fmt = f"%{search}%"
        query = query.filter(
            or_(
                VipCohortMember.name.ilike(search_fmt),
                VipCohortMember.email.ilike(search_fmt),
                VipCohortMember.vip_code.ilike(search_fmt),
                VipCohortMember.role.ilike(search_fmt),
                VipCohortMember.department.ilike(search_fmt)
            )
        )

    total_records = query.count()
    rows = query.order_by(
        VipCohortMember.simulations_clicked.desc(),
        VipCohortMember.resilience_score.asc()
    ).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for m in rows:
        items.append({
            "id": m.id,
            "vip_code": m.vip_code,
            "name": m.name,
            "email": m.email,
            "role": m.role,
            "tier": m.tier,
            "department": m.department,
            "branch": m.branch,
            "region": m.region,
            "resilience_score": m.resilience_score,
            "risk_level": m.risk_level,
            "simulations_sent": m.simulations_sent,
            "simulations_clicked": m.simulations_clicked,
            "simulations_reported": m.simulations_reported,
            "white_glove_status": m.white_glove_status,
            "last_test_date": m.last_test_date.isoformat() if m.last_test_date else None
        })

    return {
        "total": total_records,
        "page": page,
        "page_size": page_size,
        "total_pages": (total_records + page_size - 1) // page_size,
        "targets": items
    }


@router.get("/campaigns")
def get_ai_campaigns(db: Session = Depends(get_db)):
    """Returns active Generative AI spear-phishing campaigns with multi-stage dialogue trees."""
    seed_cxo_cohort_if_empty(db)

    camps = db.query(AiSpearCampaign).all()
    results = []
    for c in camps:
        results.append({
            "id": c.id,
            "campaign_code": c.campaign_code,
            "title": c.title,
            "target_tier": c.target_tier,
            "ai_model": c.ai_model,
            "attack_vector": c.attack_vector,
            "difficulty_level": c.difficulty_level,
            "targets_enrolled": c.targets_enrolled,
            "clicks_detected": c.clicks_detected,
            "reports_detected": c.reports_detected,
            "compromise_rate": c.compromise_rate,
            "status": c.status,
            "dialogue_tree": json.loads(c.multi_stage_dialogue) if c.multi_stage_dialogue else []
        })

    return {"campaigns": results}


@router.post("/simulate-attack")
def simulate_ai_spear_attack(
    payload: SimulateAttackRequest,
    db: Session = Depends(get_db)
):
    """
    Simulates an adaptive multi-stage AI spear-phishing scenario against a designated VIP target.
    Calculates simulated behavioral response and issues an educational white-glove debrief.
    """
    vip = db.query(VipCohortMember).filter(VipCohortMember.id == payload.vip_id).first()
    if not vip:
        raise HTTPException(status_code=404, detail="VIP cohort member not found.")

    camp = db.query(AiSpearCampaign).filter(AiSpearCampaign.id == payload.campaign_id).first()
    if not camp:
        raise HTTPException(status_code=404, detail="Campaign not found.")

    # High resilience targets (score >= 80) have higher report rate (75% report, 25% click)
    is_compromised = random.random() > (vip.resilience_score / 100.0)

    vip.simulations_sent += 1
    camp.targets_enrolled += 1

    if is_compromised:
        vip.simulations_clicked += 1
        vip.white_glove_status = "DEBRIEF_SCHEDULED"
        vip.resilience_score = max(40.0, round(vip.resilience_score - 12.0, 1))
        vip.risk_level = "HIGH" if vip.resilience_score < 70 else "MEDIUM"
        camp.clicks_detected += 1
        result_message = f"VULNERABILITY DETECTED: {vip.name} ({vip.role}) engaged with Stage 3 wire transfer link. Confidential 1-on-1 white-glove CISO debrief scheduled."
    else:
        vip.simulations_reported += 1
        vip.resilience_score = min(99.0, round(vip.resilience_score + 4.0, 1))
        camp.reports_detected += 1
        result_message = f"DEFENSE VALIDATED: {vip.name} successfully recognized conversational BEC pattern and reported to YES BANK SOC via Outlook Add-in! Resilience score elevated."

    camp.compromise_rate = round((camp.clicks_detected / max(camp.targets_enrolled, 1)) * 100, 1)
    vip.last_test_date = datetime.utcnow()

    db.commit()

    return {
        "success": True,
        "vip_name": vip.name,
        "vip_role": vip.role,
        "campaign_title": camp.title,
        "compromised": is_compromised,
        "resilience_score": vip.resilience_score,
        "white_glove_status": vip.white_glove_status,
        "message": result_message
    }


@router.post("/schedule-debrief")
def schedule_white_glove_debrief(
    payload: ScheduleDebriefRequest,
    db: Session = Depends(get_db)
):
    """Marks white-glove debrief as completed by CISO, restoring VIP resilience baseline."""
    vip = db.query(VipCohortMember).filter(VipCohortMember.id == payload.vip_id).first()
    if not vip:
        raise HTTPException(status_code=404, detail="VIP member not found.")

    vip.white_glove_status = "CLEARED"
    vip.resilience_score = min(95.0, round(vip.resilience_score + 15.0, 1))
    vip.risk_level = "LOW" if vip.resilience_score >= 80 else "MEDIUM"
    db.commit()

    return {
        "success": True,
        "vip_name": vip.name,
        "status": "CLEARED",
        "new_resilience_score": vip.resilience_score,
        "message": f"White-glove executive debrief completed for {vip.name}. High-value defense resilience verified."
    }
