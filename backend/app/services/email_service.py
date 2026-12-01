import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import asyncio
import os
from email.utils import formataddr



import os
import requests
from app.settings import EMAIL_USER, EMAIL_PASS, SMTP_SERVER, SMTP_PORT

EMAIL = EMAIL_USER
PASSWORD = EMAIL_PASS

# Optional HTTPS REST mailers (bypasses cloud host SMTP port blocks on port 443)
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "")

# ---------- TEMPLATES (professional, generic) ----------

def template_security(name, link):
    return f"""
    <html>
    <body style="margin:0;background:#f2f2f2;font-family:Arial;">
      <div style="max-width:600px;margin:40px auto;background:white;border-radius:8px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.1);">
        <div style="background:#1a73e8;color:white;padding:15px;font-size:18px;">Security Alert</div>
        <div style="padding:20px;">
          <p>Hi {name},</p>
          <p>We detected a sign-in from a new device. If this wasn't you, please review your account.</p>
          <div style="text-align:center;margin:30px;">
            <a href="{link}" style="background:#1a73e8;color:white;padding:12px 25px;text-decoration:none;border-radius:5px;font-weight:bold;">
              Review Activity
            </a>
          </div>
          <p style="font-size:13px;color:#666;">This link expires in 24 hours.</p>
        </div>
        <div style="background:#f5f5f5;padding:15px;font-size:12px;color:#888;text-align:center;">
          Internal Security Awareness Exercise
        </div>
      </div>
    </body>
    </html>
    """

def template_reset(name, link):
    return f"""
    <html>
    <body style="margin:0;background:#f4f6f8;font-family:Arial;">
      <div style="max-width:600px;margin:40px auto;background:white;padding:30px;border-radius:8px;">
        <h2 style="color:#333;">Reset Your Password</h2>
        <p>Hello {name},</p>
        <p>We received a request to reset your password.</p>
        <div style="text-align:center;margin:30px;">
          <a href="{link}" style="background:#2d89ef;color:white;padding:12px 25px;text-decoration:none;border-radius:5px;">
            Reset Password
          </a>
        </div>
        <p style="font-size:13px;color:#777;">If you didn’t request this, ignore this email.</p>
      </div>
    </body>
    </html>
    """

def template_suspension(name, link):
    return f"""
    <html>
    <body style="margin:0;background:#fff3f3;font-family:Arial;">
      <div style="max-width:600px;margin:40px auto;background:white;border:1px solid #ff4d4f;border-radius:8px;">
        <div style="background:#ff4d4f;color:white;padding:15px;font-size:18px;">Account Notice</div>
        <div style="padding:20px;">
          <p>Dear {name},</p>
          <p>Your account requires verification to avoid interruption.</p>
          <div style="text-align:center;margin:30px;">
            <a href="{link}" style="background:#ff4d4f;color:white;padding:12px 25px;text-decoration:none;border-radius:5px;">
              Verify Account
            </a>
          </div>
          <p style="font-size:13px;color:#999;">Internal training message.</p>
        </div>
      </div>
    </body>
    </html>
    """

def template_lms_enrollment(name, course_title, course_code, duration_mins, course_link, login_url=None, username=None, password=None):
    credentials_block = ""
    if username and password:
        credentials_block = f"""
          <div style="background: #0f172a; border: 1px solid #0284c7; border-radius: 8px; padding: 16px 20px; margin: 18px 0;">
            <div style="font-size: 12px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px;">
              Your LMS Portal Login Credentials
            </div>
            <div style="font-size: 13px; color: #e2e8f0; line-height: 1.8;">
              <strong>Portal URL:</strong> <a href="{login_url or course_link}" style="color: #38bdf8;">{login_url or course_link}</a><br/>
              <strong>Username:</strong> <code style="background: #1e293b; padding: 2px 6px; border-radius: 4px; color: #f8fafc;">{username}</code><br/>
              <strong>Temporary Password:</strong> <code style="background: #1e293b; padding: 2px 6px; border-radius: 4px; color: #fbbf24;">{password}</code>
            </div>
            <div style="font-size: 11px; color: #94a3b8; margin-top: 8px;">
              Note: This learner account grants access strictly to Security Training (LMS) and your completion certificates.
            </div>
          </div>
        """
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b0f19; color: #e2e8f0; margin: 0; padding: 20px; }}
        .card {{ max-width: 580px; margin: 20px auto; background: #121826; border: 1px solid #1e293b; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }}
        .header {{ background: linear-gradient(135deg, #0284c7, #2563eb); padding: 24px 30px; text-align: left; }}
        .header h1 {{ color: #ffffff; font-size: 20px; margin: 0 0 6px 0; font-weight: 700; letter-spacing: 0.5px; }}
        .header p {{ color: #bae6fd; font-size: 13px; margin: 0; }}
        .content {{ padding: 30px; line-height: 1.6; font-size: 14px; color: #cbd5e1; }}
        .badge {{ display: inline-block; background: #0369a1; color: #ffffff; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 15px; }}
        .course-box {{ background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 18px 20px; margin: 20px 0; }}
        .course-title {{ font-size: 16px; font-weight: 700; color: #38bdf8; margin: 0 0 8px 0; }}
        .course-meta {{ font-size: 12px; color: #94a3b8; }}
        .btn-container {{ text-align: center; margin: 30px 0 20px 0; }}
        .btn {{ display: inline-block; background: linear-gradient(135deg, #0284c7, #0ea5e9); color: #ffffff !important; text-decoration: none; font-weight: 700; font-size: 14px; padding: 14px 32px; border-radius: 8px; box-shadow: 0 4px 12px rgba(14, 165, 233, 0.4); text-transform: uppercase; letter-spacing: 0.5px; }}
        .footer {{ background: #0a0f1d; padding: 18px 30px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #1e293b; }}
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>Security Awareness Training Enrollment</h1>
          <p>Corporate Cyber Defense & Compliance Academy</p>
        </div>
        <div class="content">
          <div class="badge">Mandatory Training Assignment</div>
          <p>Hello <strong>{name}</strong>,</p>
          <p>You have been enrolled into a security awareness training module to reinforce email security and incident defense standards.</p>
          
          <div class="course-box">
            <div class="course-title">{course_title}</div>
            <div class="course-meta">Code: {course_code} &bull; Duration: {duration_mins} Minutes &bull; Passing Score: 80% &bull; Certificate: SHA-256 Audit Seal</div>
          </div>
          {credentials_block}
          <p>Please sign in with your credentials above (or use the direct link below) and complete the brief quiz assessment to satisfy your training requirement.</p>

          <div class="btn-container">
            <a href="{course_link}" class="btn" target="_blank">Start Course &amp; Assessment &rarr;</a>
          </div>

          <p style="font-size: 12px; color: #94a3b8; margin-top: 25px;">
            Direct link: <a href="{course_link}" style="color: #38bdf8; word-break: break-all;">{course_link}</a>
          </p>
        </div>
        <div class="footer">
          Enterprise Security Operations &bull; In accordance with Enterprise Cyber Security Guidelines
        </div>
      </div>
    </body>
    </html>
    """

def get_template(template_id, name, link):
    return {
        "security": template_security,
        "reset": template_reset,
        "suspension": template_suspension,
        "lms_enrollment": template_lms_enrollment,
    }.get(template_id, template_security)(name, link)

# ---------- SEND (sync + async wrapper) ----------

def _log_mock_link(to_email, subject, html_content):
    import re
    print(f"    To: {to_email}")
    print(f"    Subject: {subject}")
    links = re.findall(r'href=["\'](http[s]?://[^"\']+)["\']', html_content)
    if links:
        print(f"    Simulation Click Link: {links[0]}")
    else:
        print("    No links found in HTML content.")

def send_via_resend(to_email, subject, html_content, sender_title="Enterprise Security Gateway"):
    api_key = os.getenv("RESEND_API_KEY", RESEND_API_KEY)
    if not api_key:
        return False
    try:
        from_address = os.getenv("RESEND_FROM", f"{sender_title} <onboarding@resend.dev>")
        resp = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json={
                "from": from_address,
                "to": [to_email],
                "subject": subject,
                "html": html_content
            },
            timeout=10
        )
        if resp.status_code in (200, 201):
            print(f"[+] Phishing email successfully sent to {to_email} via Resend HTTPS API (Port 443).")
            return True
        else:
            print(f"[-] Resend API returned status {resp.status_code}: {resp.text}")
            return False
    except Exception as e:
        print(f"[-] Resend HTTPS API error: {e}")
        return False

def send_via_brevo(to_email, subject, html_content, sender_title="Enterprise Security Gateway"):
    api_key = os.getenv("BREVO_API_KEY", BREVO_API_KEY)
    if not api_key:
        return False
    try:
        sender_email = EMAIL or os.getenv("BREVO_SENDER_EMAIL", "security@enterprise.local")
        resp = requests.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={
                "api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            json={
                "sender": {"name": sender_title, "email": sender_email},
                "to": [{"email": to_email}],
                "subject": subject,
                "htmlContent": html_content
            },
            timeout=10
        )
        if resp.status_code in (200, 201):
            print(f"[+] Phishing email successfully sent to {to_email} via Brevo HTTPS API (Port 443).")
            return True
        else:
            print(f"[-] Brevo API returned status {resp.status_code}: {resp.text}")
            return False
    except Exception as e:
        print(f"[-] Brevo HTTPS API error: {e}")
        return False

def send_email(to_email, subject, html_content, sender_title="Enterprise Security Gateway"):
    # 1. Attempt HTTPS REST APIs (Port 443) - Guaranteed to bypass cloud firewall restrictions
    if send_via_resend(to_email, subject, html_content, sender_title):
        return
    if send_via_brevo(to_email, subject, html_content, sender_title):
        return

    # 2. Standard SMTP (Port 587 STARTTLS & Port 465 SSL)
    msg = MIMEMultipart()
    msg["From"] = formataddr((sender_title, EMAIL or "security@enterprise.local"))
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.attach(MIMEText(html_content, "html"))

    if not EMAIL or not PASSWORD:
        print(f"[-] SMTP credentials not configured. Mock-delivering email for {to_email}:")
        _log_mock_link(to_email, subject, html_content)
        return

    delivered = False
    # Attempt 1: Port 587 (STARTTLS)
    try:
        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT or 587, timeout=12)
        server.starttls()
        server.login(EMAIL, PASSWORD)
        server.send_message(msg)
        server.quit()
        delivered = True
        print(f"[+] Phishing email successfully sent to {to_email} via SMTP (Port 587).")
    except Exception as e1:
        if "Network is unreachable" in str(e1) or "[Errno 101]" in str(e1):
            print(f"[!] Outbound SMTP Port 587 blocked by cloud host firewall ({e1}). Render Free blocks raw SMTP ports 25, 465, and 587.")
        else:
            print(f"[!] SMTP Port 587 failed ({e1}). Attempting automatic fallback to Port 465 SSL...")
            # Attempt 2: Port 465 (SSL fallback)
            try:
                server_ssl = smtplib.SMTP_SSL(SMTP_SERVER, 465, timeout=12)
                server_ssl.login(EMAIL, PASSWORD)
                server_ssl.send_message(msg)
                server_ssl.quit()
                delivered = True
                print(f"[+] Phishing email successfully sent to {to_email} via SMTP SSL (Port 465).")
            except Exception as e2:
                print(f"[!] SMTP Port 465 fallback also failed: {e2}")

    if not delivered:
        print(f"[-] FALLBACK: Mock-delivering email. See details below:")
        _log_mock_link(to_email, subject, html_content)

async def send_email_async(to_email, subject, html_content):
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, send_email, to_email, subject, html_content)