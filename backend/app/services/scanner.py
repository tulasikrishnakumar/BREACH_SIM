import socket
import ssl
import re
import sys
import struct
import ctypes
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import List, Dict, Tuple, Optional, Callable

# Global cancellation events for responsive operator controls
scan_stop_event = threading.Event()
audit_stop_event = threading.Event()

# Top 100 most common and critical TCP ports
TOP_100_PORTS = [
    20, 21, 22, 23, 25, 53, 67, 68, 69, 80, 88, 110, 111, 123, 135, 137, 138, 139,
    143, 161, 162, 179, 389, 443, 445, 465, 500, 514, 515, 520, 587, 631, 636,
    873, 902, 993, 995, 1025, 1080, 1194, 1433, 1434, 1521, 1723, 1883, 2049,
    2082, 2083, 2086, 2087, 2181, 2222, 2375, 2376, 3000, 3128, 3306, 3389, 3690,
    4369, 5000, 5432, 5672, 5900, 5901, 5985, 5986, 6379, 6667, 7001, 8000, 8008,
    8080, 8081, 8443, 8888, 9000, 9090, 9092, 9200, 9300, 9443, 9999, 10000, 11211,
    27017, 27018, 50000, 50070
]

COMMON_SWEEP_PORTS = [
    80, 443, 8080, 8000, 445, 135, 139, 22, 53, 554, 8008, 8009, 62078, 9100, 3000, 5000, 8443, 8888
]

# Windows native networking API bindings (64-bit / 32-bit safe)
if sys.platform == "win32":
    try:
        ws2 = ctypes.windll.ws2_32
        iphlpapi = ctypes.windll.iphlpapi

        ws2.inet_addr.restype = ctypes.c_ulong
        ws2.inet_addr.argtypes = [ctypes.c_char_p]

        iphlpapi.SendARP.argtypes = [ctypes.c_ulong, ctypes.c_ulong, ctypes.c_void_p, ctypes.c_void_p]
        iphlpapi.SendARP.restype = ctypes.c_ulong

        IcmpCreateFile = iphlpapi.IcmpCreateFile
        IcmpCreateFile.restype = ctypes.c_void_p

        IcmpCloseHandle = iphlpapi.IcmpCloseHandle
        IcmpCloseHandle.argtypes = [ctypes.c_void_p]
        IcmpCloseHandle.restype = ctypes.c_bool

        IcmpSendEcho = iphlpapi.IcmpSendEcho
        IcmpSendEcho.argtypes = [
            ctypes.c_void_p, ctypes.c_ulong, ctypes.c_char_p, ctypes.c_ushort,
            ctypes.c_void_p, ctypes.c_void_p, ctypes.c_ulong, ctypes.c_ulong
        ]
        IcmpSendEcho.restype = ctypes.c_ulong
    except Exception:
        pass

# Known MAC OUI Vendor Prefix Table (Expanded for real-world devices)
OUI_VENDORS = {
    # Virtualization & Cloud
    "00:50:56": "VMware",
    "00:0C:29": "VMware",
    "00:05:69": "VMware",
    "00:15:5D": "Microsoft Hyper-V",
    "08:00:27": "Oracle VirtualBox",
    "52:54:00": "QEMU/KVM",
    
    # Single Board & IoT
    "B8:27:EB": "Raspberry Pi Foundation",
    "DC:A6:32": "Raspberry Pi Foundation",
    "E4:5F:01": "Raspberry Pi Foundation",
    "28:CD:C1": "Raspberry Pi Foundation",
    "D8:3A:DD": "Raspberry Pi Foundation",
    "24:0A:C4": "Espressif IoT (ESP32)",
    "30:AE:A4": "Espressif IoT (ESP32)",
    "AC:D0:74": "Espressif IoT (ESP8266)",
    "3C:71:BF": "Espressif IoT",
    "84:CC:A8": "Espressif IoT",
    "A4:CF:12": "Espressif IoT",
    "48:55:19": "Espressif IoT",
    "68:B6:B3": "Espressif IoT",
    
    # Apple Devices (Mac, iPhone, iPad, Watch, AppleTV)
    "00:1A:11": "Google",
    "F4:F5:D8": "Google (Pixel/Nest)",
    "54:60:09": "Google",
    "3C:5A:B4": "Google",
    "D8:3C:69": "Apple",
    "F0:18:98": "Apple",
    "AC:DE:48": "Apple",
    "BC:D0:74": "Apple",
    "A4:83:E7": "Apple",
    "3C:06:30": "Apple",
    "00:1C:B3": "Apple",
    "F4:34:F0": "Apple",
    "48:2C:A0": "Apple",
    "AC:BC:32": "Apple",
    "70:11:24": "Apple",
    "DC:A9:04": "Apple",
    "18:65:90": "Apple",
    "60:F8:1D": "Apple",
    "A8:66:7F": "Apple",
    "38:CA:DA": "Apple",
    "88:66:5A": "Apple",
    "90:9C:4A": "Apple",
    "B0:34:95": "Apple",
    "C8:69:CD": "Apple",
    
    # Samsung Electronics
    "00:1A:2B": "Samsung Electronics",
    "50:01:D9": "Samsung Electronics",
    "E4:70:B8": "Samsung Electronics",
    "BC:44:86": "Samsung Electronics",
    "34:BE:00": "Samsung Electronics",
    "84:25:DB": "Samsung Electronics",
    "94:65:2D": "Samsung Electronics",
    "D0:22:BE": "Samsung Electronics",
    "C4:42:02": "Samsung Electronics",
    "A8:7C:01": "Samsung Electronics",
    
    # Chipsets & NICs
    "00:1B:44": "SanDisk / Western Digital",
    "00:E0:4C": "Realtek Semiconductor",
    "54:B8:0A": "Realtek Semiconductor",
    "00:1A:79": "Intel Corporation",
    "A4:BB:6D": "Intel Corporation",
    "34:E6:D7": "Intel Corporation",
    "00:15:00": "Intel Corporation",
    "00:24:D7": "Intel Corporation",
    "80:86:F2": "Intel Corporation",
    "A0:36:9F": "Intel Corporation",
    "2C:60:0C": "Qualcomm Atheros",
    "00:03:7F": "Qualcomm Atheros",
    "00:10:18": "Broadcom Corporation",
    "00:0A:F7": "Broadcom Corporation",
    "B4:B6:76": "Intel Corporation",
    
    # PC Manufacturers
    "00:14:22": "Dell Inc.",
    "B8:AC:6F": "Dell Inc.",
    "00:26:B9": "Dell Inc.",
    "74:86:7A": "Dell Inc.",
    "F8:DB:88": "Dell Inc.",
    "00:1E:0B": "HP Inc.",
    "3C:D9:2B": "HP Inc.",
    "10:60:4B": "Hewlett Packard Enterprise",
    "00:18:FE": "HP Inc.",
    "A0:D3:C1": "HP Inc.",
    "00:23:54": "Lenovo",
    "60:99:D1": "Lenovo",
    "70:72:0D": "Lenovo",
    "8C:16:45": "Lenovo",
    "00:1A:92": "ASUSTek Computer",
    "04:D9:F5": "ASUSTek Computer",
    "40:16:7E": "ASUSTek Computer",
    "1C:87:2C": "ASUSTek Computer",
    "00:27:0E": "Acer Inc.",
    "54:E1:AD": "Acer Inc.",
    
    # Networking & Routers
    "00:24:81": "TP-Link Technologies",
    "50:C7:BF": "TP-Link Technologies",
    "AC:84:C6": "TP-Link Technologies",
    "C0:06:C3": "TP-Link Technologies",
    "70:4F:57": "TP-Link Technologies",
    "E8:48:B8": "TP-Link Technologies",
    "98:48:27": "TP-Link Technologies",
    "60:32:B1": "TP-Link Technologies",
    "00:14:BF": "Cisco Systems",
    "00:26:0B": "Cisco Systems",
    "00:1E:13": "Cisco Systems",
    "00:08:2F": "Cisco Systems",
    "00:09:B7": "Cisco Systems",
    "00:1F:33": "Netgear",
    "20:E5:2A": "Netgear",
    "C0:FF:D4": "Netgear",
    "00:1B:11": "D-Link",
    "1C:7E:E5": "D-Link",
    "00:18:E7": "Cameo / D-Link",
    "00:15:6D": "Ubiquiti Networks",
    "24:A4:3C": "Ubiquiti Networks",
    "78:8A:20": "Ubiquiti Networks",
    "04:18:D6": "Ubiquiti Networks",
    "F0:9F:C2": "Ubiquiti Networks",
    "B4:FB:E4": "Ubiquiti Networks",
    "00:0C:42": "MikroTik",
    "64:D1:54": "MikroTik",
    "48:8F:5A": "MikroTik",
    "CC:2D:E0": "MikroTik",
    
    # Consumer & Smart Tech
    "00:19:C5": "Sony Corporation",
    "FC:0F:E6": "Sony Interactive (PlayStation)",
    "00:1E:4C": "Huawei Technologies",
    "20:F4:78": "Huawei Technologies",
    "F8:98:B9": "Huawei Technologies",
    "7C:03:D8": "Xiaomi Communications",
    "50:64:2B": "Xiaomi Communications",
    "64:09:80": "Xiaomi Communications",
    "28:6C:07": "Xiaomi Communications",
    "68:37:E9": "Amazon Technologies (Echo/Kindle)",
    "74:C2:46": "Amazon Technologies",
    "FC:65:DE": "Amazon Technologies",
    "38:F7:3D": "Amazon Technologies",
    "44:65:0D": "Amazon Technologies",
    "50:DC:E7": "Amazon Technologies",
    "B8:78:26": "OnePlus Technology",
    "2C:33:61": "OnePlus Technology"
}

def get_mac_address(ip: str) -> str:
    """Resolves the MAC address for a target IPv4 address on Windows or Linux."""
    # 1. On Windows, use SendARP from iphlpapi.dll for instant, accurate hardware MAC resolution
    if sys.platform == "win32":
        try:
            inet_addr = ctypes.windll.ws2_32.inet_addr(ip.encode("ascii"))
            mac_addr = (ctypes.c_ubyte * 6)()
            mac_len = ctypes.c_ulong(6)
            res = ctypes.windll.iphlpapi.SendARP(inet_addr, 0, ctypes.byref(mac_addr), ctypes.byref(mac_len))
            if res == 0:
                mac_str = ":".join(f"{b:02X}" for b in mac_addr)
                if mac_str not in ("00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF"):
                    return mac_str
        except Exception:
            pass

    # 2. Try Scapy ARP cache / request if available
    try:
        # pyrefly: ignore [missing-import]
        import scapy.all as scapy
        mac = scapy.getmacbyip(ip)
        if mac and mac.lower() != "ff:ff:ff:ff:ff:ff":
            return mac.upper()
    except Exception:
        pass

    # 3. Fallback: Parse ARP system table
    try:
        import subprocess
        output = subprocess.check_output(f"arp -a {ip}", shell=True, timeout=1).decode("utf-8", errors="ignore")
        match = re.search(r"([0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2})", output)
        if match:
            return match.group(1).replace("-", ":").upper()
    except Exception:
        pass

    return "Unknown MAC"

def get_device_vendor(mac: str) -> str:
    """Maps the MAC address OUI prefix (first 3 bytes) to a hardware vendor."""
    if not mac or mac == "Unknown MAC":
        return "Unknown Vendor"
    
    clean_mac = mac.replace("-", ":").upper()
    prefix = ":".join(clean_mac.split(":")[:3]) if len(clean_mac.split(":")) >= 3 else ""
    if prefix in OUI_VENDORS:
        return OUI_VENDORS[prefix]
    
    for pfx, vendor in OUI_VENDORS.items():
        if clean_mac.startswith(pfx):
            return vendor
            
    return "Generic Hardware"

def get_netbios_name(ip: str, timeout: float = 0.3) -> Optional[str]:
    """Queries NetBIOS Name Service (UDP 137) to get exact computer / host name on LAN."""
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.settimeout(timeout)
        # RFC 1002 NetBIOS Node Status Request
        query = b'\x80\x00\x00\x00\x00\x01\x00\x00\x00\x00\x00\x00 CKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\x00\x00!\x00\x01'
        sock.sendto(query, (ip, 137))
        data, _ = sock.recvfrom(1024)
        sock.close()
        if len(data) > 57:
            num_names = data[56]
            for i in range(min(num_names, 10)):
                offset = 57 + i * 18
                if offset + 15 <= len(data):
                    name_bytes = data[offset:offset+15]
                    name = name_bytes.decode('ascii', errors='ignore').strip()
                    if name and name.isprintable() and not name.startswith("IS~"):
                        return name
    except Exception:
        pass
    return None

def get_hostname(ip: str) -> str:
    """
    Attempts multiple discovery techniques to find the accurate device name:
    1. NetBIOS Name Query (UDP 137) for Windows / Samba LAN nodes
    2. Reverse DNS lookup (socket.gethostbyaddr)
    3. Loopback / local host fallback
    """
    # 1. Try NetBIOS Name Query for LAN hosts
    nb_name = get_netbios_name(ip, timeout=0.25)
    if nb_name:
        return nb_name

    # 2. Reverse DNS resolution
    try:
        socket.setdefaulttimeout(0.4)
        name, _, _ = socket.gethostbyaddr(ip)
        if name:
            clean_name = name.split(".")[0] if "." in name else name
            if clean_name and not clean_name.replace("-", "").isdigit():
                return clean_name
    except Exception:
        pass
    
    if ip in ("127.0.0.1", "localhost"):
        try:
            return socket.gethostname()
        except Exception:
            return "localhost"
            
    return f"host-{ip.split('.')[-1]}"

def detect_device_type(ip: str, hostname: str, vendor: str, open_ports: List[int] = None) -> str:
    """Classifies the device into an accurate category based on network indicators."""
    host_lower = (hostname or "").lower()
    vendor_lower = (vendor or "").lower()
    last_octet = ip.split(".")[-1] if "." in ip else ""
    ports = open_ports or []

    # Loopback or local workstation
    if ip.startswith("127.") or host_lower in ("localhost", "local"):
        return "Workstation / PC"

    # 1. Virtual Machine / Hypervisor
    if any(vm in vendor_lower for vm in ["vmware", "virtualbox", "qemu", "hyper-v"]):
        return "Virtual Machine"

    # 2. Apple Workstation / Device
    if "apple" in vendor_lower:
        if any(w in host_lower for w in ["macbook", "imac", "mac", "mini", "studio"]):
            return "Apple Workstation"
        return "Apple Device"

    # 3. Mobile / Tablet
    if any(m in host_lower for m in ["iphone", "android", "ipad", "galaxy", "pixel", "oneplus", "xiaomi", "redmi"]) or any(m in vendor_lower for m in ["samsung", "xiaomi", "oneplus"]):
        return "Mobile Device"

    # 4. Known Workstation names
    if any(w in host_lower for w in ["desktop-", "laptop-", "pc-", "win-", "dell-", "lenovo-", "hp-", "workstation"]):
        return "Workstation / PC"

    # 5. Gateway / Router Check
    if (last_octet in ("1", "254") and not any(w in host_lower for w in ["desktop", "laptop", "server", "pc"])) or any(r in vendor_lower for r in ["cisco", "tp-link", "netgear", "d-link", "ubiquiti", "asus", "mikrotik", "linksys", "huawei"]):
        return "Router / Gateway"

    # 6. IoT / Smart Appliance
    if any(iot in host_lower for iot in ["esp", "rpi", "tasmota", "camera", "cam", "tv", "sonos", "alexa", "echo", "smart", "nest"]) or any(iot in vendor_lower for iot in ["raspberry", "espressif", "amazon", "sony interactive"]):
        return "IoT Node"

    # 7. Dedicated Server / Linux Server / Database
    if any(s in host_lower for s in ["server", "srv", "db", "nas", "proxmox", "unraid", "ubuntu", "debian", "kali", "centos"]) or any(p in ports for p in [22, 3306, 5432, 27017, 9200, 6379]):
        return "Linux / Database Server"

    # 8. Windows Workstation / PC by ports or generic PC
    if any(w in host_lower for w in ["desktop", "laptop", "pc", "win", "dell", "lenovo", "hp", "acer"]) or 445 in ports or 139 in ports or 3389 in ports:
        return "Workstation / PC"

    return "Workstation / PC"

def is_alive_host(ip: str) -> Optional[str]:
    """
    Multi-vector host liveness probe:
    1. Windows native SendARP (instant Layer-2 MAC resolution) with retry
    2. Windows native ICMP Echo (non-privileged ping via IcmpSendEcho)
    3. UDP probe stimulation (NetBIOS, mDNS, SSDP, WS-Discovery)
    4. Fast TCP connect probe on common LAN service ports
    5. Post-stimulation SendARP recheck
    """
    # 1. Immediate SendARP check
    if sys.platform == "win32":
        try:
            inet_addr = ctypes.windll.ws2_32.inet_addr(ip.encode("ascii"))
            mac_addr = (ctypes.c_ubyte * 6)()
            mac_len = ctypes.c_ulong(6)
            res = ctypes.windll.iphlpapi.SendARP(inet_addr, 0, ctypes.byref(mac_addr), ctypes.byref(mac_len))
            if res == 0:
                mac_str = ":".join(f"{b:02X}" for b in mac_addr)
                if mac_str not in ("00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF"):
                    return ip
        except Exception:
            pass

    # 2. Windows Native ICMP Echo (Ping)
    if sys.platform == "win32":
        try:
            handle = ctypes.windll.iphlpapi.IcmpCreateFile()
            if handle:
                inet_addr = ctypes.windll.ws2_32.inet_addr(ip.encode("ascii"))
                send_data = b"breachsimu_probe"
                reply_size = 32 + 8 + 128
                reply_buf = ctypes.create_string_buffer(reply_size)
                res = ctypes.windll.iphlpapi.IcmpSendEcho(
                    handle, inet_addr, send_data, len(send_data),
                    None, reply_buf, reply_size, 120
                )
                ctypes.windll.iphlpapi.IcmpCloseHandle(handle)
                if res > 0:
                    return ip
        except Exception:
            pass

    # 3. Non-blocking UDP wakeup stimulation for sleeping mobile/IoT devices
    try:
        u_sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        u_sock.settimeout(0.04)
        # NetBIOS status request (UDP 137)
        u_sock.sendto(b'\x80\x00\x00\x00\x00\x01\x00\x00\x00\x00\x00\x00 CKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\x00\x00!\x00\x01', (ip, 137))
        # mDNS probe (UDP 5353)
        u_sock.sendto(b'\x00\x00\x00\x00\x00\x01\x00\x00\x00\x00\x00\x00\x07_device\x04_tcp\x05local\x00\x00\x0c\x00\x01', (ip, 5353))
        # SSDP discover (UDP 1900)
        u_sock.sendto(b'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: ssdp:all\r\n\r\n', (ip, 1900))
        u_sock.close()
    except Exception:
        pass

    # 4. Fast TCP connect check on common smart device / workstation LAN ports
    for port in [80, 443, 8080, 53, 554, 8000, 5000, 3000, 22, 135, 139, 445, 8008, 8009, 62078, 9100, 8443, 7000]:
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            sock.settimeout(0.05)
            if sock.connect_ex((ip, port)) == 0:
                sock.close()
                return ip
            sock.close()
        except Exception:
            pass

    # 5. Post-stimulation SendARP re-check (devices often respond to ARP after being stimulated)
    if sys.platform == "win32":
        try:
            inet_addr = ctypes.windll.ws2_32.inet_addr(ip.encode("ascii"))
            mac_addr = (ctypes.c_ubyte * 6)()
            mac_len = ctypes.c_ulong(6)
            res = ctypes.windll.iphlpapi.SendARP(inet_addr, 0, ctypes.byref(mac_addr), ctypes.byref(mac_len))
            if res == 0:
                mac_str = ":".join(f"{b:02X}" for b in mac_addr)
                if mac_str not in ("00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF"):
                    return ip
        except Exception:
            pass

    return None

def trigger_lan_wakeup(target_base: str):
    """Broadcasts discovery triggers across LAN to wake up sleeping devices."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        s.settimeout(0.05)
        # SSDP multicast
        ssdp_msg = b'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: ssdp:all\r\n\r\n'
        s.sendto(ssdp_msg, ('239.255.255.250', 1900))
        # mDNS multicast
        s.sendto(b'\x00\x00\x00\x00\x00\x01\x00\x00\x00\x00\x00\x00\x09_services\x07_dns-sd\x04_udp\x05local\x00\x00\x0c\x00\x01', ('224.0.0.251', 5353))
        # Subnet broadcast NetBIOS & mDNS
        s.sendto(b'ping', (f'{target_base}.255', 137))
        s.sendto(b'ping', (f'{target_base}.255', 5353))
        s.close()
    except Exception:
        pass

def scan_network(
    ip_range: str, 
    progress_callback: Optional[Callable[[int, str, int, int, int], None]] = None,
    on_host_found: Optional[Callable[[Dict], None]] = None
) -> List[Dict]:
    """
    High-speed subnet scanner discovering live hosts with rich device telemetry:
    - IP Address
    - Hardware MAC Address
    - Hardware Vendor (OUI)
    - Hostname / NetBIOS Device Name
    - Device Type Classification
    """
    base = ip_range.split("/")[0]
    base = ".".join(base.split(".")[:3])
    ips = [f"{base}.{i}" for i in range(1, 255)]
    total_ips = len(ips)

    # 1. Send pre-scan wake-up multicast triggers
    trigger_lan_wakeup(base)

    scan_stop_event.clear()
    live_hosts = []
    discovered_ips = set()
    processed_count = 0

    # 2. Parallel multi-vector host discovery across all 254 IPs
    with ThreadPoolExecutor(max_workers=180) as executor:
        future_to_ip = {executor.submit(is_alive_host, ip): ip for ip in ips}

        for future in as_completed(future_to_ip):
            if scan_stop_event.is_set():
                break
            ip = future_to_ip[future]
            processed_count += 1
            
            try:
                alive_ip = future.result()
                if alive_ip and alive_ip not in discovered_ips:
                    discovered_ips.add(alive_ip)
                    mac = get_mac_address(alive_ip)
                    vendor = get_device_vendor(mac)
                    hostname = get_hostname(alive_ip)
                    dev_type = detect_device_type(alive_ip, hostname, vendor)

                    host_record = {
                        "ip": alive_ip,
                        "mac": mac,
                        "vendor": vendor,
                        "hostname": hostname,
                        "device_type": dev_type,
                        "status": "ONLINE"
                    }
                    live_hosts.append(host_record)
                    if on_host_found:
                        try:
                            on_host_found(host_record)
                        except Exception:
                            pass
            except Exception:
                pass

            if progress_callback and (processed_count % 6 == 0 or processed_count == total_ips):
                pct = int((processed_count / total_ips) * 100)
                try:
                    progress_callback(pct, ip, len(live_hosts), processed_count, total_ips)
                except Exception:
                    pass

    # 3. Post-scan system ARP / Neighbor cache ingestion (captures any host that communicated during the sweep)
    try:
        import subprocess
        arp_output = subprocess.check_output("arp -a", shell=True, timeout=2).decode("utf-8", errors="ignore")
        for line in arp_output.splitlines():
            match = re.search(rf'({re.escape(base)}\.\d+)\s+([0-9a-fA-F\-]{{17}})', line)
            if match:
                ip_found = match.group(1)
                mac_found = match.group(2).replace("-", ":").upper()
                if ip_found not in discovered_ips and mac_found not in ("FF:FF:FF:FF:FF:FF", "00:00:00:00:00:00"):
                    discovered_ips.add(ip_found)
                    vendor = get_device_vendor(mac_found)
                    hostname = get_hostname(ip_found)
                    dev_type = detect_device_type(ip_found, hostname, vendor)

                    host_record = {
                        "ip": ip_found,
                        "mac": mac_found,
                        "vendor": vendor,
                        "hostname": hostname,
                        "device_type": dev_type,
                        "status": "ONLINE"
                    }
                    live_hosts.append(host_record)
                    if on_host_found:
                        try:
                            on_host_found(host_record)
                        except Exception:
                            pass
    except Exception:
        pass

    live_hosts.sort(key=lambda h: [int(x) if x.isdigit() else 0 for x in h["ip"].split(".")])
    return live_hosts

def grab_banner(ip: str, port: int, timeout: float = 0.8) -> Tuple[str, str, str]:
    """
    Advanced Banner Grabbing & Service Detection:
    Performs specialized protocol handshakes to extract exact service names, version strings,
    and server banners (including SSL certificate telemetry and web titles).
    Returns: (service_name, version_str, banner_snippet)
    """
    # 1. HTTP / Web Probing (Common HTTP and Web API ports)
    if port in (80, 8080, 8000, 8081, 3000, 5000, 5173, 5174, 8888, 9000, 9200, 8008, 8088, 8089):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout)
            s.connect((ip, port))
            req = f"GET / HTTP/1.1\r\nHost: {ip}:{port}\r\nUser-Agent: Mozilla/5.0 (SecurityAudit/2.0)\r\nConnection: close\r\n\r\n"
            s.sendall(req.encode("ascii"))
            resp = s.recv(2048).decode("utf-8", errors="ignore")
            s.close()

            server_header = ""
            powered_by = ""
            for line in resp.splitlines():
                if line.lower().startswith("server:"):
                    server_header = line.split(":", 1)[1].strip()
                elif line.lower().startswith("x-powered-by:"):
                    powered_by = line.split(":", 1)[1].strip()
            
            title_match = re.search(r"<title>(.*?)</title>", resp, re.IGNORECASE)
            title_header = title_match.group(1).strip() if title_match else ""

            banner = f"Server: {server_header}" if server_header else (f"Title: {title_header}" if title_header else "HTTP Web Service Active")
            if powered_by:
                banner += f" ({powered_by})"

            service = f"HTTP Web Server ({title_header[:25]})" if title_header else "HTTP Web Server"
            version = server_header or (powered_by or "HTTP/1.1")
            return service, version, banner
        except Exception:
            return "HTTP Web Server", "HTTP/1.1", "Active HTTP Web Service"

    # 2. HTTPS / TLS Probing (Common HTTPS & secure management ports)
    if port in (443, 8443, 9443, 2083, 2087, 10443):
        try:
            raw_s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            raw_s.settimeout(timeout)
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            s = ctx.wrap_socket(raw_s, server_hostname=ip)
            s.connect((ip, port))
            
            # Inspect peer certificate
            cert = s.getpeercert(binary_form=False) or {}
            tls_version = s.version() or "TLS"
            
            subject_cn = ""
            if "subject" in cert:
                for tuple_item in cert["subject"]:
                    for key, val in tuple_item:
                        if key == "commonName":
                            subject_cn = val

            req = f"GET / HTTP/1.1\r\nHost: {ip}:{port}\r\nUser-Agent: Mozilla/5.0\r\nConnection: close\r\n\r\n"
            s.sendall(req.encode("ascii"))
            resp = s.recv(2048).decode("utf-8", errors="ignore")
            s.close()

            server_header = ""
            for line in resp.splitlines():
                if line.lower().startswith("server:"):
                    server_header = line.split(":", 1)[1].strip()
                    break

            info = f"CN: {subject_cn}" if subject_cn else (f"Server: {server_header}" if server_header else "Encrypted HTTPS")
            return "HTTPS (TLS)", f"{tls_version} {server_header}".strip(), f"TLS Web: {info}"
        except Exception:
            return "HTTPS (TLS)", "SSL/TLS", "Encrypted HTTPS Service"

    # 3. SSH Service Probing (Port 22, 2222)
    if port in (22, 2222):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout)
            s.connect((ip, port))
            banner = s.recv(512).decode("utf-8", errors="ignore").strip()
            s.close()
            if banner.startswith("SSH-"):
                version = banner.split()[0]
                return "SSH Remote Shell", version, banner
        except Exception:
            return "SSH Remote Shell", "OpenSSH", "SSH-2.0 Protocol Ready"

    # 4. FTP Probing (Port 21, 2121)
    if port in (21, 2121):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout)
            s.connect((ip, port))
            banner = s.recv(512).decode("utf-8", errors="ignore").strip()
            s.close()
            if banner:
                return "FTP File Transfer", "FTP Server", banner
        except Exception:
            return "FTP File Transfer", "FTP", "FTP Control Ready"

    # 5. SMTP Probing (Ports 25, 465, 587)
    if port in (25, 465, 587):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout)
            s.connect((ip, port))
            banner = s.recv(512).decode("utf-8", errors="ignore").strip()
            s.close()
            if banner:
                return "SMTP Mail Agent", "ESMTP", banner
        except Exception:
            return "SMTP Mail Agent", "SMTP", "SMTP Mail Exchanger"

    # 6. MySQL Database Probing (Port 3306)
    if port == 3306:
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout)
            s.connect((ip, port))
            data = s.recv(256)
            s.close()
            if len(data) > 5:
                version_bytes = data[5:].split(b"\x00")[0]
                version_str = version_bytes.decode("latin-1", errors="ignore")
                return "MySQL / MariaDB", f"MySQL v{version_str}", f"Protocol Version 10, Server: {version_str}"
        except Exception:
            return "MySQL Database", "MySQL", "MySQL Daemon Active"

    # 7. Redis Cache Probing (Port 6379)
    if port == 6379:
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout)
            s.connect((ip, port))
            s.sendall(b"INFO\r\n")
            resp = s.recv(1024).decode("utf-8", errors="ignore")
            s.close()
            if "redis_version" in resp:
                v_match = re.search(r"redis_version:([^\r\n]+)", resp)
                ver = v_match.group(1) if v_match else "Unknown"
                return "Redis In-Memory DB", f"Redis v{ver}", f"Redis Server v{ver}"
        except Exception:
            return "Redis Cache", "Redis", "Redis Daemon Ready"

    # 8. PostgreSQL Probing (Port 5432)
    if port == 5432:
        return "PostgreSQL Database", "PostgreSQL", "PostgreSQL Daemon Active"

    # 9. Microsoft Services (RDP 3389, SMB 445, NetBIOS 139, RPC 135)
    if port == 3389:
        return "RDP Remote Desktop", "MS-RDP", "Microsoft Remote Desktop Protocol"
    if port == 445:
        return "Microsoft SMB / Samba", "SMBv2/v3", "Direct Host File Sharing (SMB)"
    if port == 139:
        return "NetBIOS Session Service", "NetBIOS", "Windows File & Print Sharing"
    if port == 135:
        return "Microsoft RPC Endpoint", "MSRPC", "DCE/RPC Endpoint Mapper"

    # 10. Generic socket banner grabbing
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(timeout)
        s.connect((ip, port))
        s.sendall(b"\r\n\r\n")
        banner = s.recv(512).decode("utf-8", errors="ignore").strip()
        s.close()
        if banner:
            clean_banner = "".join(c for c in banner if c.isprintable() or c in (" ", "\t"))[:80]
            return f"TCP Service ({port})", "Custom Service", clean_banner
    except Exception:
        pass

    # Well-known default port mappings
    PORT_MAP = {
        23: ("Telnet Remote Login", "Telnet"),
        53: ("DNS Domain Name System", "DNS"),
        88: ("Kerberos Security Auth", "Kerberos"),
        110: ("POP3 Mailbox", "POP3"),
        143: ("IMAP Mailbox", "IMAP4"),
        389: ("LDAP Directory", "LDAP"),
        554: ("RTSP Streaming Protocol", "RTSP"),
        636: ("LDAPS Secure Directory", "LDAPS"),
        1433: ("Microsoft SQL Server", "MSSQL"),
        1521: ("Oracle Database", "Oracle TNS"),
        2049: ("NFS Network File System", "NFS"),
        2375: ("Docker Engine REST API", "Docker"),
        2376: ("Docker TLS Daemon", "Docker TLS"),
        5900: ("VNC Remote Desktop", "RFB 003.008"),
        5985: ("WinRM HTTP Remote Mgmt", "WinRM"),
        5986: ("WinRM HTTPS Secure Mgmt", "WinRM HTTPS"),
        9092: ("Apache Kafka Message Bus", "Kafka"),
        27017: ("MongoDB NoSQL Database", "MongoDB")
    }

    if port in PORT_MAP:
        svc, ver = PORT_MAP[port]
        return svc, ver, f"{svc} active on port {port}"

    return f"Port {port}", "Active Protocol", f"TCP service responding on port {port}"

def scan_single_port(ip: str, port: int, timeout: float = 0.18) -> Optional[int]:
    """Fast connect check for an individual port with optimized socket settings."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        s.settimeout(timeout)
        res = s.connect_ex((ip, port))
        s.close()
        if res == 0:
            return port
    except Exception:
        pass
    return None

def scan_ports_advanced(
    ip: str,
    port_mode: str = "top100",
    custom_ports: Optional[List[int]] = None,
    use_npcap: bool = True,
    progress_callback: Optional[Callable[[int, int, int, int, int], None]] = None,
    on_port_found: Optional[Callable[[int], None]] = None
) -> Tuple[List[Dict], List[int]]:
    """
    Performs comprehensive, multi-threaded port auditing with:
    - Selectable Port Ranges ('top100', 'top1000', 'all65535', or custom list)
    - Live WebSocket progress updates (percentage, scanned count, total, open count, current port)
    - Deep service identification & version banner grabbing
    - Bruteforce attack candidate identification
    """
    if custom_ports and len(custom_ports) > 0:
        target_ports = sorted(list(set(custom_ports)))
    elif port_mode == "all65535":
        target_ports = list(range(1, 65536))
    elif port_mode == "top1000":
        top_set = set(TOP_100_PORTS)
        extra_ports = [p for p in range(1, 1025) if p not in top_set]
        target_ports = sorted(list(top_set.union(set(extra_ports))))
    else:
        # Default: Top 100 high-priority ports
        target_ports = sorted(TOP_100_PORTS)

    audit_stop_event.clear()
    total_ports = len(target_ports)
    open_ports = []
    scanned_count = 0

    # High-throughput thread pooling with robust socket timeouts
    if total_ports > 10000:
        max_workers = 600
        timeout = 0.20
        step = 500
    elif total_ports > 500:
        max_workers = 250
        timeout = 0.30
        step = 40
    else:
        max_workers = 100
        timeout = 0.45
        step = 10

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        future_to_port = {executor.submit(scan_single_port, ip, p, timeout): p for p in target_ports}

        for future in as_completed(future_to_port):
            if audit_stop_event.is_set():
                break
            p = future_to_port[future]
            scanned_count += 1

            try:
                res = future.result()
                if res is not None:
                    open_ports.append(res)
                    if on_port_found:
                        try:
                            on_port_found(res)
                        except Exception:
                            pass
            except Exception:
                pass

            if progress_callback and (scanned_count % step == 0 or scanned_count == total_ports):
                pct = int((scanned_count / total_ports) * 100)
                try:
                    progress_callback(pct, scanned_count, total_ports, len(open_ports), p)
                except Exception:
                    pass

    open_ports.sort()

    # Deep Service Analysis on all discovered open ports
    services = []
    bruteforce_candidates = []

    for port in open_ports:
        svc_name, version, banner = grab_banner(ip, port)
        
        is_bf = port in [21, 22, 23, 80, 110, 143, 443, 445, 1433, 1521, 2222, 3000, 3306, 3389, 5000, 5432, 5900, 6379, 8000, 8080, 8443]
        if is_bf:
            bruteforce_candidates.append(str(port))

        risk_level = "HIGH" if port in [21, 23, 445, 3389, 3306, 5432, 22] else ("MEDIUM" if port in [80, 8080, 8000, 3000, 5000] else "LOW")

        services.append({
            "port": str(port),
            "name": svc_name,
            "version": version,
            "banner": banner,
            "risk": risk_level,
            "is_bruteforce_candidate": is_bf
        })

    return services, bruteforce_candidates

# Legacy wrapper for backward compatibility
def scan_ports(ip: str, use_npcap: bool = True):
    """Legacy compatibility function for simple port scan."""
    services, _ = scan_ports_advanced(ip, port_mode="top100", use_npcap=use_npcap)
    open_ports = [int(s["port"]) for s in services]
    return open_ports, []