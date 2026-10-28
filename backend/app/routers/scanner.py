import asyncio
import socket
import psutil
from fastapi import APIRouter, Query
from app.websocket.manager import manager
try:
    # pyrefly: ignore [missing-import]
    import scapy.all as scapy
except ImportError:
    scapy = None

from app.services.scanner import (
    scan_network, scan_ports_advanced, get_mac_address, 
    get_device_vendor, get_hostname, detect_device_type,
    scan_stop_event, audit_stop_event
)

router = APIRouter()

@router.get("/interfaces")
async def get_interfaces():
    """Returns real interfaces if possible, otherwise a safe fallback."""
    interfaces = []
    try:
        stats = psutil.net_if_stats()
        addrs = psutil.net_if_addrs()
        for name, info in addrs.items():
            if name in stats and stats[name].isup:
                for addr in info:
                    if addr.family == socket.AF_INET:
                        interfaces.append({"name": name, "ip": addr.address, "netmask": addr.netmask})
        if not interfaces:
            return [{"name": "Simulated_ETH0", "ip": "192.168.1.50", "netmask": "255.255.255.0"}]
        return interfaces
    except Exception:
        return [{"name": "Simulated_ETH0", "ip": "192.168.1.50", "netmask": "255.255.255.0"}]

@router.get("/run-scan")
async def run_network_scan(interface: str, target: str = "192.168.1.0/24", use_npcap: bool = True):
    """
    Performs real-time subnet discovery with live WebSocket progress streaming and deep host fingerprinting.
    """
    loop = asyncio.get_running_loop()

    await manager.broadcast({
        "type": "execution_step",
        "command": f"Initiating subnet reconnaissance sweep on {target}...",
        "progress": 0,
        "status": "scanning"
    })

    await manager.broadcast({
        "type": "scan_progress",
        "progress": 0,
        "current_ip": "",
        "live_count": 0,
        "scanned": 0,
        "total": 254,
        "message": f"Starting subnet sweep on {target}..."
    })

    # Synchronous progress callback invoked inside worker threads, safely scheduling broadcast onto asyncio loop
    def on_progress(pct: int, current_ip: str, live_count: int, scanned_count: int = 0, total_count: int = 254):
        coro = manager.broadcast({
            "type": "scan_progress",
            "progress": pct,
            "current_ip": current_ip,
            "live_count": live_count,
            "scanned": scanned_count,
            "total": total_count,
            "message": f"Sweeping {target}... {pct}% ({scanned_count}/{total_count} IPs checked, {live_count} live)"
        })
        asyncio.run_coroutine_threadsafe(coro, loop)

    def on_host_found(host_dict: dict):
        coro = manager.broadcast({
            "type": "scan_host_discovered",
            "host": host_dict
        })
        asyncio.run_coroutine_threadsafe(coro, loop)

    # Execute multi-threaded network scan with real-time host streaming
    hosts = await asyncio.to_thread(scan_network, target, on_progress, on_host_found)

    # Scapy enhanced Layer-2 ARP sweep & MAC/Vendor enrich if available
    if use_npcap and scapy is not None:
        try:
            def enrich_scapy(host_list):
                try:
                    arp_res, _ = scapy.arping(target, timeout=2.0, verbose=0)
                    arp_map = {r.psrc: r.hwsrc.upper() for s, r in arp_res}
                    existing_ips = {h["ip"] for h in host_list}

                    # Enrich already found hosts
                    for h in host_list:
                        if h["ip"] in arp_map:
                            h["mac"] = arp_map[h["ip"]]
                            h["vendor"] = get_device_vendor(h["mac"])
                            h["device_type"] = detect_device_type(h["ip"], h.get("hostname", ""), h["vendor"])

                    # Add any newly discovered hosts found by Scapy Layer-2 ARP
                    for ip, mac in arp_map.items():
                        if ip not in existing_ips and mac not in ("FF:FF:FF:FF:FF:FF", "00:00:00:00:00:00"):
                            vendor = get_device_vendor(mac)
                            hostname = get_hostname(ip)
                            dev_type = detect_device_type(ip, hostname, vendor)
                            new_host = {
                                "ip": ip,
                                "mac": mac,
                                "vendor": vendor,
                                "hostname": hostname,
                                "device_type": dev_type,
                                "status": "ONLINE"
                            }
                            host_list.append(new_host)
                            existing_ips.add(ip)
                except Exception:
                    pass
                host_list.sort(key=lambda h: [int(x) if x.isdigit() else 0 for x in h["ip"].split(".")])
                return host_list

            hosts = await asyncio.to_thread(enrich_scapy, hosts)
        except Exception:
            pass

    await manager.broadcast({
        "type": "scan_progress",
        "progress": 100,
        "scanned": 254,
        "total": 254,
        "live_count": len(hosts),
        "message": f"Subnet sweep complete. {len(hosts)} active targets discovered."
    })

    await manager.broadcast({
        "type": "execution_step",
        "command": f"Subnet Recon Complete: {len(hosts)} responsive nodes discovered and classified.",
        "progress": 100,
        "status": "idle"
    })

    return {"status": "success", "hosts": hosts}

@router.get("/audit-target")
async def audit_target(
    ip: str,
    mode: str = Query("top100", description="Port range mode: top100, top1000, all65535"),
    use_npcap: bool = True
):
    """
    Performs comprehensive port auditing and deep protocol banner grabbing with live WebSocket progress streaming.
    Supports Top 100, Top 1000, and Full 65,535 Ports scanning.
    """
    loop = asyncio.get_running_loop()

    mode_label = "Top 100 Ports" if mode == "top100" else ("Top 1,000 Ports" if mode == "top1000" else "All 65,535 Ports")

    await manager.broadcast({
        "type": "execution_step",
        "command": f"Initiating {mode_label} security audit & service discovery on {ip}...",
        "progress": 0,
        "status": "initializing"
    })

    await manager.broadcast({
        "type": "audit_progress",
        "progress": 0,
        "scanned": 0,
        "total": 65535 if mode == "all65535" else (1000 if mode == "top1000" else 100),
        "open_found": 0,
        "current_port": 0,
        "message": f"Starting {mode_label} audit on {ip}..."
    })

    def on_audit_progress(pct: int, scanned: int, total: int, open_found: int, current_p: int):
        coro = manager.broadcast({
            "type": "audit_progress",
            "progress": pct,
            "scanned": scanned,
            "total": total,
            "open_found": open_found,
            "current_port": current_p,
            "message": f"Auditing {mode_label}: {pct}% ({scanned}/{total} ports checked, {open_found} open)"
        })
        asyncio.run_coroutine_threadsafe(coro, loop)

    def on_port_found(p: int):
        coro = manager.broadcast({
            "type": "audit_port_discovered",
            "port": p,
            "ip": ip
        })
        asyncio.run_coroutine_threadsafe(coro, loop)

    # Perform asynchronous advanced port scan
    services, bruteforce_candidates = await asyncio.to_thread(
        scan_ports_advanced,
        ip,
        mode,
        None,
        use_npcap,
        on_audit_progress,
        on_port_found
    )

    await manager.broadcast({
        "type": "audit_progress",
        "progress": 100,
        "scanned": len(services),
        "total": 65535 if mode == "all65535" else (1000 if mode == "top1000" else 100),
        "open_found": len(services),
        "message": f"Port audit completed. Found {len(services)} open services on {ip}."
    })

    await manager.broadcast({
        "type": "execution_step",
        "command": f"Audit Complete for {ip}: {len(services)} open ports mapped, {len(bruteforce_candidates)} exploit vectors identified.",
        "progress": 100,
        "status": "success"
    })

    return {
        "ip": ip,
        "services": services,
        "bruteforce_ports": bruteforce_candidates,
        "message": f"Identified {len(services)} open services and {len(bruteforce_candidates)} potential attack vectors."
    }

@router.get("/npcap-status")
async def get_npcap_status():
    """Checks if Scapy/Npcap driver is installed and loadable on the server."""
    if scapy is not None:
        try:
            if "NotAvailable" in str(scapy.conf.L2socket) or not getattr(scapy.conf, "use_pcap", False):
                raise RuntimeError("Npcap driver is missing or load failed (wpcap.dll is missing).")
            return {"npcap_installed": True, "message": "Npcap packet driver is active and loadable."}
        except Exception as e:
            return {"npcap_installed": False, "message": f"Npcap loading failed: {str(e)}"}
    return {"npcap_installed": False, "message": "Npcap packet driver is missing or Python Scapy is not installed."}

@router.get("/download-npcap")
async def download_npcap():
    """Allows downloading the npcap installer from the server root or redirects to official source."""
    import os
    from fastapi.responses import FileResponse, RedirectResponse
    installer_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "npcap-installer.exe"))
    if os.path.exists(installer_path):
        return FileResponse(installer_path, filename="npcap-installer.exe", media_type="application/octet-stream")
    return RedirectResponse(url="https://npcap.com/#download", status_code=302)

@router.post("/stop-scan")
async def stop_subnet_scan():
    """Signals the subnet reconnaissance thread pool to halt immediately."""
    scan_stop_event.set()
    await manager.broadcast({
        "type": "execution_step",
        "command": "⚠️ RECON HALTED: Subnet sweep aborted by operator.",
        "progress": 100,
        "status": "idle"
    })
    return {"status": "success", "message": "Subnet scan stopped"}

@router.post("/stop-audit")
async def stop_port_audit():
    """Signals the port audit thread pool to halt immediately."""
    audit_stop_event.set()
    await manager.broadcast({
        "type": "execution_step",
        "command": "⚠️ AUDIT HALTED: Target port scan aborted by operator.",
        "progress": 100,
        "status": "idle"
    })
    return {"status": "success", "message": "Port audit stopped"}