import os
from dotenv import load_dotenv
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from app.database import init_db
from app.websocket.manager import manager
from app.routers import dashboard, export, ddos, scanner, bruteforce, phishing, sandbox, auth, risk_profile, training, reporter, remediator, cxo_cohort, ciso_review

# Load environment variables
load_dotenv()

ENABLE_DOCS = os.getenv("ENABLE_DOCS", "false").lower() == "true"

app = FastAPI(
    title="Security Gateway",
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

# 🟢 ANTI-RECONNAISSANCE & SECURITY HEADERS MIDDLEWARE
@app.middleware("http")
async def security_hardening_middleware(request: Request, call_next):
    # 1. Drop common automated hacker / bot scanner probe paths immediately
    probe_prefixes = (
        "/.env", "/.git", "/wp-admin", "/wp-login.php", "/phpmyadmin",
        "/config.json", "/admin.php", "/xmlrpc.php", "/actuator", "/vendor/"
    )
    req_path = request.url.path.lower()
    if any(req_path.startswith(p) for p in probe_prefixes):
        return Response(status_code=404, content=b"")

    response = await call_next(request)

    # 2. Strip server and technology disclosure banners
    if "server" in response.headers:
        del response.headers["server"]
    if "x-powered-by" in response.headers:
        del response.headers["x-powered-by"]

    # 3. Add defense-in-depth security headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    return response

# 🟢 GLOBAL SANITIZED EXCEPTION HANDLER (Prevents leaking local paths / SQL errors)
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[!] Security Alert: Unhandled exception on {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"error": "An internal service error occurred. The incident has been recorded."}
    )

from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler
from app.routers.phishing import limiter

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


from fastapi.staticfiles import StaticFiles

# BASE DIRECTORY LOGIC
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PHISHING_SITE_DIR = os.path.join(BASE_DIR, "..", "phishing-site")
if not os.path.exists(PHISHING_SITE_DIR):
    PHISHING_SITE_DIR = os.path.join(BASE_DIR, "..", "..", "phishing-site")
if not os.path.exists(PHISHING_SITE_DIR):
    os.makedirs(PHISHING_SITE_DIR, exist_ok=True)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
is_wildcard = "*" in allowed_origins or not allowed_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if is_wildcard else allowed_origins,
    allow_credentials=not is_wildcard,
    allow_methods=["*"],
    allow_headers=["*"],
)

import asyncio

@app.on_event("startup")
async def startup():
    init_db()
    # 🟢 Priority 3: Startup Crash Recovery & Auto-Resume
    try:
        from app.routers.phishing import auto_resume_interrupted_campaigns
        asyncio.create_task(auto_resume_interrupted_campaigns())
    except Exception as e:
        print(f"[-] Auto-resume startup hook error: {e}")

# 🟢 STEALTH ROOT ENDPOINT (No software name, technology, or version disclosure)
@app.get("/")
async def root():
    return JSONResponse(status_code=200, content={"status": "healthy"})

# 🟢 FIX: Handle Favicon.ico 404 error
@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    return Response(status_code=204)

# SERVING THE PHISHING PAGE
if os.path.exists(PHISHING_SITE_DIR):
    app.mount("/phishing-site", StaticFiles(directory=PHISHING_SITE_DIR), name="phishing-site")

# 🟢 SERVE DOCUMENTATION PDF DIRECTLY
@app.get("/docs-pdf")
async def download_docs_pdf():
    pdf_path = os.path.abspath(os.path.join(BASE_DIR, "..", "..", "RoBlockSec_BreachSimu_Documentation.pdf"))
    if not os.path.exists(pdf_path):
        pdf_path = os.path.abspath(os.path.join(BASE_DIR, "..", "RoBlockSec_BreachSimu_Documentation.pdf"))
    if os.path.exists(pdf_path):
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename="RoBlockSec_BreachSimu_Documentation.pdf"
        )
    return JSONResponse(status_code=404, content={"error": "Documentation PDF not found"})




# ROUTERS
app.include_router(ddos.router, prefix="/ddos")
app.include_router(phishing.router, prefix="/phishing")
app.include_router(dashboard.router, prefix="/dashboard")
app.include_router(export.router, prefix="/export")
app.include_router(bruteforce.router, prefix="/bruteforce")
app.include_router(scanner.router, prefix="/scanner", tags=["Scanner"])
app.include_router(sandbox.router, prefix="/sandbox", tags=["Sandbox"])
app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(risk_profile.router, prefix="/risk-profile", tags=["Risk Profiling"])
app.include_router(training.router, prefix="/training", tags=["LMS Training"])
app.include_router(reporter.router, prefix="/reporter", tags=["Phishing Reporter"])
app.include_router(remediator.router, prefix="/remediator", tags=["Automated Remediator"])
app.include_router(cxo_cohort.router, prefix="/cxo-cohort", tags=["CXO Cohort"])
app.include_router(ciso_review.router, prefix="/ciso-review", tags=["CISO Review"])
# Ensure this is included

# WEBSOCKET ENDPOINT
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    print(f"[+] WS CONNECTED | Active Connections: {len(manager.active_connections)}")
    try:
        while True:
            data = await websocket.receive_text()
            # Respond to pings to keep Cloudflare tunnel alive
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        print("[-] WS DISCONNECTED")
    except Exception as e:
        manager.disconnect(websocket)
        print(f"[!] WS ERROR: {e}")