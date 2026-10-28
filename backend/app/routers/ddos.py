from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
import socket
from app.services.ddos_engine import start_syn_flood, start_udp_flood, start_http_flood, stop_event
from app.websocket.manager import manager

router = APIRouter()

class DDoSRequest(BaseModel):
    target_ip: str
    attack_type: str
    duration: int
    port: int = 80
    threads: int = 1
    speed_delay: float = 0.0      # seconds between packets per thread
    custom_payload: str = ""       # UDP custom payload
    subsite: str = "/"             # HTTP subsite path
    wait_for_reply: bool = False   # HTTP wait for response

@router.get("/resolve")
async def resolve_host(url: str):
    try:
        hostname = url.replace("https://", "").replace("http://", "").split('/')[0]
        ip = socket.gethostbyname(hostname)
        return {"hostname": hostname, "ip": ip}
    except Exception:
        raise HTTPException(status_code=400, detail="DNS Resolution Failed")

@router.get("/probe")
async def probe_resilience(target_ip: str, port: int = 80):
    """
    Evaluates whether the target host can handle the stress test by checking socket responsiveness and round-trip latency.
    """
    import time
    if not target_ip:
        raise HTTPException(status_code=400, detail="Target IP is required")

    start_time = time.time()
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(2.5)
        res = sock.connect_ex((target_ip, int(port)))
        latency_ms = round((time.time() - start_time) * 1000, 1)
        sock.close()

        if res == 0:
            if latency_ms < 350:
                return {
                    "status": "ONLINE",
                    "can_handle": True,
                    "verdict": "CAN HANDLE LOAD (Resilient)",
                    "latency_ms": latency_ms,
                    "assessment": f"Target host {target_ip}:{port} responded promptly ({latency_ms} ms). Network stack and firewall successfully absorbed or filtered volumetric traffic without denial of service."
                }
            else:
                return {
                    "status": "DEGRADED",
                    "can_handle": True,
                    "verdict": "CAN HANDLE LOAD WITH DEGRADATION (Strained)",
                    "latency_ms": latency_ms,
                    "assessment": f"Target host {target_ip}:{port} remained reachable but experienced elevated latency ({latency_ms} ms). Connection queues are experiencing backpressure."
                }
        else:
            return {
                "status": "UNRESPONSIVE",
                "can_handle": False,
                "verdict": "CANNOT HANDLE LOAD (Overwhelmed)",
                "latency_ms": None,
                "assessment": f"Target host {target_ip}:{port} failed TCP connection (Error code: {res}). Service is unresponsive or dropped connection under stress."
            }
    except Exception as e:
        return {
            "status": "TIMEOUT",
            "can_handle": False,
            "verdict": "CANNOT HANDLE LOAD (Connection Timed Out)",
            "latency_ms": None,
            "assessment": f"Connection to {target_ip}:{port} timed out after 2.5s. Target service was overwhelmed or unreachable."
        }


@router.post("/execute")
async def execute_ddos(request: DDoSRequest, background_tasks: BackgroundTasks):
    if request.attack_type == "SYN Flood":
        background_tasks.add_task(
            start_syn_flood,
            request.target_ip, request.duration,
            request.port, request.threads, request.speed_delay
        )
    elif request.attack_type == "UDP Flood":
        background_tasks.add_task(
            start_udp_flood,
            request.target_ip, request.duration,
            request.port, request.threads, request.custom_payload, request.speed_delay
        )
    elif request.attack_type == "HTTP Flood":
        background_tasks.add_task(
            start_http_flood,
            request.target_ip, request.duration,
            request.port, request.threads,
            request.subsite, request.wait_for_reply, request.speed_delay
        )
    return {"status": "started"}

@router.post("/stop")
async def stop_attack():
    stop_event.set()
    await manager.broadcast({"type": "ddos_status", "message": "EMERGENCY STOP SIGNAL RECEIVED", "active": False})
    return {"status": "stopping"}