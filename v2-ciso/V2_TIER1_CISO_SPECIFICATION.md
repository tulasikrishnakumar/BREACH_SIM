# RoBlockSec v2 — Tier 1: CISO & Strategic Governance Specification

## 1. Executive Summary & Philosophy

**RoBlockSec v2** transforms the platform from an isolated, operator-centric breach simulation tool into an **Enterprise Cyber Risk Governance & Validation Engine**. 

While **Tier 2** houses the tactical attack modules (Phishing, Bruteforce, Malware Sandbox, DDoS, Hardware), **Tier 1** is built specifically for the **Chief Information Security Officer (CISO)**, Executive Leadership, SOC Managers, and Compliance Auditors. It answers the strategic questions required by the Board of Directors:

1. **Financial Risk Exposure**: *"What is our monetary loss liability ($) if our defenses fail?"*
2. **Defensive Control Validation**: *"Did our investments in EDR (CrowdStrike/Defender) and SIEM (Sentinel/Splunk) alert on and block these attacks?"*
3. **Adversary Technique Coverage**: *"Where are our blind spots on the MITRE ATT&CK Matrix?"*
4. **Regulatory Audit Readiness**: *"Can we prove compliance with NIST CSF 2.0, ISO 27001, SOC 2, and PCI-DSS 4.0 in one click?"*
5. **Closed-Loop Remediation**: *"Are engineering teams fixing critical vulnerabilities within SLA, and can we automatically re-verify the fix?"*

```mermaid
graph TD
    subgraph Tier2["Tier 2: Attack Execution Engine"]
        M1["Phishing Drills"]
        M2["Recon & Bruteforce"]
        M3["Malware Sandbox"]
        M4["Network Stressor"]
        M5["Hardware Lab"]
    end

    subgraph Tier1["Tier 1: Strategic & CISO Governance Suite"]
        D2["Dashboard 2: Operations Command Center\n(Live Telemetry & Threat Radar)"]
        D3["Dashboard 3: MITRE ATT&CK Matrix\n(Heatmap & EDR/SIEM Control Validation)"]
        D4["Dashboard 4: Regulatory Compliance\n(NIST CSF 2.0, ISO 27001, SOC 2, PCI-DSS)"]
        D5["Dashboard 5: Remediation & SLA Tracker\n(Jira/ServiceNow Sync & 1-Click Auto-Verify)"]
        D1["Dashboard 1: CISO Executive Cockpit\n(Financial Risk Exposure $, Posture Index, Board PDF)"]
    end

    Tier2 --> D2
    D2 --> D3
    D2 --> D4
    D3 --> D5
    D4 --> D5
    D5 --> D1
```

---

## 2. Dashboard 1: CISO Executive Cockpit (`/ciso-cockpit`)

### 2.1 Purpose & Target Personas
* **Audience**: CISO, Board of Directors, Chief Risk Officer (CRO), Cyber Insurance Brokers.
* **Objective**: High-level strategic posture, financial loss exposure, historical trendlines, and board-ready deliverables.

### 2.2 Visual Layout & Component Blueprint
* **Top Header — Board Posture Banner**:
  * **Enterprise Security Posture Score Badge**: High-impact radial gauge (`0 - 100`) with rating (`EXCELLENT` $\ge 85$, `GOOD` $70-84$, `FAIR` $50-69$, `CRITICAL` $<50$).
  * **Financial Cyber Risk Exposure Card**: Large dollar figure (e.g., `\$2.4M Estimated Loss Exposure`) with quarter-over-quarter delta (`-14% reduction`).
  * **Export Action**: `[ 📄 Generate Board Brief (PDF) ]` trigger.
* **Middle Row — Executive KPI Grid (4 Cards)**:
  * **Control Pass Rate**: Percentage of simulated attacks blocked by defensive controls.
  * **Credential Exposure Index**: Percentage of enterprise identities compromised across Phishing and SSH/DB brute-forcing.
  * **Mean Time to Detect (MTTD)**: Average elapsed minutes from simulation launch to SIEM alert generation.
  * **Mean Time to Remediate (MTTR)**: Average elapsed days to resolve verified vulnerabilities against company SLAs.
* **Bottom Visualizations**:
  * **90-Day Posture Trajectory Line Chart**: Weekly score progression plotted against simulation cadence.
  * **FAIR Loss Exposure Breakdown Bar Chart**: Loss categorised into *Ransomware Extortion*, *Regulatory Fines*, *Operational Downtime*, and *Incident Response Costs*.

### 2.3 Inputs & Outputs

```mermaid
flowchart LR
    subgraph Inputs
        I1["Time Range Selector (7d/30d/90d/YTD)"]
        I2["Asset Valuation Config (Crown Jewel Values)"]
        I3["Industry Benchmark Selection"]
        I4["Historical Simulation Logs from Database"]
    end
    subgraph Cockpit["Dashboard 1: CISO Executive Cockpit"]
        C1["Posture Scoring Engine"]
        C2["FAIR Risk Model"]
    end
    subgraph Outputs
        O1["Dynamic Posture Index (0-100)"]
        O2["Financial Loss Exposure ($)"]
        O3["Executive KPIs (MTTD / MTTR / Pass Rate)"]
        O4["90-Day Trajectory Curve"]
        O5["Board-Ready Executive PDF Brief (2-Page)"]
    end
    Inputs --> Cockpit --> Outputs
```

### 2.4 Mathematical Formulas
* **Dynamic Posture Score ($S$)**:
  $$S = \max\left(0, 100 - \sum_{i=1}^{n} \left( W_i \times C_i \times M_i \right)\right)$$
  * $W_i$: Severity Weight (`CRITICAL` = 25, `HIGH` = 15, `MEDIUM` = 8, `LOW` = 2).
  * $C_i$: Asset Criticality Multiplier (`Crown Jewel` = 1.5, `Standard` = 1.0, `Testbed` = 0.5).
  * $M_i$: Defense Multiplier ($1.0$ if undetected; $0.4$ if detected but not blocked; $0.0$ if fully intercepted).
* **FAIR Annual Loss Exposure ($ALE$)**:
  $$ALE = \text{ARO} \times \text{SLE}$$
  Where $\text{SLE} = \text{Primary Asset Value} + \text{Regulatory Penalty} + \text{Incident Response Labor}$.

---

## 3. Dashboard 2: Operations Command Center (`/dashboard`)

### 3.1 Purpose & Target Personas
* **Audience**: SOC Leads, Blue Team Incident Responders, Security Operations Analysts.
* **Objective**: Real-time cross-vector operational telemetry, unified event streaming, and live attack monitoring.

### 3.2 Visual Layout & Component Blueprint
* **Top Ribbon**: Active continuous playbooks, monitored subnets, and live threat counts.
* **Upper Left (45% width) — Unified Threat Vector Radar**:
  * 5-axis radar chart showing dynamic risk exposure across:
    1. *Social Engineering (Phishing)*
    2. *Perimeter Discovery (Ports & Recon)*
    3. *Credential Access (Bruteforce)*
    4. *Execution & Malware (Sandbox)*
    5. *Availability & Stress (DDoS)*
* **Upper Right (55% width) — Live Correlation Event Stream**:
  * High-speed dark terminal displaying unified JSON/WebSocket telemetry in chronological order.
  * Tagged badges: `[CRITICAL - CREDENTIAL HARVEST]`, `[HIGH - OPEN PORT FOUND]`, `[WARN - SYN FLOOD SUSTAINED]`.
* **Lower Row — Module Status Cards**: Total targets engaged, breaches confirmed, packets flooded, and binaries detonated.
* **Bottom Panel — Hardware & Network Telemetry**: CPU thread load, memory buffer, active scanner sockets, and packet transmission rates.

### 3.3 Inputs & Outputs

```mermaid
flowchart LR
    subgraph Inputs
        I1["Active Campaign / Playbook Filter"]
        I2["Severity Filter (All / Critical / Breach Only)"]
        I3["Target Subnet / Interface Selector"]
        I4["WebSocket Telemetry Stream (/ws/operations)"]
        I5["Server Host Telemetry (psutil stats)"]
    end
    subgraph CommandCenter["Dashboard 2: Command Center"]
        CC1["Event Aggregator"]
        CC2["Cross-Vector Correlator"]
    end
    subgraph Outputs
        O1["5-Axis Threat Vector Radar"]
        O2["Live Chronological Console Feed"]
        O3["Real-Time Module Count Badges"]
        O4["CPU / Throughput Utilization Bars"]
        O5["Browser Audio & Toast Breach Alarms"]
    end
    Inputs --> CommandCenter --> Outputs
```

---

## 4. Dashboard 3: MITRE ATT&CK Matrix & Defense Validation (`/mitre-matrix`)

### 4.1 Purpose & Target Personas
* **Audience**: CISO, Detection Engineers, Threat Hunters, Blue Teamers.
* **Objective**: Map every simulation to adversary tactics and validate whether SIEM/EDR controls detected or blocked them.

### 4.2 Visual Layout & Component Blueprint
* **Top Filter Bar**:
  * **Threat Actor Profiles**: E.g., *Full Enterprise*, *Ransomware Gangs (LockBit/BlackCat)*, *FIN7*, *APT29*.
  * **Platform Filter**: Windows, Linux, Cloud, Network.
  * **Date Picker**: 7 Days, 30 Days, Year-to-Date.
* **Adversary Heatmap Grid**:
  * 14 standard MITRE tactics displayed horizontally as columns.
  * Techniques color-coded dynamically:
    * 🟢 **Blocked**: Intercepted by defensive controls (Firewall/EDR).
    * 🟡 **Detected**: Exploit succeeded, but alert was generated in SIEM.
    * 🔴 **Missed / Blind Spot**: Exploit succeeded with zero security alerts raised (**CISO Priority 1 Alarm**).
    * ⚪ **Untested**: Technique has not yet been simulated.
* **Technique Forensic Drawer (Slide-Out)**:
  * Opens upon clicking any technique (e.g., `T1110.001 - Password Guessing`).
  * Shows execution logs, target IPs, SIEM query response proof, and a ready-to-copy **Sigma Detection Rule** or **Splunk SPL query** to fix the gap.

### 4.3 Simulation to MITRE Technique Mapping

| RoBlockSec Module | MITRE Technique ID | Tactic | Description |
| :--- | :--- | :--- | :--- |
| **Phishing** | `T1566.001` / `T1566.002` | Initial Access | Spearphishing Attachment / Link |
| **Network Scanner** | `T1046` / `T1595.002` | Discovery | Network Service Discovery / Vulnerability Scanning |
| **Bruteforce Engine** | `T1110.001` / `T1110.003` | Credential Access | Password Guessing / Password Spraying |
| **Malware Sandbox** | `T1204` / `T1059` | Execution | User Execution / Command & Scripting Interpreter |
| **Network Stressor** | `T1498` / `T1499` | Impact | Network Denial of Service / Endpoint DoS |
| **Hardware Lab** | `T1200` / `T1091` | Initial Access / Lateral | Hardware Additions / Removable Media Replication |

### 4.4 Inputs & Outputs

```mermaid
flowchart LR
    subgraph Inputs
        I1["Threat Actor Profile & Platform Filters"]
        I2["Simulation Technique Tags (T1xxx)"]
        I3["SIEM/EDR Connectors (Defender/CrowdStrike/Splunk/Wazuh)"]
        I4["Query Dwell Time (3-5 min delay)"]
    end
    subgraph Engine["Dashboard 3: ATT&CK Validation Engine"]
        E1["Technique Matrix Parser"]
        E2["EDR/SIEM Alert Correlator"]
    end
    subgraph Outputs
        O1["14-Tactic Interactive Heatmap Grid"]
        O2["Defensive Status (Blocked/Detected/Missed)"]
        O3["Technique Forensic Detail Drawer"]
        O4["Auto-Generated Sigma / Splunk Detection Rules"]
        O5["MITRE ATT&CK Navigator Layer (JSON)"]
    end
    Inputs --> Engine --> Outputs
```

---

## 5. Dashboard 4: Regulatory Compliance & Audit Scorecard (`/compliance`)

### 5.1 Purpose & Target Personas
* **Audience**: CISO, Compliance Officers, External IT Auditors, Legal Counsel.
* **Objective**: Continuously translate simulation results into compliance pass/fail evidence across international security frameworks.

### 5.2 Framework Coverage & Control Mappings
1. **NIST Cybersecurity Framework 2.0**:
   * `PR.AC-1` (Access Management): Verified by Bruteforce (`T1110`).
   * `DE.CM-1` (Network Monitoring): Verified by Port Scanner (`T1046`).
   * `PR.AT-1` (Awareness Training): Verified by Phishing Click-rate (`T1566`).
2. **ISO/IEC 27001:2022**:
   * `Control A.5.15` (Access Control): Password complexity and brute-force defenses.
   * `Control A.8.7` (Protection against malware): Sandbox payload detection.
   * `Control A.8.20` (Network security): External port hygiene and DDoS resilience.
3. **SOC 2 Type II (Security Trust Services Criteria)**:
   * `CC6.1` (Logical Access Defenses).
   * `CC6.6` (Boundary Protections & DoS Resistance).
   * `CC7.2` (Vulnerability Management & Pen-Testing).
4. **PCI-DSS 4.0**:
   * `Requirement 6` (Secure Systems and Software).
   * `Requirement 8` (Identify and Authenticate Access).
   * `Requirement 11.3` (Regular Internal/External Penetration Testing).

### 5.3 Inputs & Outputs

```mermaid
flowchart LR
    subgraph Inputs
        I1["Framework Selector (NIST / ISO / SOC 2 / PCI-DSS)"]
        I2["Audit Scope Filter (Perimeter / LAN / Cloud)"]
        I3["Vulnerability Findings from Database"]
        I4["Historical Simulation Proof Logs"]
    end
    subgraph Compliance["Dashboard 4: Compliance Engine"]
        C1["Control Crosswalk Logic"]
        C2["Readiness Scorer"]
    end
    subgraph Outputs
        O1["Framework Readiness Percentage Gauges"]
        O2["Clause-by-Clause Audit Table (Pass/Fail)"]
        O3["Non-Compliance Gap Alerts"]
        O4["Cryptographic Evidence Binder (Signed ZIP)"]
        O5["Full Compliance Audit PDF Report"]
    end
    Inputs --> Compliance --> Outputs
```

---

## 6. Dashboard 5: Remediation & SLA Governance Dashboard (`/remediation`)

### 6.1 Purpose & Target Personas
* **Audience**: CISO, IT Infrastructure Leads, DevOps, Security Engineers.
* **Objective**: Track discovered vulnerabilities, dispatch tickets to Jira/ServiceNow, monitor SLA deadlines, and automatically re-verify patches.

### 6.2 Visual Layout & The "Verify Remediation" Innovation
* **Top Metric Ribbon**: Open Backlog, In Remediation, SLA Breached (Red alert), Verified Fixed.
* **Remediation Board (Kanban / Table)**:
  * Each card displays: Finding Title, Affected Asset, CVSS Score, Assigned Team, SLA Countdown Timer.
  * **Connected Ticket Badge**: Direct link to `Jira #SEC-412` or `ServiceNow #INC08921`.
* **The "⚡ Verify Remediation" Button**:
  * An automated action button on each ticket.
  * When clicked, the backend launches an **isolated micro-simulation**:
    * If finding was an open port $\rightarrow$ it re-scans that specific IP and port.
    * If finding was a cracked SSH password $\rightarrow$ it attempts SSH login with the old credential.
  * **Result**:
    * If port is closed / login fails $\rightarrow$ Ticket auto-closes in Jira via API, finding moves to `VERIFIED_FIXED`, and the Posture Score increases immediately!
    * If exploit still works $\rightarrow$ Re-opens ticket, increments failed attempts, and alerts the developer.

### 6.3 Inputs & Outputs

```mermaid
flowchart LR
    subgraph Inputs
        I1["Jira / ServiceNow API Credentials & Webhook"]
        I2["SLA Policy Definition (Critical=7d, High=14d)"]
        I3["Discovered Vulnerabilities from Simulations"]
        I4["Operator Click on 'Verify Remediation'"]
    end
    subgraph Remediation["Dashboard 5: Remediation Engine"]
        R1["ITSM Dispatcher"]
        R2["SLA Clock Tracker"]
        R3["Automated Re-Test Runner"]
    end
    subgraph Outputs
        O1["Remediation Kanban & Table Views"]
        O2["Real-Time SLA Countdown Badges"]
        O3["Two-Way Synced Jira/ServiceNow Tickets"]
        O4["Automated Re-Test Verdict (Pass/Fail)"]
        O5["Remediation Velocity & MTTR Reports"]
    end
    Inputs --> Remediation --> Outputs
```

---

## 7. Database Architecture & Data Models (SQLAlchemy)

To replace v1 ephemeral in-memory variables and enforce strict multi-tenancy, Tier 1 is supported by these persistent database models:

```python
# v2 Database Schema: backend/app/models/ciso_models.py
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean, JSON, Enum
from datetime import datetime
from app.database import Base

class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=False)
    playbook_name = Column(String, nullable=False) # e.g., "Full Ransomware Readiness"
    initiated_by_user_id = Column(Integer, ForeignKey("users.id"))
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    overall_posture_score = Column(Float, default=100.0)
    status = Column(String, default="RUNNING") # RUNNING, COMPLETED, FAILED

class VulnerabilityFinding(Base):
    __tablename__ = "vulnerability_findings"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=False)
    simulation_id = Column(Integer, ForeignKey("simulation_runs.id"), nullable=True)
    title = Column(String, nullable=False)
    severity = Column(String, nullable=False) # CRITICAL, HIGH, MEDIUM, LOW
    cvss_score = Column(Float, default=0.0)
    mitre_technique = Column(String, nullable=False) # e.g. "T1110.001"
    affected_asset = Column(String, nullable=False) # e.g. "192.168.31.184:22"
    detected_by_siem = Column(Boolean, default=False)
    blocked_by_controls = Column(Boolean, default=False)
    
    # Remediation & ITSM Tracking
    status = Column(String, default="OPEN") # OPEN, IN_REMEDIATION, SLA_BREACHED, VERIFIED_FIXED
    ticket_provider = Column(String, nullable=True) # "JIRA", "SERVICENOW", "LINEAR"
    ticket_external_id = Column(String, nullable=True) # e.g., "SEC-412"
    sla_deadline = Column(DateTime, nullable=False)
    remediation_verified_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class ControlValidationJob(Base):
    __tablename__ = "control_validation_jobs"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=False)
    simulation_id = Column(Integer, ForeignKey("simulation_runs.id"))
    technique_id = Column(String, nullable=False)
    target_asset = Column(String, nullable=False)
    detonation_timestamp = Column(DateTime, default=datetime.utcnow)
    siem_provider = Column(String) # "DEFENDER", "CROWDSTRIKE", "SPLUNK", "WAZUH"
    siem_query_status = Column(String, default="PENDING") # PENDING, MATCH_FOUND, NO_ALERT
    siem_raw_response = Column(JSON, nullable=True)
    validation_verdict = Column(String, default="UNTESTED") # BLOCKED, DETECTED, MISSED

class ComplianceSnapshot(Base):
    __tablename__ = "compliance_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id"), nullable=False)
    framework = Column(String, nullable=False) # "NIST_CSF_2", "ISO_27001", "SOC2", "PCI_DSS"
    compliance_percentage = Column(Float, nullable=False)
    passing_controls_count = Column(Integer, default=0)
    failing_controls_count = Column(Integer, default=0)
    snapshot_date = Column(DateTime, default=datetime.utcnow)
```

---

## 8. REST API & WebSocket Specifications

### 8.1 CISO Cockpit & Executive Summary
* `GET /api/v2/ciso/executive-summary`
  * **Response**: `{ posture_score: 78.4, financial_exposure: 2400000, mttd_minutes: 4.2, mttr_days: 5.8, control_pass_rate: 81.4 }`
* `GET /api/v2/ciso/trendlines?days=90`
  * **Response**: `[ { "date": "2026-09-01", "score": 64.0 }, { "date": "2026-10-01", "score": 72.5 }, ... ]`
* `GET /api/v2/ciso/board-brief/pdf`
  * Generates 2-page publication-grade Board PDF.

### 8.2 MITRE ATT&CK Matrix & Defense Validation
* `GET /api/v2/ciso/mitre-matrix?profile=enterprise`
  * Returns 14-tactic JSON tree with techniques and status (`BLOCKED`, `DETECTED`, `MISSED`, `UNTESTED`).
* `POST /api/v2/ciso/mitre/validate-control`
  * Body: `{ "technique_id": "T1110.001", "target": "192.168.31.184:22" }`
  * Triggers background query against SIEM API.

### 8.3 Regulatory Compliance
* `GET /api/v2/ciso/compliance/{framework}` (framework: `nist`, `iso27001`, `soc2`, `pcidss`)
  * Returns breakdown of all standard clauses with pass/fail status and evidence findings.
* `GET /api/v2/ciso/compliance/{framework}/evidence-binder`
  * Streams signed ZIP archive containing Audit PDF, CSV dumps, and `manifest.sha256`.

### 8.4 Remediation & SLA Tracker
* `GET /api/v2/ciso/remediation/findings?status=OPEN`
  * Returns prioritized findings backlog with calculated SLA countdowns.
* `POST /api/v2/ciso/remediation/dispatch-ticket`
  * Body: `{ "finding_id": 92, "provider": "JIRA", "project_key": "SEC" }`
  * Creates external ticket and records external ID.
* `POST /api/v2/ciso/remediation/verify-fix/{finding_id}`
  * Launches automated micro-simulation to verify remediation and auto-close ticket upon success.

---

## 9. Implementation Roadmap & Milestones

| Milestone | Target Deliverable | Files / Components Impacted |
| :--- | :--- | :--- |
| **Phase 1** | **Database & Multi-Tenant Core** | Create `ciso_models.py`, run SQLAlchemy migrations, eliminate ephemeral in-memory state in `manager.py`. |
| **Phase 2** | **CISO Executive Cockpit (`/ciso-cockpit`)** | Build FAIR financial model, dynamic posture index, executive KPI cards, and Board PDF export. |
| **Phase 3** | **MITRE ATT&CK Matrix & Validation (`/mitre-matrix`)** | Build interactive 14-column heatmap, tag all existing simulation tools, implement SIEM webhook listener. |
| **Phase 4** | **Regulatory Compliance Scorecard (`/compliance`)** | Load NIST, ISO, SOC 2 control databases, build compliance scorecards and cryptographic evidence ZIP packager. |
| **Phase 5** | **Remediation & Auto-Verification (`/remediation`)** | Build Jira/ServiceNow webhook integration, SLA timers, and the 1-click `Verify Remediation` runner. |

