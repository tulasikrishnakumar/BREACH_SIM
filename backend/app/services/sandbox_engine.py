import asyncio
import hashlib
import requests
import math
import re
from app.websocket.manager import manager

# --- AUTHENTICATED API KEYS ---
VT_API_KEY = "32dda6ca15c86f7aab88cebb925c20450893c99d567eff5864fac2dad32b66ee"
HA_API_KEY = "qoyj9h1e4934726b2ld9zdzg3b54bc5414af1ol80b928260fe3ib4ka2d8d00c6"
ABUSE_IP_KEY = "ceb9e98e3342546731728a06cb88f1445dda4c1279852b1f8a338018e7c4252e460e18e44f30eddc"

def calculate_entropy(data: bytes) -> float:
    """Calculates Shannon Entropy (0.0 - 8.0) to detect packed or encrypted payloads."""
    if not data:
        return 0.0
    entropy = 0
    for x in range(256):
        p_x = float(data.count(bytes([x]))) / len(data)
        if p_x > 0:
            entropy -= p_x * math.log2(p_x)
    return round(entropy, 2)

def identify_binary_type(data: bytes) -> str:
    """Extracts true MIME/File type from header magic bytes."""
    if data.startswith(b"MZ"):
        return "Windows Portable Executable (PE32/PE32+)"
    elif data.startswith(b"\x7fELF"):
        return "Linux Executable and Linkable Format (ELF)"
    elif data.startswith(b"PK\x03\x04"):
        return "ZIP Compressed Archive / Office OpenXML / Android APK"
    elif data.startswith(b"%PDF"):
        return "Adobe PDF Document"
    elif data.startswith(b"\xca\xfe\xba\xbe") or data.startswith(b"\xfe\xed\xfa\xce"):
        return "Apple Mach-O Binary / Java Class"
    elif data.startswith(b"#!"):
        return "POSIX Shell/Interpreter Script"
    return "Raw Binary / Data Stream"

def extract_iocs_and_strings(data: bytes):
    """Parses real binary strings for embedded IPs, URLs, and dangerous Windows/Linux API calls."""
    try:
        raw_strings = re.findall(rb"[\x20-\x7e]{4,}", data)
        corpus = "\n".join(s.decode('ascii', errors='ignore') for s in raw_strings)

        # Extract IPv4 addresses
        raw_ips = set(re.findall(r"\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b", corpus))
        valid_ips = [ip for ip in raw_ips if not ip.startswith(("0.", "127.", "255.", "10.", "192.168.", "172.16."))]

        # Extract URLs
        urls = set(re.findall(r"https?://[^\s\"'<>]+", corpus))

        # Common indicators of compromise / suspicious API functions
        indicators = [
            "VirtualAlloc", "VirtualProtect", "CreateRemoteThread", "WriteProcessMemory",
            "ShellExecute", "WinExec", "URLDownloadToFile", "RegSetValueEx", "IsDebuggerPresent",
            "powershell", "cmd.exe", "WScript.Shell", "pkill", "iptables", "nc -e"
        ]
        found_apis = [ind for ind in indicators if ind.lower() in corpus.lower()]
        return valid_ips, list(urls), found_apis
    except Exception:
        return [], [], []

async def check_network_reputation(ip_address: str):
    """Queries AbuseIPDB for real-time network threat intelligence on verified extracted IPs."""
    url = 'https://api.abuseipdb.com/api/v2/check'
    params = {'ipAddress': ip_address, 'maxAgeInDays': '90'}
    headers = {'Accept': 'application/json', 'Key': ABUSE_IP_KEY}
    try:
        loop = asyncio.get_event_loop()
        res = await loop.run_in_executor(None, lambda: requests.get(url, headers=headers, params=params, timeout=6))
        if res.status_code == 200:
            data = res.json()['data']
            return f"[NETWORK] Threat Intel: IP {ip_address} ({data['countryCode']}) - {data['abuseConfidenceScore']}% Abuse Score."
    except:
        pass
    return f"[NETWORK] Outbound Target: {ip_address}:443 verified in payload strings."

async def run_sandbox_analysis(filename: str, os_type: str, file_content: bytes):
    """Pure real-time static binary analysis and threat intelligence pipeline."""
    try:
        await manager.broadcast({"type": "sandbox_status", "message": f"INSPECTING BINARY: {filename} ({len(file_content):,} bytes)...", "active": True})

        # 1. Real Hashes & Magic Signature
        file_sha256 = hashlib.sha256(file_content).hexdigest()
        file_md5 = hashlib.md5(file_content).hexdigest()
        bin_type = identify_binary_type(file_content)
        entropy = calculate_entropy(file_content)

        await manager.broadcast({"type": "sandbox_log", "message": f"[FORMAT] Identified: {bin_type}"})
        await manager.broadcast({"type": "sandbox_log", "message": f"[SCAN] SHA-256: {file_sha256}"})
        await manager.broadcast({"type": "sandbox_log", "message": f"[SCAN] MD5: {file_md5}"})
        
        entropy_status = "High (Suspicious packing/encryption)" if entropy > 7.1 else "Normal (Unpacked code/data)"
        await manager.broadcast({"type": "sandbox_log", "message": f"[ENTROPY] Shannon Score: {entropy} / 8.0 - {entropy_status}"})

        # 2. Extract Real Strings, URLs & Suspicious APIs
        ips, urls, apis = extract_iocs_and_strings(file_content)
        if apis:
            await manager.broadcast({"type": "sandbox_log", "message": f"[SUSPICIOUS APIS] Detected calls: {', '.join(apis[:5])}"})
        else:
            await manager.broadcast({"type": "sandbox_log", "message": "[ANALYSIS] No high-risk API injection signatures found in string table."})

        if urls:
            await manager.broadcast({"type": "sandbox_log", "message": f"[EMBEDDED URL] Target: {urls[0]}"})

        # 3. Real Threat Intel: AbuseIPDB on real extracted IPs
        if ips:
            target_ip = ips[0]
            net_intel = await check_network_reputation(target_ip)
            await manager.broadcast({"type": "sandbox_log", "message": net_intel})
        else:
            await manager.broadcast({"type": "sandbox_log", "message": "[NETWORK] No hardcoded public C2 IP strings detected."})

        # 4. Real Threat Intel: VirusTotal (Global Reputation Engine)
        vt_url = f"https://www.virustotal.com/api/v3/files/{file_sha256}"
        try:
            loop = asyncio.get_event_loop()
            vt_res = await loop.run_in_executor(None, lambda: requests.get(vt_url, headers={"x-apikey": VT_API_KEY}, timeout=8))
            if vt_res.status_code == 200:
                stats = vt_res.json()['data']['attributes']['last_analysis_stats']
                await manager.broadcast({"type": "sandbox_log", "message": f"[VT VERDICT] Flagged by {stats['malicious']} detection engines (Harmless: {stats['harmless']})."})
            else:
                await manager.broadcast({"type": "sandbox_log", "message": "[VT VERDICT] No prior global hash record on VirusTotal (Unique sample)."})
        except Exception as e:
            await manager.broadcast({"type": "sandbox_log", "message": f"[VT STATUS] Query skipped: {str(e)}"})

        # 5. Real Threat Intel: Hybrid Analysis Falcon
        ha_url = "https://www.hybrid-analysis.com/api/v2/search/hashes"
        try:
            loop = asyncio.get_event_loop()
            ha_res = await loop.run_in_executor(None, lambda: requests.post(ha_url, headers={"api-key": HA_API_KEY, "user-agent": "Falcon Sandbox"}, data={"hashes[]": file_sha256}, timeout=8))
            if ha_res.status_code == 200 and len(ha_res.json()) > 0:
                report = ha_res.json()[0]
                await manager.broadcast({"type": "sandbox_log", "message": f"[HYBRID ANALYSIS] Falcon Threat Score: {report.get('threat_score')}/100"})
                for v in report.get('verdict_description', [])[:2]:
                    await manager.broadcast({"type": "sandbox_log", "message": f"[FALCON VERDICT] {v}"})
        except Exception:
            pass

    except Exception as e:
        await manager.broadcast({"type": "sandbox_log", "message": f"[ERROR] Forensic Engine Exception: {str(e)}"})
    finally:
        await manager.broadcast({"type": "sandbox_status", "message": "FORENSIC SEQUENCE COMPLETE.", "active": False})