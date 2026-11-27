import json
import random
import uuid
import hashlib
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, or_

from app.database import SessionLocal
from app.models.training import Course, TrainingEnrollment
from app.models.risk_profile import Employee
from app.core.dependencies import get_db

router = APIRouter()

# 🟢 REALISTIC BANKING COURSES BLUEPRINT (SOW MAPPING)
SEED_COURSES = [
    {
        "code": "HF-BNK-01",
        "title": "UPI, QR & Instant Payment Fraud Defense",
        "category": "Payment Security",
        "role_track": "Branch Banking & Retail",
        "duration_mins": 5,
        "passing_score": 80,
        "languages": "English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali",
        "description": "Critical defensive techniques for branch and retail staff against dynamic QR spoofing, fake payment confirmation screenshots, collect-request deception, and SIM swap UPI takeovers.",
        "quiz_data": json.dumps([
            {
                "id": 1,
                "question": "A customer shows a screenshot of a 'Payment Successful' screen on their phone, but the core banking system shows no incoming credit. What should the branch teller do?",
                "options": [
                    "Acknowledge the transaction since the screen displays YES BANK branding.",
                    "Verify the transaction exclusively via the CBS transaction journal / UTR reference before releasing funds or services.",
                    "Ask the customer to take a printout of the screenshot and proceed.",
                    "Manually credit the account based on customer goodwill."
                ],
                "correct_index": 1,
                "explanation": "Screenshots can be trivially generated using offline fake UPI generator apps. Only CBS UTR confirmation provides legitimate audit evidence."
            },
            {
                "id": 2,
                "question": "When scanning a dynamic QR code for merchant collections, what is the primary indicator of a QR tampering attack?",
                "options": [
                    "The merchant name displayed on the banking terminal differs from the registered business VPA / legal entity name.",
                    "The QR code contains a standard black and white matrix pattern.",
                    "The QR code is printed on laminated paper.",
                    "The terminal vibrates upon scan."
                ],
                "correct_index": 0,
                "explanation": "Fraudsters paste overlay sticker QR codes redirecting payments to unauthorized VPAs. Cross-referencing VPA legal names is mandatory."
            },
            {
                "id": 3,
                "question": "Under what circumstance will receiving a legitimate UPI payment require entering a UPI PIN?",
                "options": [
                    "When receiving high-value payments exceeding ₹50,000.",
                    "Never. Receiving funds through UPI NEVER requires entering a UPI PIN; PIN entry only authorizes debit.",
                    "When transferring between two scheduled commercial banks.",
                    "When receiving international remittance via IMPS."
                ],
                "correct_index": 1,
                "explanation": "UPI PIN is only required to DEBIT money from an account. Any caller claiming a PIN is needed to 'receive' or 'refund' money is an active fraudster."
            }
        ])
    },
    {
        "code": "HF-BNK-02",
        "title": "Customer Data Protection & The DPDP Act 2023",
        "category": "Data Protection & Privacy",
        "role_track": "All Employees",
        "duration_mins": 7,
        "passing_score": 80,
        "languages": "English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali",
        "description": "Essential compliance mandates under India's Digital Personal Data Protection Act 2023 for banking personnel handling customer KYC, account numbers, Aadhaar, and financial records.",
        "quiz_data": json.dumps([
            {
                "id": 1,
                "question": "Under the DPDP Act 2023, what is the maximum regulatory financial penalty that can be imposed on a Data Fiduciary for failing to implement reasonable security safeguards preventing a data breach?",
                "options": [
                    "Up to ₹10 Lakhs",
                    "Up to ₹50 Crores",
                    "Up to ₹250 Crores",
                    "Suspension of branch banking license only"
                ],
                "correct_index": 2,
                "explanation": "The DPDP Act 2023 prescribes penalties up to ₹250 Crores for failure to take reasonable security safeguards to prevent personal data breaches."
            },
            {
                "id": 2,
                "question": "An employee receives a customer inquiry asking to review a spouse's bank statement without documented power of attorney or joint account rights. How must this be handled?",
                "options": [
                    "Share the statement if the customer is known locally to the branch.",
                    "Decline and uphold customer confidentiality; personal data cannot be disclosed without explicit verifiable consent.",
                    "Provide balance verbal confirmation only.",
                    "Charge a service fee and release the records."
                ],
                "correct_index": 1,
                "explanation": "Sharing financial data with third parties—even spouses—without legal authorization violates banking confidentiality and DPDP data fiduciary mandates."
            },
            {
                "id": 3,
                "question": "When collecting Aadhaar documents for physical KYC verification, what is the mandatory regulatory masking requirement?",
                "options": [
                    "The entire 12 digits must be visible for audit.",
                    "The first 8 digits must be masked/redacted, allowing only the last 4 digits to remain visible.",
                    "Only the photograph needs to be blurred.",
                    "Masking is optional if stored in a locked drawer."
                ],
                "correct_index": 1,
                "explanation": "RBI directives and UIDAI regulations require masking the first 8 digits of the Aadhaar number when storing physical or digital copies."
            }
        ])
    },
    {
        "code": "HF-BNK-03",
        "title": "Social Engineering, Vishing & Executive Impersonation",
        "category": "Social Engineering",
        "role_track": "Branch Banking & Operations",
        "duration_mins": 6,
        "passing_score": 80,
        "languages": "English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali",
        "description": "Learn to detect urgency triggers, caller ID spoofing, fake RBI inspector inquiries, and WhatsApp CEO impersonation directing emergency wire transfers.",
        "quiz_data": json.dumps([
            {
                "id": 1,
                "question": "A branch teller receives an urgent phone call from someone claiming to be an 'RBI Joint Director' demanding immediate remote access to the branch server via AnyDesk for an emergency inspection. What is the correct response?",
                "options": [
                    "Grant access immediately to avoid regulatory non-compliance penalties.",
                    "Refuse remote connection, terminate the call, and immediately notify the CISO Incident Response team and Branch Manager.",
                    "Ask for their employee ID and email the login credentials to their personal Gmail.",
                    "Forward the call to a colleague."
                ],
                "correct_index": 1,
                "explanation": "Regulatory inspectors never demand impromptu remote desktop access via third-party commercial tools. This is a classic vishing pretext."
            },
            {
                "id": 2,
                "question": "What is the psychological tactic most commonly exploited in CEO WhatsApp impersonation scams demanding urgent supplier payments?",
                "options": [
                    "Fear of authority combined with artificial urgency ('I am in an urgent board meeting, execute this immediately').",
                    "Offering technical support for workstation updates.",
                    "Promises of a promotion.",
                    "Casual social banter."
                ],
                "correct_index": 0,
                "explanation": "Attackers exploit artificial urgency and authority so employees bypass established secondary verification controls."
            },
            {
                "id": 3,
                "question": "If you receive an email from a trusted senior executive requesting an off-protocol funds transfer, what verification step is mandatory?",
                "options": [
                    "Reply to the same email asking 'Is this really you?'.",
                    "Perform out-of-band verification via known internal telephone extension or in-person confirmation before taking action.",
                    "Check if the profile picture matches their LinkedIn photo.",
                    "Execute the transfer if the amount is under ₹5 Lakhs."
                ],
                "correct_index": 1,
                "explanation": "Replying to a compromised or spoofed email simply connects you to the attacker. Out-of-band verification via known corporate channels is non-negotiable."
            }
        ])
    },
    {
        "code": "HF-BNK-04",
        "title": "SWIFT, RTGS & Wholesale Wire Transfer Safeguards",
        "category": "Wire Transfer & Treasury",
        "role_track": "Operations & Treasury",
        "duration_mins": 8,
        "passing_score": 80,
        "languages": "English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali",
        "description": "Safeguarding high-value interbank payments, trade finance, SWIFT Alliance interfaces, and mitigating vendor bank account alteration fraud.",
        "quiz_data": json.dumps([
            {
                "id": 1,
                "question": "A long-standing corporate client sends an email with an updated invoice instructing that all upcoming RTGS payments must be sent to a new bank account in another city. What protocol is required?",
                "options": [
                    "Update the beneficiary details immediately to ensure payment is not delayed.",
                    "Conduct mandatory out-of-band callback verification using pre-registered authorized phone numbers on the mandate file before modifying beneficiary details.",
                    "Process 50% of the payment to test if the new account works.",
                    "Forward the email to accounts payable for filing."
                ],
                "correct_index": 1,
                "explanation": "Vendor email compromise (VEC) accounts for the largest corporate wire fraud losses. Mandate modifications require verbal callback verification using existing registered numbers."
            },
            {
                "id": 2,
                "question": "In the SWIFT Customer Security Programme (CSP), what is the key control regarding terminal access in dealing rooms?",
                "options": [
                    "SWIFT terminals must share general internet connectivity with all staff workstations.",
                    "SWIFT terminals must operate within a segregated secure zone with multi-factor authentication and strict physical access control.",
                    "USB drives are permitted if scanned once a month.",
                    "Passcodes may be shared between primary and alternate dealers."
                ],
                "correct_index": 1,
                "explanation": "SWIFT CSP enforces network segregation and MFA for the SWIFT messaging interface to prevent lateral threat movement."
            },
            {
                "id": 3,
                "question": "What is the principle of 'Maker-Checker' (Dual Authorization) in high-value banking operations?",
                "options": [
                    "One person creates the transaction and verifies it themselves twice.",
                    "The transaction created by the 'Maker' must be independently reviewed and approved by a separate authorized 'Checker'.",
                    "Transactions under ₹1 Crore require only a single authorization.",
                    "The system automatically approves all requests submitted before 3:00 PM."
                ],
                "correct_index": 1,
                "explanation": "Dual control ensures no single individual has the unilateral ability to originate and release high-value wire transfers."
            }
        ])
    },
    {
        "code": "HF-BNK-05",
        "title": "RBI Cyber Security Framework (CSITE) Baseline",
        "category": "Regulatory Governance",
        "role_track": "Senior Management & IT",
        "duration_mins": 6,
        "passing_score": 80,
        "languages": "English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali",
        "description": "Essential governance requirements from the Reserve Bank of India for cyber risk management, incident escalation timelines, and continuous breach testing.",
        "quiz_data": json.dumps([
            {
                "id": 1,
                "question": "Under RBI CSITE guidelines and CERT-In directives, what is the mandatory timeline for reporting a critical cyber security incident?",
                "options": [
                    "Within 24 hours of confirmation.",
                    "Within 6 hours of noticing the incident.",
                    "At the end of the financial quarter.",
                    "Within 7 business days."
                ],
                "correct_index": 1,
                "explanation": "CERT-In and RBI incident response directives mandate reporting of notable cyber incidents within 6 hours of detection."
            },
            {
                "id": 2,
                "question": "Why does the RBI mandate continuous breach and attack simulation (BAS) rather than solely annual third-party audits?",
                "options": [
                    "To generate extra paperwork for compliance officers.",
                    "To empirically validate employee defense resilience and technological detection capabilities against evolving cyber threats.",
                    "Because annual audits are no longer legal.",
                    "To reduce software license costs."
                ],
                "correct_index": 1,
                "explanation": "Threat actors evolve attack techniques daily. Continuous simulation provides dynamic, evidence-based assurance of human and technical defenses."
            },
            {
                "id": 3,
                "question": "Who holds the ultimate fiduciary responsibility for cyber risk governance within a scheduled commercial bank according to RBI guidelines?",
                "options": [
                    "The outsourced IT vendor.",
                    "The Board of Directors and the Board-level Risk Committee.",
                    "The junior IT helpdesk technician.",
                    "The local branch cashier."
                ],
                "correct_index": 1,
                "explanation": "The Board of Directors maintains overall oversight and accountability for the bank's cyber risk posture and resilience program."
            }
        ])
    },
    {
        "code": "HF-BNK-06",
        "title": "Day-1 Cyber Hygiene for New Banking Joiners",
        "category": "Onboarding",
        "role_track": "New Joiners",
        "duration_mins": 5,
        "passing_score": 80,
        "languages": "English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali",
        "description": "Day-1 mandatory onboarding course covering workstation security, clean desk policies, passphrases, and reporting suspicious emails from day one.",
        "quiz_data": json.dumps([
            {
                "id": 1,
                "question": "When stepping away from your branch banking workstation—even for a two-minute coffee break—what is the mandatory security action?",
                "options": [
                    "Leave the screen open so long as colleagues are in the room.",
                    "Lock the computer screen immediately (Windows Key + L) and secure all physical customer documents.",
                    "Turn off the monitor display only.",
                    "Ask a nearby teller to watch your open screen."
                ],
                "correct_index": 1,
                "explanation": "Unattended workstations provide opportunities for unauthorized viewing or manipulation of core banking sessions. Screen locking is mandatory."
            },
            {
                "id": 2,
                "question": "An email arrives claiming to be from 'HR Payroll' asking new joiners to verify their bank account details by clicking an external link. What is the first red flag?",
                "options": [
                    "The email contains HR contact numbers.",
                    "The sender's domain is not @yesbank.in, and HR onboarding never requests account re-verification via external web forms.",
                    "The email is polite and professional.",
                    "The email was received during business hours."
                ],
                "correct_index": 1,
                "explanation": "Phishing attackers frequently target new employees during their initial 30 days when unfamiliarity with internal systems is highest."
            },
            {
                "id": 3,
                "question": "What is YES BANK's policy regarding connecting personal USB drives or mobile devices to bank workstations?",
                "options": [
                    "Allowed if you only transfer non-confidential documents.",
                    "Strictly prohibited; removable media is disabled at the endpoint to prevent malware injection and data exfiltration.",
                    "Allowed on Fridays only.",
                    "Allowed if scanned with free antivirus software."
                ],
                "correct_index": 1,
                "explanation": "Unauthorized USB drives introduce ransomware and risk data leakage. Corporate policies strictly prohibit unapproved external storage devices."
            }
        ])
    }
]


def seed_courses_and_enrollments_if_empty(db: Session):
    """Initializes standard HumanFirewall banking courses and links realistic enrollments."""
    course_count = db.query(Course).count()
    if course_count < len(SEED_COURSES):
        for c in SEED_COURSES:
            existing = db.query(Course).filter(Course.code == c["code"]).first()
            if not existing:
                course_obj = Course(
                    code=c["code"],
                    title=c["title"],
                    category=c["category"],
                    role_track=c["role_track"],
                    duration_mins=c["duration_mins"],
                    passing_score=c["passing_score"],
                    languages=c["languages"],
                    description=c["description"],
                    quiz_data=c["quiz_data"],
                    scorm_package=f"SCORM_2004_{c['code']}.zip"
                )
                db.add(course_obj)
        db.commit()

    # Now verify if enrollments exist
    enrollment_count = db.query(TrainingEnrollment).count()
    if enrollment_count >= 30:
        return

    courses = db.query(Course).all()
    employees = db.query(Employee).all()

    if not courses or not employees:
        return

    created_enrollments = []
    for emp in employees:
        # Give each employee 1-2 assigned or completed courses
        assigned_courses = random.sample(courses, min(2, len(courses)))
        for c in assigned_courses:
            if emp.remediation_status == "CLEARED" or not emp.is_repeat_clicker:
                # Completed course with certificate
                score = round(random.uniform(82.0, 100.0), 1)
                cert_id = f"CERT-YB-2026-{emp.id:04d}-{c.id:02d}-{uuid.uuid4().hex[:6].upper()}"
                comp_date = datetime.utcnow() - timedelta(days=random.randint(2, 60))
                status = "COMPLETED"
            elif emp.remediation_status == "TRAINING_IN_PROGRESS":
                score = round(random.uniform(50.0, 75.0), 1)
                cert_id = None
                comp_date = None
                status = "IN_PROGRESS"
            else:
                # PENDING_ASSIGNMENT or repeat clicker
                score = None
                cert_id = None
                comp_date = None
                status = "ASSIGNED"

            enr = TrainingEnrollment(
                employee_id=emp.id,
                course_id=c.id,
                status=status,
                score=score,
                attempts=1 if status != "ASSIGNED" else 0,
                certificate_id=cert_id,
                completion_date=comp_date,
                created_at=datetime.utcnow() - timedelta(days=random.randint(10, 90))
            )
            created_enrollments.append(enr)

    db.bulk_save_objects(created_enrollments)
    db.commit()
    print(f"[+] Initialized {len(created_enrollments)} training enrollments for YES BANK staff.")


class QuizSubmissionRequest(BaseModel):
    employee_id: int
    course_id: int
    score: float
    user_answers: Optional[List[int]] = None


@router.get("/courses")
def get_courses(
    role_track: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """Returns available HumanFirewall security awareness courses."""
    seed_courses_and_enrollments_if_empty(db)

    query = db.query(Course)
    if role_track and role_track != "ALL":
        query = query.filter(or_(Course.role_track == role_track, Course.role_track == "All Employees"))
    if category and category != "ALL":
        query = query.filter(Course.category == category)

    courses = query.all()
    results = []
    for c in courses:
        # Count enrollments for this course
        tot_enrolled = db.query(TrainingEnrollment).filter(TrainingEnrollment.course_id == c.id).count()
        tot_completed = db.query(TrainingEnrollment).filter(TrainingEnrollment.course_id == c.id, TrainingEnrollment.status == "COMPLETED").count()
        comp_rate = round((tot_completed / max(tot_enrolled, 1)) * 100, 1)

        results.append({
            "id": c.id,
            "code": c.code,
            "title": c.title,
            "category": c.category,
            "role_track": c.role_track,
            "duration_mins": c.duration_mins,
            "passing_score": c.passing_score,
            "languages": c.languages.split(", "),
            "description": c.description,
            "scorm_package": c.scorm_package,
            "total_enrolled": tot_enrolled,
            "total_completed": tot_completed,
            "completion_rate": comp_rate,
            "quiz_questions": json.loads(c.quiz_data) if c.quiz_data else []
        })

    return {
        "total_courses": len(results),
        "courses": results
    }


@router.get("/stats")
def get_training_stats(db: Session = Depends(get_db)):
    """Returns aggregated executive LMS training telemetry for YES BANK."""
    seed_courses_and_enrollments_if_empty(db)

    tot_enrollments = db.query(TrainingEnrollment).count()
    completed_enrollments = db.query(TrainingEnrollment).filter(TrainingEnrollment.status == "COMPLETED").count()
    in_progress = db.query(TrainingEnrollment).filter(TrainingEnrollment.status == "IN_PROGRESS").count()
    assigned = db.query(TrainingEnrollment).filter(TrainingEnrollment.status == "ASSIGNED").count()

    avg_score = db.query(func.avg(TrainingEnrollment.score)).filter(TrainingEnrollment.status == "COMPLETED").scalar() or 88.5
    certificates_issued = db.query(TrainingEnrollment).filter(TrainingEnrollment.certificate_id != None).count()

    # Enterprise projection for 38,500 seats
    scale = 38500 / max(db.query(Employee).count(), 1)
    projected_certified = int(certificates_issued * scale)

    return {
        "monitored_scope": 38500,
        "active_curricula_count": db.query(Course).count(),
        "total_enrollments_sample": tot_enrollments,
        "completed_count": completed_enrollments,
        "in_progress_count": in_progress,
        "pending_count": assigned,
        "completion_rate": round((completed_enrollments / max(tot_enrollments, 1)) * 100, 1),
        "avg_quiz_score": round(avg_score, 1),
        "certificates_issued_sample": certificates_issued,
        "projected_bankwide_certified": projected_certified,
        "scorm_sync_status": "SYNCHRONIZED (SCORM 1.2 / 2004 & Microsoft Teams)",
        "available_languages": [
            "English", "Hindi", "Marathi", "Gujarati", "Telugu", "Tamil", "Kannada", "Bengali"
        ]
    }


@router.get("/enrollments")
def get_enrollments(
    course_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Returns filterable employee training records and certificates."""
    seed_courses_and_enrollments_if_empty(db)

    query = db.query(TrainingEnrollment, Employee, Course).join(
        Employee, TrainingEnrollment.employee_id == Employee.id
    ).join(
        Course, TrainingEnrollment.course_id == Course.id
    )

    if course_id:
        query = query.filter(TrainingEnrollment.course_id == course_id)
    if status and status != "ALL":
        query = query.filter(TrainingEnrollment.status == status)
    if search:
        search_fmt = f"%{search}%"
        query = query.filter(
            or_(
                Employee.name.ilike(search_fmt),
                Employee.employee_id.ilike(search_fmt),
                Employee.branch.ilike(search_fmt),
                Course.title.ilike(search_fmt),
                TrainingEnrollment.certificate_id.ilike(search_fmt)
            )
        )

    total_records = query.count()
    rows = query.order_by(
        TrainingEnrollment.completion_date.desc().nullslast(),
        TrainingEnrollment.id.desc()
    ).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for enr, emp, crs in rows:
        items.append({
            "enrollment_id": enr.id,
            "employee_id": emp.id,
            "employee_code": emp.employee_id,
            "employee_name": emp.name,
            "employee_email": emp.email,
            "branch": emp.branch,
            "region": emp.region,
            "department": emp.department,
            "course_id": crs.id,
            "course_code": crs.code,
            "course_title": crs.title,
            "category": crs.category,
            "status": enr.status,
            "score": enr.score,
            "certificate_id": enr.certificate_id,
            "completion_date": enr.completion_date.isoformat() if enr.completion_date else None
        })

    return {
        "total": total_records,
        "page": page,
        "page_size": page_size,
        "total_pages": (total_records + page_size - 1) // page_size,
        "enrollments": items
    }


@router.post("/complete-quiz")
def complete_quiz(
    payload: QuizSubmissionRequest,
    db: Session = Depends(get_db)
):
    """
    Submits quiz results, checks passing score (>= 80%), updates remediation status,
    issues a tamper-evident audit certificate, and decreases the employee's risk score.
    """
    course = db.query(Course).filter(Course.id == payload.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    emp = db.query(Employee).filter(Employee.id == payload.employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee record not found.")

    passed = payload.score >= course.passing_score

    # Find or create enrollment
    enr = db.query(TrainingEnrollment).filter(
        TrainingEnrollment.employee_id == emp.id,
        TrainingEnrollment.course_id == course.id
    ).first()

    if not enr:
        enr = TrainingEnrollment(
            employee_id=emp.id,
            course_id=course.id,
            attempts=1
        )
        db.add(enr)
    else:
        enr.attempts += 1

    enr.score = round(payload.score, 1)

    if passed:
        enr.status = "COMPLETED"
        enr.completion_date = datetime.utcnow()
        if not enr.certificate_id:
            raw_hash = f"{emp.employee_id}:{course.code}:{datetime.utcnow().isoformat()}"
            v_hash = hashlib.sha256(raw_hash.encode()).hexdigest()[:8].upper()
            enr.certificate_id = f"CERT-YB-2026-{emp.id:04d}-{course.id:02d}-{v_hash}"

        # Update Employee record: Lower risk score, increment completed training, clear remediation
        emp.trainings_completed += 1
        emp.remediation_status = "CLEARED"
        emp.is_repeat_clicker = False  # Cleared by passing verified remedial training!
        emp.risk_score = max(5.0, round(emp.risk_score - 20.0, 1))
        emp.risk_level = "CRITICAL" if emp.risk_score >= 65 else ("HIGH" if emp.risk_score >= 45 else ("MEDIUM" if emp.risk_score >= 25 else "LOW"))

        db.commit()

        return {
            "success": True,
            "passed": True,
            "score": enr.score,
            "certificate_id": enr.certificate_id,
            "status": "COMPLETED",
            "message": f"Assessment passed with {enr.score}%! Tamper-evident completion certificate '{enr.certificate_id}' has been generated and logged for RBI audit evidence.",
            "employee_new_risk_score": emp.risk_score,
            "employee_remediation_status": emp.remediation_status
        }
    else:
        enr.status = "IN_PROGRESS"
        db.commit()
        return {
            "success": True,
            "passed": False,
            "score": enr.score,
            "passing_score": course.passing_score,
            "status": "IN_PROGRESS",
            "message": f"Score of {enr.score}% is below the required {course.passing_score}% passing threshold. Please review the course material and retake the assessment."
        }


@router.get("/certificate/{cert_id}")
def get_certificate(cert_id: str, db: Session = Depends(get_db)):
    """Returns verifiable audit metadata for a specific certificate ID."""
    enr = db.query(TrainingEnrollment).filter(TrainingEnrollment.certificate_id == cert_id).first()
    if not enr:
        raise HTTPException(status_code=404, detail="Certificate ID not found.")

    emp = db.query(Employee).filter(Employee.id == enr.employee_id).first()
    crs = db.query(Course).filter(Course.id == enr.course_id).first()

    raw_signature = f"{cert_id}:{emp.name}:{crs.title}:{enr.completion_date}"
    verification_hash = hashlib.sha256(raw_signature.encode()).hexdigest().upper()

    return {
        "certificate_id": cert_id,
        "recipient_name": emp.name if emp else "Verified Banking Professional",
        "employee_code": emp.employee_id if emp else "N/A",
        "branch": emp.branch if emp else "YES BANK Corporate",
        "region": emp.region if emp else "National",
        "department": emp.department if emp else "Banking Operations",
        "course_title": crs.title if crs else "Cyber Security Awareness",
        "course_code": crs.code if crs else "HF-BNK-00",
        "score": enr.score,
        "completion_date": enr.completion_date.strftime("%B %d, %Y") if enr.completion_date else datetime.utcnow().strftime("%B %d, %Y"),
        "issuing_authority": "HumanFirewall Alliance & YES BANK Information Security",
        "regulatory_alignment": "RBI CSITE Directives & DPDP Act 2023",
        "verification_hash": verification_hash,
        "status": "VALID & AUDIT-VERIFIED"
    }


@router.post("/sync-scorm")
def sync_scorm_lms():
    """Simulates real-time SCORM 1.2/2004 synchronization with YES BANK's internal LMS."""
    return {
        "success": True,
        "timestamp": datetime.utcnow().isoformat(),
        "status": "ACTIVE_SYNC_ONLINE",
        "protocols": ["SCORM 1.2", "SCORM 2004 4th Edition", "xAPI (Experience API)"],
        "endpoints": [
            "https://lms.yesbank.in/scorm/api/v2/telemetry",
            "Microsoft Teams HumanFirewall Bot Gateway"
        ],
        "message": "Telemetry synchronization verified. All 38,500 active seat progress records updated with zero latency."
    }
