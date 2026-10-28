# RoBlockSec / BreachSimu 🛡️
> **Next-Generation Breach and Attack Simulation (BAS) & Red Team Operations Platform**

---

## 📋 Table of Contents

- [1. Executive Summary](#1-executive-summary)
- [2. System Architecture & Data Flow](#2-system-architecture--data-flow)
- [3. Repository & Directory Structure](#3-repository--directory-structure)
- [4. Prerequisites & Environment Setup](#4-prerequisites--environment-setup)
- [5. Running the Application](#5-running-the-application)
- [6. Core Attack & Audit Modules](#6-core-attack--audit-modules)
  - [6.1 Subnet Recon, Port Audit & Credential Burst (`/bruteforce`)](#61-subnet-recon-port-audit--credential-burst-bruteforce)
  - [6.2 Network Stressor & Resilience Engine (`/ddos`)](#62-network-stressor--resilience-engine-ddos)
  - [6.3 Phishing & Social Engineering Engine (`/phishing`)](#63-phishing--social-engineering-engine-phishing)
  - [6.4 Malware Sandbox Forensic Engine (`/sandbox`)](#64-malware-sandbox-forensic-engine-sandbox)
  - [6.5 Hardware Diagnostics Lab (`/hardware`)](#65-hardware-diagnostics-lab-hardware)
  - [6.6 Operations Command Center (`/dashboard`)](#66-operations-command-center-dashboard)
- [7. Executive Reporting & Audit Export System](#7-executive-reporting--audit-export-system)
- [8. REST API Reference](#8-rest-api-reference)
- [9. WebSocket Telemetry Protocol](#9-websocket-telemetry-protocol)
- [10. Operator Step-by-Step Field Guide (Metasploitable Lab)](#10-operator-step-by-step-field-guide-metasploitable-lab)
- [11. Troubleshooting & FAQ](#11-troubleshooting--faq)
- [12. Legal & Ethical Compliance Disclaimer](#12-legal--ethical-compliance-disclaimer)

---

## 1. Executive Summary

**RoBlockSec (BreachSimu)** is an enterprise-grade **Breach and Attack Simulation (BAS)** platform built for defensive security engineers, penetration testers, red team operators, and enterprise auditors. 

The platform allows cybersecurity operators to systematically validate security controls, measure infrastructure resilience, audit network perimeters, and exfiltrate credentials across realistic, multi-stage attack scenarios — all governed from an operations command center.

### Core Capabilities
- **Live Subnet Reconnaissance & Hardware Telemetry**: Native Windows kernel ARP (`SendARP`) and ICMP echo sweeping with real-time MAC address resolution and hardware OUI vendor classification.
- **Deep Service Port Auditing**: High-throughput multi-threaded TCP socket auditing with deep protocol banner grabbing (HTTP title parsing, SSL/TLS certificate inspection, and SSH/FTP version negotiation).
- **Targeted Credential Bursting**: Live protocol-aware authentication testing against SSH (via Paramiko), FTP (`ftplib`), and HTTP Basic/Digest services with real password dictionary exfiltration.
- **Volumetric Network Stress Testing**: Layer-3/4 packet flood dispatch (SYN Flood, UDP Flood, HTTP Flood) with socket-confirmed packet counters and **live target resilience probing** to verify whether a server can handle stress loads or suffers denial of service.
- **Social Engineering & Phishing Simulation**: End-to-end phishing lifecycle simulation with tracking pixels, click redirectors, cloned login harvesting portals, and automated anti-bot gateway filtering.
- **Malware Sandbox Heuristics**: Cryptographic digest generation (MD5, SHA-256), printable string extraction, Portable Executable (PE) header parsing (DLL imports, section entropy), and direct integration with VirusTotal v3 and CrowdStrike Falcon Hybrid Analysis cloud detonation APIs.
- **Hardware Attack Emulation**: Interactive USB Rubber Ducky keystroke injection script compiler (`DUCKY_LANG`) and RFID / NFC 125kHz badge cloning diagnostics.
- **Executive Audit Reporting**: One-click interactive report preview modals and publication-ready PDF document generation formatted to international penetration testing standards.

---

## 2. System Architecture & Data Flow

```
                                  ┌────────────────────────────────────────────────────────┐
                                  │             Operator Workstation / Browser             │
                                  │      React 19 + Vite + TailwindCSS (Port 5173)         │
                                  └───────────────┬────────────────────────┬───────────────┘
                                                  │ HTTP REST (JSON)       │ WebSocket (/ws)
                                                  │                        │ Live Telemetry
                                  ┌───────────────▼────────────────────────▼───────────────┐
                                  │             FastAPI Backend (Port 8000)                │
                                  │                                                        │
                                  │  ┌──────────────────────┐    ┌──────────────────────┐  │
                                  │  │   Auth & Security    │    │  WebSocket Manager   │  │
                                  │  │   JWT + Multi-Tenant │    │  Real-time Broadcast │  │
                                  │  └──────────────────────┘    └──────────────────────┘  │
                                  │                                                        │
                                  │  ┌──────────────────────────────────────────────────┐  │
                                  │  │               Core Attack Engines                │  │
                                  │  │                                                  │  │
                                  │  │  [Scanner & Audit]   [SSH / FTP Burst Engine]    │  │
                                  │  │  - Windows SendARP   - Paramiko SSH Client       │  │
                                  │  │  - IcmpSendEcho      - ftplib Protocol Client    │  │
                                  │  │  - Banner Grabber    - HTTP Basic Auth Prober    │  │
                                  │  │                                                  │  │
                                  │  │  [DDoS Flooder]      [Resilience Probe]          │  │
                                  │  │  - Layer-3 SYN Flood - Socket Latency Check      │  │
                                  │  │  - UDP Datagrams     - Capacity Verdict Engine   │  │
                                  │  │  - HTTP GET Flooder                              │  │
                                  │  │                                                  │  │
                                  │  │  [Phishing Relay]    [Malware Forensic Sandbox]  │  │
                                  │  │  - SMTP Dispatcher   - pefile Header Inspector   │  │
                                  │  │  - Pixel Tracker     - VirusTotal v3 Cloud API   │  │
                                  │  │  - Portal Trap       - CrowdStrike Falcon HA API │  │
                                  │  └──────────────────────────┬───────────────────────┘  │
                                  │                             │                          │
                                  │                  ┌──────────▼──────────┐               │
                                  │                  │  SQLite Database    │               │
                                  │                  │  (app.db / ORM)     │               │
                                  │                  └─────────────────────┘               │
                                  └─────────────────────────────┬──────────────────────────┘
                                                                │
                                  ┌─────────────────────────────▼──────────────────────────┐
                                  │            Target Network / Laboratory Host            │
                                  │    e.g., Metasploitable 2 (192.168.31.184 / 22 / 80)   │
                                  └────────────────────────────────────────────────────────┘
```

---

## 3. Repository & Directory Structure

```
breach-simu/
├── backend/                            # FastAPI Python Backend Application
│   ├── app/
│   │   ├── main.py                     # Application bootstrap, CORS, router mounting
│   │   ├── database.py                 # SQLAlchemy declarative engine & session maker
│   │   ├── settings.py                 # Pydantic environment configuration loader
│   │   ├── core/
│   │   │   ├── security.py             # JWT issuance, verification, password hashing
│   │   │   └── dependencies.py         # DB session lifecycle and auth dependency injection
│   │   ├── models/                     # SQLAlchemy Database Entities
│   │   │   ├── organization.py         # Multi-tenant corporate workspace model
│   │   │   ├── campaign.py             # Attack simulation engagement tracking
│   │   │   ├── credential.py           # Captured / cracked credential exfiltration records
│   │   │   ├── event.py                # Security audit event timeline
│   │   │   └── user.py                 # Operator account model
│   │   ├── routers/                    # High-Level REST API Endpoints
│   │   │   ├── auth.py                 # Registration, login, session tokens
│   │   │   ├── bruteforce.py           # SSH/FTP/HTTP credential bursting engine
│   │   │   ├── ddos.py                 # Volumetric packet flooder & resilience probe
│   │   │   ├── scanner.py              # Subnet recon, live host sweep, port audit
│   │   │   ├── sandbox.py              # Malware detonation and cloud threat intel
│   │   │   ├── phishing.py             # Social engineering and email campaign dispatcher
│   │   │   ├── dashboard.py            # Aggregated telemetry and radar charts
│   │   │   └── export.py               # Historical report archiving
│   │   ├── services/                   # Low-Level Network & Protocol Drivers
│   │   │   ├── scanner.py              # Windows SendARP, ICMP echo, socket banner grabber
│   │   │   ├── ddos_engine.py          # Multithreaded SYN, UDP, and HTTP flood workers
│   │   │   ├── email_service.py        # SMTP connection manager & HTML templates
│   │   │   └── sandbox_engine.py       # VirusTotal v3 and Falcon Hybrid Analysis APIs
│   │   └── websocket/
│   │       └── manager.py              # WebSocket connection pool and JSON broadcaster
│   ├── .env                            # Active backend environment configuration
│   ├── requirements.txt                # Python backend dependencies
│   ├── app.db                          # Primary SQLite database
│   └── venv/                           # Python 3.12 virtual environment
│
├── frontend/                           # React 19 + Vite Dashboard
│   ├── src/
│   │   ├── App.jsx                     # Application routing & authenticated route guards
│   │   ├── index.css                   # Global styling, Tailwind tokens, and @media print
│   │   ├── pages/                      # Primary Operator Dashboards
│   │   │   ├── Home.jsx                # Operations Command Center
│   │   │   ├── Bruteforce.jsx          # Subnet Recon & Credential Burst Dashboard
│   │   │   ├── Ddos.jsx                # Network Stressor & Resilience Dashboard
│   │   │   ├── Phishing.jsx            # Phishing Simulation Engine
│   │   │   ├── Sandbox.jsx             # Malware Sandbox & Forensic Studio
│   │   │   ├── Hardware.jsx            # Hardware Diagnostics Lab
│   │   │   ├── Login.jsx / OrgLogin.jsx# Authentication portals
│   │   │   └── Landing.jsx             # Platform landing interface
│   │   ├── components/                 # Reusable Security Components
│   │   │   ├── ReportPreviewModal.jsx  # Publication-grade interactive audit report preview
│   │   │   ├── CustomSelect.jsx        # Sleek dark-mode dropdown selector
│   │   │   ├── NpcapCheckModal.jsx     # Packet driver verification dialogue
│   │   │   ├── Sidebar.jsx             # Primary command navigation sidebar
│   │   │   ├── DuckySimulator.jsx      # USB Rubber Ducky script interpreter
│   │   │   └── RFIDSimulator.jsx       # 125kHz / 13.56MHz badge cloning simulator
│   │   ├── context/
│   │   │   ├── AuthContext.jsx         # Operator JWT session state
│   │   │   └── SecurityContext.jsx     # Global WebSocket stream and state cache
│   │   └── services/
│   │       └── api.js                  # Axios HTTP client with JWT interceptors
│   ├── package.json                    # Node dependencies
│   └── vite.config.js                  # Vite configuration & HMR setup
│
├── rockyou.txt                         # High-frequency dictionary wordlist
├── custom.txt                          # Custom operator credentials wordlist
├── requirements.txt                    # Root-level Python requirements
└── breach_simu_docs.md                 # Complete platform documentation (this file)
```

---

## 4. Prerequisites & Environment Setup

### Required System Software
| Component | Supported Version | Notes |
| :--- | :--- | :--- |
| **Operating System** | Windows 10/11, Kali Linux, Ubuntu 22.04+ | Native Windows networking bindings included |
| **Python** | Python 3.10 – 3.12 | 64-bit recommended |
| **Node.js** | Node.js v18.x – v22.x LTS | Bundled with `npm` |
| **Npcap (Windows)** | Npcap 1.70+ | Optional for Layer-3 Scapy SYN injection |

### Step 1: Backend Installation
```powershell
# Navigate to backend directory from project root
cd backend

# Initialize virtual environment
python -m venv venv

# Activate in PowerShell (Windows)
.\venv\Scripts\Activate.ps1
# Or on Linux / macOS:
# source venv/bin/activate

# Install required Python packages
pip install -r requirements.txt
pip install scapy pefile paramiko python-multipart
```

### Step 2: Environment Configuration (`backend/.env`)
Ensure `backend/.env` is configured properly:
```env
# Database (SQLite is default, zero configuration required)
DATABASE_URL=sqlite:///./app.db

# JWT Security
SECRET_KEY=roblocksec_production_secret_key_892374892374982374
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# SMTP Mail Server (Used for live Phishing Simulation)
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
EMAIL_USER=your-account@gmail.com
EMAIL_PASS=your-gmail-app-password

# Threat Intelligence APIs (Used for Malware Sandbox)
VT_API_KEY=your_virustotal_v3_api_key
HA_API_KEY=your_hybrid_analysis_api_key
```

### Step 3: Frontend Installation
```powershell
# Navigate to frontend directory from project root
cd frontend
npm install
```

---

## 5. Running the Application

To operate the full platform, launch the backend and frontend servers:

### Terminal 1: Backend Uvicorn Server
```powershell
# Navigate to backend from project root
cd backend
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **API Base**: `http://127.0.0.1:8000`
- **Swagger Documentation**: `http://127.0.0.1:8000/docs`
- **WebSocket Gateway**: `ws://127.0.0.1:8000/ws`

### Terminal 2: Frontend Vite Dev Server
```powershell
# Navigate to frontend from project root
cd frontend
npm run dev
```
- **Web Dashboard**: `http://localhost:5173`
- Default Operator Credentials:
  - **Email**: `admin@roblocksec.com`
  - **Password**: `Admin@123`

---

## 6. Core Attack & Audit Modules

RoBlockSec integrates six tactical cybersecurity modules into an authenticated operations console. Each dashboard is engineered with specialized kernel network drivers, authentication libraries, stress injectors, and real-time WebSocket telemetry feeds.

<div class="page-break"></div>

### 6.1 Subnet Recon, Port Audit & Credential Burst (`/bruteforce`)

![Subnet Recon, Deep Port Audit & Credential Burst Dashboard](docs_assets/01_bruteforce_recon.png)

#### 1. Primary Operational Use & Threat Vector
- **Purpose**: Automates internal network perimeter discovery, deep port service auditing, and targeted credential dictionary attacks in a continuous workflow.
- **Red Team / Audit Role**: Identifies live enterprise infrastructure, grabs daemon software version banners to detect unpatched CVEs, and validates password complexity against SSH, FTP, and HTTP authentication services.
- **Threat Vector**: Credential brute-forcing, password spraying, default credential exploitation, and unauthenticated network service discovery (MITRE ATT&CK T1046, T1110).

#### 2. Operator Inputs & Parameters
| Parameter | UI Control / Type | Description | Example / Default |
| :--- | :--- | :--- | :--- |
| **Network Interface** | Dropdown Selector | Active physical network adapter used for packet injection | `Wi-Fi (192.168.31.134)` |
| **Target Subnet** | Text Input (CIDR) | IPv4 CIDR range swept during ARP & ICMP host discovery | `192.168.31.0/24` |
| **Npcap Raw Sweep** | Toggle Checkbox | Enables kernel-level packet injection via Npcap drivers | `Enabled (Checked)` |
| **Target Host** | Interactive Row Click | Selects specific discovered IP address for deep port auditing | `192.168.31.184` |
| **Port Scan Scope** | Radio / Preset Buttons | Port range: Top 100 Common, Top 1000, All 65,535, or Custom | `Top 100 Common Ports` |
| **Target Port** | Service Card Action | Targets specific open port for credential bursting | `Port 22 (SSH)` |
| **Account Target** | Text Input | Targeted administrative username (or default list: `msfadmin`, `root`) | `msfadmin` |
| **Wordlist Dictionary**| Dropdown / File | Built-in high-frequency wordlist or custom password file | `custom.txt` (7 entries) |

#### 3. System Outputs, Telemetry & Deliverables
| Output / Metric | Mechanism | Description | Security Impact |
| :--- | :--- | :--- | :--- |
| **Discovered Live Hosts** | Table Grid | IP, physical MAC address, resolved vendor OUI (`VMware`) | L2/L3 Network Visibility |
| **Target Port Matrix** | Service Table | Open ports, daemon service name, version banner string | Attack Surface Mapping |
| **Risk Severity Tags** | Color Badges | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` vulnerability classifications | Audit Prioritization |
| **Console Stream** | Live Terminal | Timestamped packet-level trace of socket connections | Real-Time Telemetry |
| **Breach Findings Card** | Crimson Card | Highlighted cracked credentials (`msfadmin:msfadmin`) | Confirmed Compromise |
| **Audit Preview Modal** | 7-Section Modal | Multi-page structured audit report ready for `Ctrl+P` or PDF | Executive Audit Deliverable |

<div class="page-break"></div>

### 6.2 Network Stressor & Resilience Engine (`/ddos`)

![Network Stressor & Resilience Engine Dashboard](docs_assets/02_network_stressor.png)

#### 1. Primary Operational Use & Threat Vector
- **Purpose**: Evaluates host, firewall, and application-layer survivability under volumetric and protocol-exhaustion packet streams.
- **Red Team / Audit Role**: Verifies whether an infrastructure target drops connections under load, and diagnoses post-stress recovery via automated socket latency probing (`/ddos/probe`).
- **Threat Vector**: Denial of Service (DoS / DDoS), TCP half-open connection table exhaustion, UDP amplification, and HTTP application thread starvation (MITRE ATT&CK T1498, T1499).

#### 2. Operator Inputs & Parameters
| Parameter | UI Control / Type | Description | Example / Default |
| :--- | :--- | :--- | :--- |
| **Target Address** | Text Input | FQDN domain name or IPv4 target address | `example.com` or `192.168.31.184` |
| **Resolve DNS** | Action Button | Performs live DNS lookup converting domain name to IP | Converts to `104.20.71.154` |
| **Target Port** | Number Input | Listening destination port for packet floods | `80` (HTTP) / `443` / `22` |
| **Attack Vector** | Dropdown Selector | Flooding protocol: `SYN Flood`, `UDP Flood`, `HTTP Flood` | `SYN Flood` |
| **Raw Frame Mode** | Checkbox Toggle | Direct Layer-3 raw packet creation via Windows drivers | `Enabled (Checked)` |
| **Duration Limit** | Preset Buttons | Total stress duration window in seconds (`30s`, `60s`, `120s`, `300s`)| `60s` |
| **Worker Threads** | Concurrency Slider | Multithreaded concurrency multiplier (`1x` to `10x` threads) | `1x` (Single Worker) |
| **Attack Speed** | Rate Selector | Throttled rate transmission or maximum socket bandwidth | `Unlimited` |

#### 3. System Outputs, Telemetry & Deliverables
| Output / Metric | Mechanism | Description | Security Impact |
| :--- | :--- | :--- | :--- |
| **Real Socket Counter** | Live Metric | Outbound packets confirmed sent by Windows OS network stack | 100% Genuine Wire Traffic |
| **Outbound Log Stream** | Dark Console | Real-time packet milestones (e.g. `[TRAFFIC] OUTBOUND -> 12,459 PKTS`) | Thread Diagnostics |
| **Resilience Verdict** | Color Banner | **`CAN HANDLE LOAD`** (< 350ms) vs **`CANNOT HANDLE LOAD`** (> 2500ms) | Availability Verdict |
| **Round-Trip Latency** | Millisecond Gauge | Precise TCP socket connect time measured during `/ddos/probe` | Latency Impact Metric |
| **Survivability Score** | Score Badge | Dynamic infrastructure resilience rating (e.g. `94.0 / 100` Resilient) | Executive Posture KPI |
| **Remediation Plan** | Audit Report | Strategic configuration guidance (SYN cookies, Nginx connection caps) | Engineering Action Plan |

<div class="page-break"></div>

### 6.3 Phishing & Social Engineering Engine (`/phishing`)

![Phishing & Social Engineering Engine Dashboard](docs_assets/03_phishing_campaigns.png)

#### 1. Primary Operational Use & Threat Vector
- **Purpose**: Simulates enterprise spear-phishing attacks to measure workforce security awareness and vulnerability to deception.
- **Red Team / Audit Role**: Sends tracking-enabled email communications, hosts authentic credential-harvesting login traps, and logs employee credential submissions.
- **Threat Vector**: Spearphishing with link, credential harvesting, corporate brand impersonation, and authentication bypass (MITRE ATT&CK T1566, T1056).

#### 2. Operator Inputs & Parameters
| Parameter | UI Control / Type | Description | Example / Default |
| :--- | :--- | :--- | :--- |
| **Campaign Name** | Text Input | Unique engagement descriptor for audit tracking | `Q3 Compliance Phish` |
| **Target Emails** | Textarea Input | Comma-separated victim email addresses | `user1@corp.com, user2@corp.com` |
| **Bulk Upload** | File Selector | Excel (`.xlsx`) or CSV roster for multi-department engagement | `employees_q3.csv` |
| **Subject Line** | Text Input | Lure email subject line triggering urgency | `URGENT: Password Expiry Notification` |
| **Payload Template** | Dropdown Selector | Authentic cloned landing portal layout | `Microsoft 365 Login Portal` |
| **SMTP Relay Config** | Environment Variables | Outbound mail credentials and port (`backend/.env`) | `smtp.gmail.com:587` |

#### 3. System Outputs, Telemetry & Deliverables
| Output / Metric | Mechanism | Description | Security Impact |
| :--- | :--- | :--- | :--- |
| **Interception Matrix** | Live Table | Target-by-target funnel stages: `Sent` -> `Opened` -> `Clicked` -> `Submitted` | Funnel Attribution |
| **Interception Rate** | Circular Gauge | Percentage of engaged targets who submitted credentials (e.g. `50.0%`) | Organizational Risk Score |
| **Stolen Credentials** | Redactable Log | Exfiltrated plaintext usernames and passwords (`tulasi... : krishna`) | Confirmed Compromise |
| **Intel Output Feed** | Terminal Stream | Live logging of SMTP handshakes, pixel GETs, and form POSTs | Telemetry Feed |
| **Forensic CSV Export** | Download Button | Raw timestamped CSV table of employee interactions | Compliance Evidence |
| **Phishing Audit PDF** | Branded PDF | Formatted executive report with risk ratings and mitigation steps | Executive Deliverable |

<div class="page-break"></div>

### 6.4 Malware Sandbox Forensic Engine (`/sandbox`)

![Malware Sandbox Forensic Engine Dashboard](docs_assets/04_malware_sandbox.png)

#### 1. Primary Operational Use & Threat Vector
- **Purpose**: Provides automated static code analysis, PE binary header dissection, and cloud threat reputation intelligence for suspect binaries and scripts.
- **Red Team / Audit Role**: Evaluates whether custom payloads or suspected malware drop indicators that trigger EDR/antivirus detections before operational deployment.
- **Threat Vector**: Malicious file execution, Trojan/RAT persistence, obfuscated script detonation, and PE section manipulation (MITRE ATT&CK T1204, T1027).

#### 2. Operator Inputs & Parameters
| Parameter | UI Control / Type | Description | Example / Default |
| :--- | :--- | :--- | :--- |
| **Payload Selection** | Drag & Drop / File | Target file for detonation (`.exe`, `.dll`, `.rar`, `.zip`, `.ps1`) | `888 RAT 1.1.1.RAR` |
| **Target Environment** | Dropdown Selector | Guest operating system profile for behavioral detonation | `Windows 10 x64 + Office` |
| **Timeout Limit** | Number Input | Maximum forensic execution window in seconds | `120s` |
| **Network Mode** | Dropdown Selector | Egress traffic routing: `HTTPS`, `Air-Gapped`, `Tor Relay` | `HTTPS` |
| **Analysis Scope** | Checkbox Array | Diagnostic flags: `AMSI`, `PowerShell Logging`, `HCA`, `VBA Macros` | All Checked |

#### 3. System Outputs, Telemetry & Deliverables
| Output / Metric | Mechanism | Description | Security Impact |
| :--- | :--- | :--- | :--- |
| **Threat Score Banner** | Critical Banner | Composite risk rating (e.g. `9.8 / 10 - CRITICAL THREAT`) | Detonation Verdict |
| **Cryptographic Hashes** | Metadata Cards | SHA-256, SHA-1, and MD5 cryptographic digests | IOC Generation |
| **Static Strings Audit** | Forensic Table | Extracted indicators (`cmd.exe`, `net user`, `powershell -w hidden`) | Static Capabilities |
| **PE Header Analysis** | Table Grid | Imported DLLs (`KERNEL32.dll`), exported functions, section entropy | Packing Detection |
| **VirusTotal Telemetry** | Cloud API Feed | Real-time multi-engine scanner verdict (`25 / 72 Security Vendors`) | Global Threat Intel |
| **Falcon HA Detonation** | Cloud API Feed | CrowdStrike Falcon Hybrid Analysis sandbox behavioral telemetry | Behavioral Heuristics |

<div class="page-break"></div>

### 6.5 Hardware Diagnostics Lab (`/hardware`)

![Hardware Diagnostics Lab Dashboard](docs_assets/05_hardware_lab.png)

#### 1. Primary Operational Use & Threat Vector
- **Purpose**: Simulates physical attack vectors, keystroke injection dongles, and wireless credential cloning to train security personnel on physical perimeter threats.
- **Red Team / Audit Role**: Prepares and validates DuckyScript payload sequences without requiring physical hardware dongles, and tests facility badge cloning defenses.
- **Threat Vector**: Malicious USB Human Interface Device (HID) keystroke injection, physical keylogging, and 125kHz RFID badge cloning (MITRE ATT&CK T1200, T1056.001).

#### 2. Operator Inputs & Parameters
| Parameter | UI Control / Type | Description | Example / Default |
| :--- | :--- | :--- | :--- |
| **Attack Device** | Interactive Card Grid | Tool selection: `USB Rubber Ducky`, `WiFi Deauther`, `Flipper Zero`, `Proxmark3`, `Evil Portal`, `Keylogger` | `USB Rubber Ducky` |
| **DuckyScript Editor** | Monospace Textarea | DuckyScript payload commands (`DELAY`, `GUI r`, `STRING`, `ENTER`) | Reverse shell launch script |
| **RFID Frequency** | Radio Selector | Contactless badge frequency: `125kHz LF` vs `13.56MHz HF` | `125kHz LF (Prox)` |
| **Badge UID Input** | Hex Text Input | Target facility badge hexadecimal serial number | `0A:3F:89:BC:11` |
| **Simulate Execution** | Action Button | Launches virtual keystroke delivery and execution simulation | Execution Trigger |

#### 3. System Outputs, Telemetry & Deliverables
| Output / Metric | Mechanism | Description | Security Impact |
| :--- | :--- | :--- | :--- |
| **Tool Specification** | Info Dossier | Hardware capabilities, retail price, and physical intrusion mechanism | Physical Vector Intel |
| **Defensive Countermeasures**| Guidance Card | Specific hardening rules: USB device whitelisting, group policy locks | Blue Team Mitigation |
| **Simulated Execution** | Terminal Window | Virtual real-time trace of keystroke injection timing and process spawns | Payload Validation |
| **Signal Replay Result** | Diagnostic Badge | Badge interrogation confirmation, UID clone status, and reader access | Badge Security Audit |

<div class="page-break"></div>

### 6.6 Operations Command Center (`/dashboard`)

![Operations Command Center Dashboard](docs_assets/06_command_center.png)

#### 1. Primary Operational Use & Threat Vector
- **Purpose**: Centralized command console aggregating real-time telemetry from all modules, tracking organizational risk exposure, and orchestrating simulations.
- **Red Team / Audit Role**: Gives CISOs, red team leads, and compliance auditors a single unified pane of glass to observe active campaigns, posture scores, and prioritized vulnerabilities.
- **Threat Vector**: Holistic organizational security posture monitoring across multi-stage breach chains.

#### 2. Operator Inputs & Parameters
| Parameter | UI Control / Type | Description | Example / Default |
| :--- | :--- | :--- | :--- |
| **Module Navigation** | Sidebar / Header | Direct one-click routing to any active attack module | `Command Center` |
| **Theme Toggle** | Slider Button | Switch between Dark Console (`#0B0F19`) and Light Audit Theme | `Dark Console` |
| **Active Campaign** | Dropdown Selector | Active simulation filter for telemetry correlation | `camp-01` |
| **Quick Action** | Button Trigger | Generate Executive Posture Report across all modules | `Generate Report` |

#### 3. System Outputs, Telemetry & Deliverables
| Output / Metric | Mechanism | Description | Security Impact |
| :--- | :--- | :--- | :--- |
| **Security Posture Score** | Dynamic Badge | Overall readiness score calculated from breach rates (`70% Advisory`) | Executive KPI |
| **Threat Vector Radar** | 5-Axis Radar Chart | Visual representation of exposure across Phishing, Bruteforce, Malware, Stress | Threat Profiling |
| **System Resource Telemetry**| Progress Bars | CPU simulation thread, sandbox memory buffer, active probe threads | Platform Health |
| **Module Status Cards** | Metric Badges | Live counts of targets engaged, breaches detected, and flood packets | Real-Time Awareness |
| **Mitigation Advisories** | Ranked Cards | Immediate remediation instructions (FIDO2 WebAuthn, SSH fail2ban) | Tactical Defense |

<div class="page-break"></div>

## 7. Executive Reporting & Audit Export System

![Interactive Audit Report Preview Modal](docs_assets/07_audit_report_preview.png)

Every module in RoBlockSec includes a unified, publication-grade reporting engine:

### 1. Interactive Report Preview Modal
- Accessed by clicking **"Preview Report"** on any module dashboard.
- Uses a sleek, high-contrast, professional cybersecurity theme (`#ffffff` audit paper background with `#0b132b` header blocks and colored severity badges).
- Dynamic section numbering:
  - **Bruteforce & Recon**: Sections `[1.0]` Executive Summary, `[2.0]` Key Metrics, `[3.0]` Positive Breach Findings (cracked credentials only), `[4.0]` Port Audit Matrix, `[5.0]` Subnet Live Hosts, `[6.0]` Conclusions, `[7.0]` Hardening Recommendations.
  - **Network Stressor**: Sections `[1.0]` Stress Assessment, `[2.0]` Dispatched Packets, `[3.0]` Target Handling & Resilience Verdict Table, `[4.0]` Tactical Observations, `[5.0]` Mitigation Guidance.
  - **Phishing Simulation**: Sections `[1.0]` Campaign Scorecard, `[2.0]` Funnel Ratios, `[3.0]` Interception Matrix, `[4.0]` Compromised Target Credentials, `[5.0]` Security Awareness Training Recommendations.
- **Print / PDF Support**:
  - Embedded **"Print / Save as PDF"** button triggering browser print dialog (`Ctrl + P`).
  - Pinned sticky action bar at the bottom ensuring export options are always reachable.
  - Custom `@media print` CSS overrides that eliminate background clipping, expand scrollable tables, and prevent awkward page breaks.

### 2. Standalone PDF Generator (`jspdf` + `jspdf-autotable`)
- Accessed via **"Export Report"** or **"Download PDF Report"**.
- Embeds company logo, watermark (`ROBLOCKSEC`), running headers, and page numbering (`Page X of Y`).
- Automatically formats table column widths, headers, and color-coded risk rating cards.

---

## 8. REST API Reference

Interactive API documentation is accessible at `http://127.0.0.1:8000/docs`.

### Authentication Endpoints
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Register new organization account | No |
| `POST` | `/auth/login` | Authenticate and obtain JWT Bearer token | No |
| `GET` | `/auth/me` | Fetch authenticated organization metadata | Yes |

### Subnet Recon & Port Scanner Endpoints
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :--- |
| `GET` | `/scanner/interfaces` | List active host network adapters and IP addresses | No |
| `GET` | `/scanner/run-scan` | Execute ARP / ICMP subnet sweep (`?subnet=192.168.31.0/24`) | No |
| `GET` | `/scanner/audit-target` | Audit ports on target IP (`?ip=192.168.31.184&mode=top100`) | No |
| `POST` | `/scanner/stop-scan` | Stop active subnet sweep | No |
| `POST` | `/scanner/stop-audit` | Stop active port audit | No |

### Credential Burst Endpoints
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :--- |
| `POST` | `/bruteforce/start-ssh-burst` | Execute credential burst on IP and port | No |
| `POST` | `/bruteforce/stop` | Stop active credential attack | No |
| `GET` | `/bruteforce/cracked` | Retrieve historical cracked credentials list | No |

### Network Stressor Endpoints
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :--- |
| `GET` | `/ddos/resolve` | Resolve domain name to IP (`?url=example.com`) | No |
| `GET` | `/ddos/probe` | **Probe target resilience & latency** (`?target_ip=...&port=...`) | No |
| `POST` | `/ddos/execute` | Launch background packet flood | No |
| `POST` | `/ddos/stop` | Emergency halt active packet flood | No |

### Malware Sandbox Endpoints
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :--- |
| `POST` | `/sandbox/analyze` | Upload binary for static & cloud analysis | No |

### Phishing Endpoints
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :--- |
| `POST` | `/phishing/send` | Dispatch phishing email campaign | Yes |
| `GET` | `/phishing/open/{cid}/{tid}` | Tracking pixel endpoint (records open) | No |
| `GET` | `/phishing/click/{cid}/{tid}` | Click redirector endpoint | No |
| `POST` | `/phishing/submit/{cid}` | Harvest captured credentials form | No |

---

## 9. WebSocket Telemetry Protocol

RoBlockSec maintains a bidirectional real-time WebSocket stream on:
```
ws://127.0.0.1:8000/ws
```

### Key Broadcast Events
| Event `type` | Dispatched By | Payload Data |
| :--- | :--- | :--- |
| `scan_progress` | Scanner | `progress` (0-100), `scanned`, `total`, `current_ip` |
| `scan_host_discovered` | Scanner | `host` object (`ip`, `mac`, `hostname`, `vendor`, `device_type`) |
| `audit_progress` | Port Scanner | `progress` (0-100), `scanned`, `total`, `open_found`, `current_port` |
| `audit_port_discovered`| Port Scanner | `ip`, `port`, `service`, `banner` |
| `execution_step` | Bruteforce | `command`, `progress`, `status` |
| `bruteforce_success` | Bruteforce | `ip`, `port`, `user`, `pass`, `timestamp` |
| `ddos_packet` | Stressor | `target`, `count` (live socket packet counter) |
| `ddos_status` | Stressor | `message`, `active` (boolean) |
| `sandbox_log` | Sandbox | `message` (static inspection, hashes, or cloud API logs) |
| `sandbox_status` | Sandbox | `message`, `active` (boolean) |

---

## 10. Operator Step-by-Step Field Guide (Metasploitable Lab)

This hands-on walkthrough demonstrates auditing a live vulnerable target (`Metasploitable 2` at `192.168.31.184`) from discovery to executive report generation.

### Step 1: Subnet Reconnaissance
1. Navigate to **Subnet Recon & Credential Burst** (`/bruteforce`).
2. Verify your active interface is selected (e.g. `Wi-Fi` or `Ethernet` covering `192.168.31.0/24`).
3. Click **"Run Subnet Recon"**.
4. The scanner probes all 254 addresses and populates the **Discovered Live Hosts** table:
   - Identifies `192.168.31.184` with MAC `00:0c:29:XX:XX:XX` and vendor `PCS Systemtechnik GmbH` (VMware Virtual Machine).

### Step 2: Target Lock & Deep Port Audit
1. In the Live Hosts table, locate `192.168.31.184` and click **"Audit Ports"**.
2. Select **"Top 100 Common Ports"** and click **"Run Port Audit"**.
3. The multi-threaded scanner connects to the VM and populates open services:
   - `Port 22`: `OpenSSH 4.7p1 Debian-8ubuntu1` *(HIGH RISK)*
   - `Port 21`: `vsftpd 2.3.4` *(HIGH RISK)*
   - `Port 80`: `Apache httpd 2.2.8 (Ubuntu)` *(MEDIUM RISK)*
   - `Port 3306`: `MySQL 5.0.51a-3ubuntu5` *(HIGH RISK)*

### Step 3: Targeted Credential Bursting
1. Locate **Port 22 (SSH)** in the discovered services list and click **"Crack Port 22"**.
2. Verify Target IP is `192.168.31.184` and Target Port is `22`.
3. Click **"Launch Credential Burst"**.
4. The background engine establishes real Paramiko SSH connections testing default credentials.
5. Within seconds, the terminal logs:
   ```
   [!] SUCCESS: msfadmin:msfadmin CRACKED ON 192.168.31.184
   ```
6. The positive breach finding is highlighted with a crimson alert badge.

### Step 4: Network Stress & Resilience Testing
1. Navigate to **Network Stressor** (`/ddos`).
2. Enter Target Address `192.168.31.184` and Port `22` (or `80`).
3. Select Attack Vector: `SYN Flood`, Limit: `30s`, Threads: `2x`.
4. Click **"Run Diagnostics"**.
5. Live packets stream out over the network interface.
6. Upon completion (or clicking **Stop**), the resilience probe tests host availability.
7. Click **"Preview Report"**:
   - Displays total packets dispatched (e.g. `12,459 Packets Sent`).
   - Displays **Target Handling Verdict**: `CAN HANDLE LOAD` or `CANNOT HANDLE LOAD`.
   - Displays latency metrics and actionable mitigation guidance.

### Step 5: Report Preview & PDF Export
1. Click **"Preview Report"** on either dashboard.
2. Review the structured metadata, key metrics scorecard, and dedicated findings tables.
3. Click **"Print / Save as PDF"** or use `Ctrl + P` to print via the browser.
4. Click **"Download PDF Report"** to save the standalone branded document.

---

## 11. Troubleshooting & FAQ

### Q1: The Subnet Recon returns 0 hosts found.
- **Cause**: Windows firewall or third-party antivirus may be filtering raw ARP frames, or the wrong network adapter is selected.
- **Solution**:
  1. Confirm your PC is on the same subnet as your targets (`ipconfig`).
  2. Select the correct interface from the dropdown (e.g., `Wi-Fi` instead of `VirtualBox Host-Only`).
  3. Ensure Npcap is installed with WinPcap API-compatibility mode checked.

### Q2: Port scan reports ports closed when they are open.
- **Cause**: Target host firewall is dropping SYN packets, or socket connect timeout is too short on slow Wi-Fi.
- **Solution**: The engine automatically detects connection timeouts. If testing against a VM, ensure the VM network adapter is set to **Bridged** mode rather than NAT.

### Q3: Why does the DDoS report show "CANNOT HANDLE LOAD"?
- **Cause**: The target host stopped responding to TCP socket connection requests or timed out after the packet burst.
- **Solution**: This is the expected result when a server's connection backlog or network interface is overwhelmed by flood traffic.

### Q4: Print preview clips tables or cuts off content.
- **Cause**: Old CSS stylesheets with `overflow: hidden` on modal containers.
- **Solution**: RoBlockSec includes `@media print` CSS rules in `frontend/src/index.css` that force `overflow: visible !important`, `max-height: none !important`, and `page-break-inside: avoid` on all audit tables.

---

## 12. Legal & Ethical Compliance Disclaimer

> ⚠️ **CRITICAL NOTICE: FOR AUTHORIZED TESTING ONLY**
> 
> RoBlockSec (BreachSimu) contains functional penetration testing and security simulation tools that generate authentic network traffic, port probes, authentication attempts, and packet floods.
>
> - **Authorized Scope Only**: You must obtain explicit, written authorization from infrastructure owners before running scans, stress tests, or credential bursts against any system outside your own local laboratory.
> - **Compliance**: Unauthorized access or volumetric flooding of computer systems violates local, national, and international laws, including the **United States Computer Fraud and Abuse Act (CFAA)**, the **UK Computer Misuse Act**, and equivalent legislation globally.
> - **Liability**: The developers and authors assume **no liability** for misuse or damages resulting from this software.

---

*RoBlockSec Operations Command Center — Built for Ethical Hackers, Security Researchers, and Defensive Engineers.*
