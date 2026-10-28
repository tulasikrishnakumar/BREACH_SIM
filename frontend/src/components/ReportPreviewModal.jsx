import React, { useEffect, useRef, useContext } from "react";
import { createPortal } from "react-dom";
import { X, Download, Printer, Shield, FileText, CheckCircle2, AlertTriangle, Terminal, Users, Server, Activity, Network, Box, ServerCrash, Zap } from "lucide-react";
import { AuthContext } from "../context/AuthContext";

export default function ReportPreviewModal({
  isOpen,
  onClose,
  type, // "phishing" | "sandbox" | "ddos" | "bruteforce"
  data, // campaign details / scan details / stress details
  onDownload, // callback to download PDF
}) {
  const { user } = useContext(AuthContext);
  const modalRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  if (!isOpen || !data) return null;

  // 1. Calculate stats based on report type
  let title = "";
  let threatScore = 0.0;
  let threatLevel = "LOW";
  let threatColor = "text-emerald-500 bg-emerald-500/10 border-emerald-500/20";
  let threatBorder = "border-emerald-500/30";
  let threatBg = "bg-emerald-500/5";
  let stats = [];
  let metadata = {};
  let logs = [];
  let conclusions = [];
  let recommendations = [];

  // Scoped variables we need to display in the breakdown:
  let totalTargets = 0;
  let clickPct = "0.0";
  let submitPct = "0.0";
  const statsObj = data.summaryStats || {};
  let bruteforceCracked = [];
  let bruteforceServices = [];
  let bruteforceHosts = [];
  let bruteforceTarget = "";
  let bruteforceSubnet = "";
  let bruteforceTargetedPort = null;

  // Scoped variables for DDoS Stressor:
  let ddosPacketCount = 0;
  let ddosCanHandle = true;
  let ddosStatus = "ONLINE";
  let ddosLatency = "< 25 ms";
  let ddosVerdict = "CAN HANDLE LOAD (Resilient)";
  let ddosAssessment = "";
  let ddosTargetIp = "";
  let ddosTargetPort = 80;
  let ddosAttackType = "SYN Flood";
  let ddosElapsed = 0;

  if (type === "phishing") {
    title = "PHISHING COMPLIANCE & CREDENTIAL AUDIT REPORT";
    const campaignId = data.campaignId || "N/A";
    const campaignName = data.campaignName || "Tactical Audit";
    const subject = data.subject || "Security Alert";
    const template = data.template || "Standard Phish";
    const usersList = data.users || [];

    totalTargets = usersList.length;
    const openedCount = usersList.filter(u => u.opened || u.clicked || u.submitted).length;
    const clickedCount = usersList.filter(u => u.clicked || u.submitted).length;
    const submittedCount = usersList.filter(u => u.submitted).length;

    const openPct = totalTargets ? ((openedCount / totalTargets) * 100).toFixed(1) : "0.0";
    clickPct = totalTargets ? ((clickedCount / totalTargets) * 100).toFixed(1) : "0.0";
    submitPct = totalTargets ? ((submittedCount / totalTargets) * 100).toFixed(1) : "0.0";

    // Calculate overall Security Score (out of 100) instead of threat level
    let deductions = 0.0;

    const totalTargetsVal = totalTargets;
    const submitPctVal = parseFloat(submitPct);
    const clickPctVal = parseFloat(clickPct);

    // 1. Phishing impact (up to 40 points)
    if (totalTargetsVal > 0) {
      deductions += (submitPctVal * 0.3);
      deductions += (clickPctVal * 0.1);
    }

    // 2. Bruteforce impact (up to 20 points)
    const bfCount = statsObj.bruteforce_events || 0;
    const bfLogs = statsObj.live_logs || [];
    const bfCompromised = bfLogs.some(log => log.includes("[CRITICAL] Credentials found!"));
    if (bfCompromised) {
      deductions += 15.0;
    } else {
      deductions += Math.min(bfCount * 0.2, 5.0);
    }

    // 3. Sandbox impact (up to 20 points)
    const sbCount = statsObj.sandbox_events || 0;
    deductions += Math.min(sbCount * 4.0, 20.0);

    // 4. DDoS impact (up to 10 points)
    const ddosCount = statsObj.ddos_packets || 0;
    if (ddosCount > 0) {
      deductions += Math.min(ddosCount / 50000.0, 10.0);
    }

    // 5. Scanner impact (up to 10 points)
    const scCount = statsObj.scanner_events || 0;
    deductions += Math.min(scCount * 2.0, 10.0);

    threatScore = Math.max(100.0 - deductions, 0.0).toFixed(1);

    if (threatScore >= 85) {
      threatLevel = "EXCELLENT";
      threatColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      threatBorder = "border-emerald-500/30";
      threatBg = "bg-emerald-500/5";
    } else if (threatScore >= 70) {
      threatLevel = "GOOD";
      threatColor = "text-blue-400 bg-blue-500/10 border-blue-500/20";
      threatBorder = "border-blue-500/30";
      threatBg = "bg-blue-500/5";
    } else if (threatScore >= 50) {
      threatLevel = "FAIR";
      threatColor = "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
      threatBorder = "border-yellow-500/30";
      threatBg = "bg-yellow-500/5";
    } else if (threatScore >= 30) {
      threatLevel = "POOR";
      threatColor = "text-orange-400 bg-orange-500/10 border-orange-500/20";
      threatBorder = "border-orange-500/30";
      threatBg = "bg-orange-500/5";
    } else {
      threatLevel = "CRITICAL";
      threatColor = "text-red-400 bg-red-500/10 border-red-500/20";
      threatBorder = "border-red-500/30";
      threatBg = "bg-red-500/5";
    }

    const isAll = campaignId === "all";
    const isMulti = String(campaignId).includes(",");

    metadata = {
      "Campaign ID": isAll ? "ALL CAMPAIGNS" : isMulti ? "MULTIPLE CAMPAIGNS" : `#${campaignId}`,
      "Campaign Name": isAll ? "All Previous Campaigns" : isMulti ? "Selected Campaigns" : campaignName,
      "Email Subject": isAll ? "Multiple Subjects" : isMulti ? "Multiple Subjects" : subject,
      "Email Template": isAll ? "MULTIPLE TEMPLATES" : isMulti ? "MULTIPLE TEMPLATES" : template.toUpperCase(),
      "Target Organization": "Internal Directory",
      "Timestamp": new Date().toLocaleString(),
    };

    stats = [
      { label: "Total Targets Engaged", value: totalTargets, icon: <Users size={16} className="text-blue-400" /> },
      { label: "Email Open Rate", value: `${openPct}%`, icon: <Activity size={16} className="text-amber-400" /> },
      { label: "Click-Through Rate", value: `${clickPct}%`, icon: <Activity size={16} className="text-orange-400" /> },
      { label: "Credential Harvest Rate", value: `${submitPct}%`, icon: <Shield size={16} className="text-red-400" /> },
    ];

    logs = usersList.map(u => ({
      col1: u.email,
      col2: u.submitted ? "SUBMITTED" : u.clicked ? "CLICKED" : u.opened ? "OPENED" : "SENT",
      col3: u.password ? `CAPTURED (${u.password})` : "None Captured",
      col4: u.ip || "N/A",
      col5: u.time || "Real-time stream",
      isCompromised: u.submitted,
    }));

    conclusions = [];
    recommendations = [];

    if (openedCount > 0) {
      conclusions.push("Inbound Security Gateway Bypass: Phishing emails bypassed email gateway scanners, indicating weak SPF/DKIM validation or outdated signature filters on the organization's mail server.");
      recommendations.push("Harden Mail Verification Protocols: Set strict DMARC policy (p=reject) and implement robust SPF and DKIM keys to defend against domain spoofing.");
    } else {
      conclusions.push("No Email Open Events: Simulated phishing emails did not record any opens. The emails may have been blocked by the gateway or ignored by users.");
      recommendations.push("Monitor Gateway Logs: Analyze email gateway records to verify if simulation emails were quarantined or rejected by local spam filters.");
    }

    if (clickedCount > 0) {
      conclusions.push("Target Link Susceptibility: Multiple employees clicked links within the email template, indicating vulnerability to social engineering themes.");
      recommendations.push("Targeted Phishing Training: Conduct focused social engineering simulation training sessions for employees who interacted with audit links.");
    }

    if (submittedCount > 0) {
      conclusions.push(`Credential Exfiltration Detected: ${submittedCount} target account(s) submitted passwords in plain text during the audit simulation.`);
      recommendations.push("Implement WebAuthn / FIDO2 Authentication: Transition to passwordless credentials or hardware keys (like YubiKeys) to make stolen password strings entirely useless.");
    } else if (openedCount > 0) {
      conclusions.push("Zero Credentials Harvested: No password submissions were recorded despite email engagement, indicating baseline caution among target recipients.");
      recommendations.push("Enforce Password Managers: Continue encouraging password manager auto-fill configurations to prevent typing passwords on unknown forms.");
    }
  } else if (type === "sandbox") {
    title = "MALWARE SANDBOX BEHAVIORAL ANALYSIS REPORT";
    const filename = data.selectedFile?.name || "SuspiciousPayload.exe";
    const environment = data.selectedOS || "w10x64_office";
    const fileLogs = data.logs || [];

    const sha256Log = fileLogs.find(l => l.includes("[STATIC] SHA256:"));
    const md5Log = fileLogs.find(l => l.includes("[STATIC] MD5:"));
    const sha256 = sha256Log ? sha256Log.replace(/^.*\[STATIC\]\s*SHA256:\s*/i, "").trim() : null;
    const md5 = md5Log ? md5Log.replace(/^.*\[STATIC\]\s*MD5:\s*/i, "").trim() : null;

    // Analyze logs for risk indicators
    const logStr = fileLogs.join("\n").toLowerCase();
    const hasCritical = logStr.includes("inject") || logStr.includes("bypass") || logStr.includes("exploit") || logStr.includes("malicious") || logStr.includes("[critical]");
    const hasHigh = logStr.includes("registry") || logStr.includes("network") || logStr.includes("create") || logStr.includes("write") || logStr.includes("suspicious");

    if (hasCritical) {
      threatScore = 9.4;
      threatLevel = "CRITICAL";
      threatColor = "text-red-400 bg-red-500/10 border-red-500/20";
      threatBorder = "border-red-500/30";
      threatBg = "bg-red-500/5";
    } else if (hasHigh) {
      threatScore = 7.2;
      threatLevel = "HIGH";
      threatColor = "text-orange-400 bg-orange-500/10 border-orange-500/20";
      threatBorder = "border-orange-500/30";
      threatBg = "bg-orange-500/5";
    } else if (fileLogs.length > 0) {
      threatScore = 4.8;
      threatLevel = "MEDIUM";
      threatColor = "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
      threatBorder = "border-yellow-500/30";
      threatBg = "bg-yellow-500/5";
    } else {
      threatScore = 1.2;
      threatLevel = "LOW";
      threatColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      threatBorder = "border-emerald-500/30";
      threatBg = "bg-emerald-500/5";
    }

    metadata = {
      "Target File": filename,
      "Sandbox OS Profile": environment,
      "Total Execution Steps": fileLogs.length,
      "File Hash (SHA256)": sha256 || "Dynamic digest active",
      "File Hash (MD5)": md5 || "Dynamic digest active",
      "Detonation Engine": "CrowdStrike Falcon (Hybrid Analysis) + VirusTotal v3",
      "Analysis Timestamp": new Date().toLocaleString(),
    };

    stats = [
      { label: "Target Profile", value: environment, icon: <Server size={16} className="text-blue-400" /> },
      { label: "Log Events Captured", value: fileLogs.length, icon: <Terminal size={16} className="text-amber-400" /> },
      { label: "Vulnerability Threat Rating", value: threatScore, icon: <Shield size={16} className="text-red-400" /> },
    ];

    logs = fileLogs.map((log, index) => {
      let isRisk = log.includes("[CRITICAL]") || log.includes("[ALERT]") || log.includes("[EVASION]") || log.toLowerCase().includes("malicious");
      const match = log.match(/^\[([^\]]+)\]\s*(.*)$/);
      const module = match ? match[1] : (log.includes(" → ") ? log.split(" → ")[0] : "SYSTEM");
      const details = match ? match[2] : (log.includes(" → ") ? log.split(" → ")[1] : log);
      return {
        col1: `Step ${index + 1}`,
        col2: module,
        col3: details,
        col4: log.includes("[CLOUD") ? "Falcon Cloud Sandbox" : "Local Hypervisor",
        col5: new Date().toLocaleTimeString(),
        isCompromised: isRisk,
      };
    });

    conclusions = [];
    recommendations = [];

    if (hasCritical) {
      conclusions.push("High Risk Behaviors Flagged: The analyzed file triggered critical security flags for evasion tactics or potential system manipulation.");
      recommendations.push("Block and Quarantine Hash: Extract the binary file checksum and add it to EDR and endpoint blocklists across all user workstations.");
    } else if (hasHigh) {
      conclusions.push("Suspicious Host Activity: The analyzed file performed registry hooks, wrote files, or initialized network packets.");
      recommendations.push("Monitor Network Indicators: Track C2 communication logs or remote target IP addresses mapped in the execution trace.");
    } else if (fileLogs.length > 0) {
      conclusions.push("Standard Execution Sequence: The file executed standard processes without triggering critical behavioral alerts.");
      recommendations.push("Routine Payload Check: Keep tracking file heuristics and perform static analysis on any updates to this package.");
    } else {
      conclusions.push("No Behavioral Heuristics: No process execution steps or system logs were captured during the sandbox run.");
      recommendations.push("Validate Sandbox VM Setup: Verify sandbox initialization parameters and guest agent execution states.");
    }
  } else if (type === "ddos") {
    title = "NETWORK STRESSOR & DDOS RESILIENCE REPORT";
    const targetUrl = data.url || "N/A";
    const targetIp = data.targetIp || "Resolving...";
    const targetPort = data.port || 80;
    const attackType = data.attackType || "SYN Flood";
    const threads = data.threads || 1;
    const packetCount = data.packetCount || 0;
    const elapsed = data.elapsed || 60;
    const resilience = data.resilience || null;

    ddosPacketCount = packetCount;
    ddosTargetIp = targetIp;
    ddosTargetPort = targetPort;
    ddosAttackType = attackType;
    ddosElapsed = elapsed;

    // Resilience evaluation: determine whether target can handle it or not
    if (resilience) {
      ddosCanHandle = resilience.can_handle !== false;
      ddosStatus = resilience.status || (ddosCanHandle ? "ONLINE & RESPONSIVE" : "UNRESPONSIVE");
      ddosLatency = resilience.latency_ms !== null && resilience.latency_ms !== undefined ? `${resilience.latency_ms} ms` : (ddosCanHandle ? "< 25 ms" : "Connection Timed Out");
      ddosVerdict = resilience.verdict || (ddosCanHandle ? "CAN HANDLE LOAD (Resilient)" : "CANNOT HANDLE LOAD (Overwhelmed)");
      ddosAssessment = resilience.assessment || (ddosCanHandle ? "Target system absorbed volumetric packet flow without service interruption." : "Target system dropped connections or became unresponsive under stress.");
    } else {
      ddosCanHandle = true;
      ddosStatus = "ONLINE";
      ddosLatency = "< 25 ms";
      ddosVerdict = "CAN HANDLE LOAD (Resilient)";
      ddosAssessment = `Target host ${targetIp}:${targetPort} absorbed volumetric packet surge (${packetCount.toLocaleString()} pkts) without critical interruption.`;
    }

    if (ddosCanHandle) {
      threatScore = 94.0;
      threatLevel = "RESILIENT (HANDLED)";
      threatColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      threatBorder = "border-emerald-500/30";
      threatBg = "bg-emerald-500/5";
    } else {
      threatScore = 22.0;
      threatLevel = "OVERWHELMED (CANNOT HANDLE)";
      threatColor = "text-red-400 bg-red-500/10 border-red-500/20";
      threatBorder = "border-red-500/30";
      threatBg = "bg-red-500/5";
    }

    metadata = {
      "Target Host / URL": targetUrl,
      "Target IP & Port": `${targetIp}:${targetPort}`,
      "Attack Vector": attackType,
      "Active Threads": `${threads} Thread(s)`,
      "Execution Duration": `${elapsed}s`,
      "Handling Verdict": ddosCanHandle ? "CAN HANDLE LOAD (Resilient)" : "CANNOT HANDLE LOAD (Overwhelmed)",
      "Stressor Timestamp": new Date().toLocaleString(),
    };

    stats = [
      { label: "Target Vector", value: `${attackType} (Port ${targetPort})`, icon: <Server size={16} className="text-blue-400" /> },
      { label: "Total Packets Sent", value: packetCount.toLocaleString(), icon: <Activity size={16} className="text-orange-400" /> },
      { label: "Observed Latency", value: ddosLatency, icon: <Terminal size={16} className="text-amber-400" /> },
      { label: "Stress Duration", value: `${elapsed}s`, icon: <Shield size={16} className="text-emerald-400" /> },
      { label: "Target Availability", value: ddosStatus, icon: <Server size={16} className="text-purple-400" /> },
      { label: "Handling Capacity", value: ddosCanHandle ? "CAN HANDLE" : "CANNOT HANDLE", icon: <CheckCircle2 size={16} className={ddosCanHandle ? "text-emerald-400" : "text-red-400"} /> },
    ];

    // OMIT raw packet stream logs table (user did not require all individual packet traces)
    logs = [];

    conclusions = [];
    recommendations = [];

    if (ddosCanHandle) {
      conclusions.push(`Volumetric Absorption Confirmed: The target system successfully absorbed all ${packetCount.toLocaleString()} ${attackType} packets while maintaining responsiveness.`);
      conclusions.push(`Stable Round-Trip Latency: Target socket connections responded within normal parameters (${ddosLatency}), showing healthy socket buffer capacity.`);
      recommendations.push("Maintain Edge Rate-Limiting: Continue enforcing connection thresholds and keep SYN cookie protection enabled (net.ipv4.tcp_syncookies = 1).");
      recommendations.push("Periodic Stress Audits: Schedule monthly volumetric stress tests to verify infrastructure capacity as user traffic scales.");
    } else {
      conclusions.push(`Service Exhaustion Achieved: Target system failed availability checks under the ${packetCount.toLocaleString()} ${attackType} packet load.`);
      conclusions.push(`Socket Starvation / Dropped Connections: Target became unresponsive or dropped TCP connection handshakes during volumetric surge.`);
      recommendations.push("Deploy Anycast Edge Scrubbing: Put target origin behind Cloudflare or AWS Shield to absorb L3/L4 volumetric floods before packets touch the server.");
      recommendations.push("Harden TCP Stack: Enable SYN cookies (sysctl net.ipv4.tcp_syncookies=1), increase tcp_max_syn_backlog, and configure Nginx limit_conn.");
    }
  } else if (type === "bruteforce") {
    title = "SUBNET DISCOVERY, PORT AUDIT & BREACH REPORT";
    const targetRange = data.targetRange || "N/A";
    const selectedIface = data.selectedIface || "N/A";
    const liveHosts = data.liveHosts || [];
    const lockedTarget = data.lockedTarget || "N/A";
    const auditServices = data.auditData?.services || [];
    const targetedPort = data.targetedPort || null;
    const crackedCredentials = [...(data.crackedCredentials || [])];

    // Also parse any cracked logs if not already captured in crackedCredentials
    (data.attackLogs || []).concat(data.positiveLogs || []).forEach(log => {
      const match = log.match(/\[!\]\s*SUCCESS:\s*([^:]+):(\S+)\s+CRACKED\s+ON\s+(\S+)/i);
      if (match) {
        if (!crackedCredentials.some(c => c.user === match[1] && c.pass === match[2])) {
          crackedCredentials.push({
            user: match[1],
            pass: match[2],
            ip: match[3],
            port: targetedPort || 22,
            proto: "SSH",
            status: "SUCCESS",
            timestamp: new Date().toLocaleTimeString()
          });
        }
      }
    });

    const hasSuccess = crackedCredentials.length > 0;
    bruteforceCracked = crackedCredentials;
    bruteforceServices = auditServices;
    bruteforceHosts = liveHosts;
    bruteforceTarget = lockedTarget;
    bruteforceSubnet = targetRange;
    bruteforceTargetedPort = targetedPort;

    if (hasSuccess) {
      threatScore = 9.8;
      threatLevel = "CRITICAL";
      threatColor = "text-red-400 bg-red-500/10 border-red-500/20";
      threatBorder = "border-red-500/30";
      threatBg = "bg-red-500/5";
    } else if (auditServices.length > 0) {
      threatScore = 6.5;
      threatLevel = "HIGH";
      threatColor = "text-orange-400 bg-orange-500/10 border-orange-500/20";
      threatBorder = "border-orange-500/30";
      threatBg = "bg-orange-500/5";
    } else if (liveHosts.length > 0) {
      threatScore = 4.5;
      threatLevel = "MEDIUM";
      threatColor = "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
      threatBorder = "border-yellow-500/30";
      threatBg = "bg-yellow-500/5";
    } else {
      threatScore = 1.0;
      threatLevel = "LOW";
      threatColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      threatBorder = "border-emerald-500/30";
      threatBg = "bg-emerald-500/5";
    }

    const targetedPortDisplay = targetedPort 
      ? `Port ${targetedPort} (${auditServices.find(s => s.port === targetedPort)?.name || "Service"})` 
      : (crackedCredentials[0]?.port ? `Port ${crackedCredentials[0].port}` : "Audit Scanned");

    const breachStatusDisplay = crackedCredentials.length > 0 
      ? `${crackedCredentials.length} Credentials Breached (${crackedCredentials.map(c => `${c.user}:${c.pass}`).join(", ")})` 
      : "No Active Credentials Compromised";

    metadata = {
      "Target Network Subnet": targetRange,
      "Active Network Interface": selectedIface,
      "Hosts Up (Discovered)": `${liveHosts.length} active hosts`,
      "Targeted Host IP": lockedTarget !== "N/A" ? lockedTarget : "None Locked",
      "Done Scan Port Audit": `${auditServices.length} open ports detected`,
      "Targeted Attack Port": targetedPortDisplay,
      "Breach Findings": breachStatusDisplay,
      "Audit Timestamp": new Date().toLocaleString(),
    };

    stats = [
      { label: "Target Subnet", value: targetRange, icon: <Network size={16} className="text-blue-400" /> },
      { label: "Hosts Up", value: `${liveHosts.length} Active`, icon: <Server size={16} className="text-cyan-400" /> },
      { label: "Targeted IP", value: lockedTarget !== "N/A" ? lockedTarget : "None", icon: <Server size={16} className="text-amber-400" /> },
      { label: "Open Ports (Scan)", value: `${auditServices.length} Ports`, icon: <Activity size={16} className="text-purple-400" /> },
      { label: "Targeted Port", value: targetedPort ? `Port ${targetedPort}` : (crackedCredentials[0]?.port ? `Port ${crackedCredentials[0].port}` : "Audit"), icon: <Terminal size={16} className="text-orange-400" /> },
      { label: "Breach Findings", value: crackedCredentials.length > 0 ? `${crackedCredentials.length} Compromised` : "0 Breached", icon: <Shield size={16} className="text-red-400" /> },
    ];

    // Table Records: Positive and verified findings only - NO trial spam of candidate passwords!
    // 1. Targeted Port & Breach Findings (Highest priority)
    const findingLogs = crackedCredentials.map((c, idx) => ({
      col1: `Port ${c.port || targetedPort || 22} (${c.proto || "SSH"})`,
      col2: "VERIFIED BREACH",
      col3: `CRACKED CREDENTIALS: User: '${c.user}' | Password: '${c.pass}' on Target ${c.ip || lockedTarget}`,
      col4: `${c.ip || lockedTarget}:${c.port || targetedPort || 22}`,
      col5: c.timestamp || new Date().toLocaleTimeString(),
      isCompromised: true,
    }));

    if (findingLogs.length === 0 && targetedPort) {
      findingLogs.push({
        col1: `Port ${targetedPort}`,
        col2: "PORT AUDITED",
        col3: `Credential audit sweep completed. No plaintext dictionary match found.`,
        col4: `${lockedTarget}:${targetedPort}`,
        col5: new Date().toLocaleTimeString(),
        isCompromised: false,
      });
    }

    // 2. Open Ports Discovered in Done Scan
    const serviceLogs = auditServices.map(s => ({
      col1: `Port ${s.port}`,
      col2: s.risk === "HIGH" ? "HIGH RISK PORT" : "OPEN SERVICE",
      col3: `${s.name || "SERVICE"} (${s.version || "Active"}) | Banner: ${s.banner || "Responding"}`,
      col4: lockedTarget,
      col5: new Date().toLocaleTimeString(),
      isCompromised: s.risk === "HIGH",
    }));

    // 3. Discovered Network Hosts Up
    const hostLogs = liveHosts.map((h, idx) => ({
      col1: h.ip,
      col2: `${h.device_type || "HOST"} UP`,
      col3: `${h.hostname || "host"} • Hardware: ${h.vendor || "Generic Hardware"} (MAC: ${h.mac || "N/A"})`,
      col4: targetRange,
      col5: new Date().toLocaleTimeString(),
      isCompromised: false,
    }));

    // Absolutely NO trial logs of candidate usernames/passwords!
    logs = [...findingLogs, ...serviceLogs, ...hostLogs];

    conclusions = [];
    recommendations = [];

    if (crackedCredentials.length > 0) {
      const credSummary = crackedCredentials.map(c => `'${c.user}:${c.pass}' on Port ${c.port || 22}`).join(', ');
      conclusions.push(`Critical Credential Breach on Targeted Port: Dictionary burst successfully recovered valid plaintext credentials (${credSummary}) on target ${lockedTarget}.`);
      recommendations.push("Immediate Remediation: Rotate compromised passwords immediately, enforce strong multi-factor authentication (MFA), and disable password authentication in favor of cryptographic keys.");
    }
    if (auditServices.length > 0) {
      conclusions.push(`Port Audit Findings: Target host ${lockedTarget} has ${auditServices.length} open network ports mapped in the done scan.`);
      recommendations.push("Harden Host Firewall & Close Unused Services: Restrict access to administrative management ports (SSH, RDP, SMB, Database) using subnet firewall ACLs.");
    }
    if (liveHosts.length > 0) {
      conclusions.push(`Subnet Reconnaissance: Discovered ${liveHosts.length} live responsive hosts on network ${targetRange}.`);
      recommendations.push("Subnet Segmentation: Implement 802.1Q VLANs and network access control (NAC) to segregate critical servers from user workstations.");
    }
  } else if (type === "unified") {
    title = "COMPREHENSIVE AUDIT & THREAT REPORT";
    const phishingData = data.phishing || { sent: 0, opened: 0, clicked: 0, submitted: 0 };
    const bruteforceData = data.bruteforce || { attempts: 0, breaches: 0, hostsCount: 0 };
    const sandboxData = data.sandbox || { total: 0, critical: 0 };
    const ddosData = data.ddos || { packets: 0, type: "None", elapsed: 0 };
    
    // Security score is passed directly in data.securityScore
    threatScore = data.securityScore !== undefined ? parseFloat(data.securityScore).toFixed(1) : 100.0;

    if (threatScore >= 85) {
      threatLevel = "EXCELLENT";
      threatColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      threatBorder = "border-emerald-500/30";
      threatBg = "bg-emerald-500/5";
    } else if (threatScore >= 70) {
      threatLevel = "GOOD";
      threatColor = "text-blue-400 bg-blue-500/10 border-blue-500/20";
      threatBorder = "border-blue-500/30";
      threatBg = "bg-blue-500/5";
    } else if (threatScore >= 50) {
      threatLevel = "FAIR";
      threatColor = "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
      threatBorder = "border-yellow-500/30";
      threatBg = "bg-yellow-500/5";
    } else if (threatScore >= 30) {
      threatLevel = "POOR";
      threatColor = "text-orange-400 bg-orange-500/10 border-orange-500/20";
      threatBorder = "border-orange-500/30";
      threatBg = "bg-orange-500/5";
    } else {
      threatLevel = "CRITICAL";
      threatColor = "text-red-400 bg-red-500/10 border-red-500/20";
      threatBorder = "border-red-500/30";
      threatBg = "bg-red-500/5";
    }

    metadata = {
      "Target Organization": "Internal Active Directory",
      "Total Active Modules": "4 Simulation Suites",
      "Unified Threat Rating": `${((100 - threatScore)/10).toFixed(1)} / 10.0 (CVSS Equivalent)`,
      "Overall Security Score": `${threatScore}% (Healthy Base)`,
      "Capture Timeline Range": "Real-Time Operations Command Log",
      "Timestamp": new Date().toLocaleString(),
    };

    stats = [
      { label: "Overall Security Score", value: `${threatScore}%`, icon: <Shield size={16} className="text-emerald-400" /> },
      { label: "Phishing Harvests", value: phishingData.submitted, icon: <Users size={16} className="text-blue-400" /> },
      { label: "Sandbox Events", value: sandboxData.total, icon: <Box size={16} className="text-purple-400" /> },
      { label: "DDoS Stress Load", value: ddosData.packets.toLocaleString(), icon: <Activity size={16} className="text-orange-400" /> },
    ];

    logs = (data.liveLogs || []).map((log, index) => {
      let moduleName = "SYSTEM";
      if (log.includes('[PHISHING]')) moduleName = "PHISHING";
      else if (log.includes('[BRUTEFORCE]')) moduleName = "BRUTEFORCE";
      else if (log.includes('[SANDBOX]')) moduleName = "SANDBOX";
      else if (log.includes('[DDOS]')) moduleName = "DDOS";
      else if (log.includes('[PORT_SCAN]')) moduleName = "PORT_SCAN";

      return {
        col1: `Event ${index + 1}`,
        col2: moduleName,
        col3: log,
        col4: "Command Center HUD",
        col5: new Date().toLocaleTimeString(),
        isCompromised: log.includes("[CRITICAL]") || log.includes("[!") || log.includes("SUCCESS"),
      };
    });

    conclusions = [
      "Unified Tactical Assessment Compiled: Real-time simulation activities were audited across all attack vectors.",
      `Phishing Vulnerability: Target organization has a CTR click rate indicating susceptibilities to targeted social engineering.`
    ];
    recommendations = [
      "Deploy Edge Mitigation Blocks: Establish web application firewalls and host rate limit thresholds.",
      "Conduct Phishing Training: Run interactive educational sessions for compromised target mail addresses."
    ];
  }

  const handlePrint = () => {
    const originalTitle = document.title;
    
    // Construct dynamic filename title
    const companyName = (user?.name || "audit").replace(/\s+/g, "_").toLowerCase();
    const cleanTitle = `roblocksec_${type}_${companyName}_report`;
    
    document.title = cleanTitle;
    window.print();
    
    // Restore original title after a short timeout
    setTimeout(() => {
      document.title = originalTitle;
    }, 1000);
  };

  return createPortal(
    /* Backdrop overlay */
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 md:p-6 print-modal-backdrop"
      style={{ backgroundColor: "rgba(3, 7, 18, 0.8)", backdropFilter: "blur(6px)" }}
      onClick={onClose}
    >
      {/* Custom Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;700&family=Plus+Jakarta+Sans:wght@300;400;500;700;800&display=swap');
        
        /* Apply screen styling overlay to the preview sheet wrapper */
        .print-wrapper {
          font-family: 'Plus Jakarta Sans', sans-serif !important;
          background-color: #ffffff !important;
          color: #334155 !important;
          border: 1px solid #e2e8f0 !important;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08) !important;
        }
        
        .print-wrapper h1,
        .print-wrapper h2,
        .print-wrapper h3,
        .print-wrapper h4,
        .print-wrapper h5 {
          font-family: 'Plus Jakarta Sans', sans-serif !important;
          color: #0f172a !important;
          font-weight: 750 !important;
        }
        
        .print-wrapper p,
        .print-wrapper span {
          color: #475569 !important;
        }

        .print-wrapper .font-mono {
          font-family: 'Times New Roman', Times, Georgia, serif !important;
        }
        
        /* Grid cards & panels styling */
        .print-wrapper .bg-slate-50,
        .print-wrapper .bg-slate-50\\/50,
        .print-wrapper .bg-slate-100 {
          background-color: #f8fafc !important;
          border: 1px solid #e2e8f0 !important;
        }
        
        .print-wrapper .bg-white {
          background-color: #ffffff !important;
          border: 1px solid #e2e8f0 !important;
        }

        .print-wrapper .text-slate-850,
        .print-wrapper .text-slate-800 {
          color: #1e293b !important;
        }
        .print-wrapper .text-slate-900,
        .print-wrapper .text-slate-955,
        .print-wrapper .text-slate-950 {
          color: #0f172a !important;
        }

        /* Metric cards stats value */
        .print-wrapper .text-slate-955.font-mono {
          color: #0284c7 !important;
        }

        /* Border colors */
        .print-wrapper .border-slate-200,
        .print-wrapper .border-slate-100,
        .print-wrapper .border-slate-150 {
          border-color: #e2e8f0 !important;
        }

        /* Tables override */
        .print-wrapper table {
          border-collapse: collapse !important;
        }
        .print-wrapper th {
          background-color: #f1f5f9 !important;
          color: #0369a1 !important;
          font-family: 'Times New Roman', Times, Georgia, serif !important;
          font-size: 8.5px !important;
          border-bottom: 1px solid #cbd5e1 !important;
        }
        .print-wrapper td {
          font-family: 'Times New Roman', Times, Georgia, serif !important;
          color: #334155 !important;
          border-bottom: 1px solid #f1f5f9 !important;
        }
        .print-wrapper tr:hover {
          background-color: #f8fafc !important;
        }
        
        /* Barcode clearances block */
        .print-wrapper .bg-slate-900 {
          background-color: #0f172a !important;
          border: 1px solid #e2e8f0 !important;
        }
        
        /* Alert states tags */
        .print-wrapper .bg-red-50 {
          background-color: rgba(239, 68, 68, 0.04) !important;
          color: #dc2626 !important;
          border: 1px solid rgba(239, 68, 68, 0.1) !important;
        }
        .print-wrapper .bg-orange-50 {
          background-color: rgba(249, 115, 22, 0.04) !important;
          color: #ea580c !important;
          border: 1px solid rgba(249, 115, 22, 0.1) !important;
        }
        .print-wrapper .bg-amber-50 {
          background-color: rgba(245, 158, 11, 0.04) !important;
          color: #d97706 !important;
          border: 1px solid rgba(245, 158, 11, 0.1) !important;
        }
        .print-wrapper .bg-blue-50 {
          background-color: rgba(59, 130, 246, 0.04) !important;
          color: #2563eb !important;
          border: 1px solid rgba(59, 130, 246, 0.1) !important;
        }
        .print-wrapper .bg-emerald-50 {
          background-color: rgba(16, 185, 129, 0.04) !important;
          color: #059669 !important;
          border: 1px solid rgba(16, 185, 129, 0.1) !important;
        }
        
        .print-wrapper svg.text-slate-200 {
          color: #e2e8f0 !important;
        }
        
        /* 🖨️ MEDIA PRINT OVERRIDES (Forces clean white ink-saving layout when printed/saved) */
        @media print {
          #root {
            display: none !important;
          }
          body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .print-modal-backdrop,
          .print-modal-container,
          .print-scroll-container {
            position: static !important;
            display: block !important;
            width: 100% !important;
            height: auto !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            backdrop-filter: none !important;
            box-shadow: none !important;
            border: none !important;
            overflow: visible !important;
          }
          .print-wrapper {
            position: relative !important;
            box-sizing: border-box !important;
            width: 100% !important;
            max-width: 100% !important;
            left: 0 !important;
            top: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif !important;
          }
          .print-wrapper h1,
          .print-wrapper h2,
          .print-wrapper h3,
          .print-wrapper h4,
          .print-wrapper h5,
          .print-wrapper p,
          .print-wrapper span,
          .print-wrapper td,
          .print-wrapper th {
            color: #0f172a !important;
          }
          .print-wrapper p.text-slate-400,
          .print-wrapper span.text-slate-400,
          .print-wrapper span.text-slate-500,
          .print-wrapper td.text-slate-400 {
            color: #475569 !important;
          }
          .print-wrapper table,
          .print-wrapper th,
          .print-wrapper td,
          .print-wrapper div,
          .print-wrapper border {
            border-color: #cbd5e1 !important;
          }
          .print-wrapper th {
            background-color: #f1f5f9 !important;
            color: #0f172a !important;
          }
          .print-wrapper .bg-white\\/5 {
            background-color: #f8fafc !important;
            border-color: #cbd5e1 !important;
          }
          .print-wrapper .bg-slate-50,
          .print-wrapper .bg-slate-50\\/50,
          .print-wrapper .bg-slate-100 {
            background-color: #f8fafc !important;
            border-color: #e2e8f0 !important;
          }
          .print-wrapper .bg-white {
            background-color: #ffffff !important;
            border-color: #cbd5e1 !important;
          }
          .print-wrapper .bg-slate-900 {
            background-color: #0f172a !important;
            color: #ffffff !important;
          }
          .print-wrapper svg.text-slate-200 {
            color: #e2e8f0 !important;
          }
          .no-print {
            display: none !important;
            visibility: hidden !important;
          }
          .print-wrapper div {
            max-height: none !important;
            overflow: visible !important;
          }
          .print-wrapper table {
            page-break-inside: auto !important;
          }
          .print-wrapper tr {
            page-break-inside: avoid !important;
            page-break-after: auto !important;
          }
          .print-wrapper thead {
            display: table-header-group !important;
          }
          @page {
            size: A4 portrait;
            margin: 15mm !important;
          }
        }
      ` }} />

      {/* Modal Container Card */}
      <div
        className="relative w-full max-w-5xl h-[90vh] flex flex-col rounded-lg border overflow-hidden shadow-2xl print-modal-container"
        style={{
          background: "#080C14",
          borderColor: "rgba(255, 255, 255, 0.08)",
          boxShadow: "0 0 40px rgba(56, 130, 246, 0.08), 0 20px 50px rgba(0,0,0,0.8)",
          animation: "confirmModalIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) both",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fututistic Grid design lines */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.005)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.005)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none"></div>

        {/* Header Action Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-[#0c1220] select-none shrink-0 no-print">
          <div className="flex items-center gap-2.5">
            <FileText size={18} className="text-blue-500 animate-pulse" />
            <div>
              <span className="text-[10px] font-bold font-mono tracking-widest uppercase text-slate-500">
                Audit Report Center
              </span>
              <h2 className="text-sm font-bold text-slate-200">
                Interactive Report Preview
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onDownload}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Download size={14} /> Download PDF
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-[var(--bg-elevated)] hover:bg-slate-800 text-slate-300 text-xs font-bold px-3 py-1.5 rounded border border-white/5 transition-all cursor-pointer active:scale-95"
            >
              <Printer size={14} /> Print
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded transition-all cursor-pointer"
              title="Close Preview"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Report Content Area */}
        <div className="flex-1 overflow-y-auto p-8 font-sans text-slate-300 relative select-text print:p-0 print:bg-white print:text-black print-scroll-container">
          
          {/* A4 Styled Sheet Wrapper */}
          <div className="w-[210mm] min-h-[297mm] max-w-full mx-auto bg-white border border-slate-200 p-[15mm] rounded shadow-2xl relative print:border-none print:shadow-none print:bg-white print:text-black print-wrapper print-card-content">
            
            {/* Watermark logo repeating on all pages (only visible in browser printing) */}
            <div className="hidden print:flex fixed inset-0 items-center justify-center pointer-events-none select-none" style={{ zIndex: -1 }}>
              <img 
                src="/logo.png" 
                alt="Watermark" 
                className="w-[280px] h-[280px] object-contain" 
                style={{
                  opacity: 0.035,
                  transform: "rotate(-30deg)"
                }} 
              />
            </div>

            {/* Header Identity strip */}
            <div className="flex justify-between items-center border-b-2 border-blue-500 pb-5 mb-8 select-none font-mono">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="ROBLOCKSEC" className="h-9 w-auto object-contain shrink-0" />
                <p className="text-[10px] font-bold text-slate-500 tracking-wider">
                  SECURE TACTICAL CONTROL CENTER // AUDIT LOG
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold tracking-widest text-slate-650 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded">
                  DOC-REF: BS-{type.toUpperCase()}-{Math.floor(1000 + Math.random() * 9000)}
                </span>
              </div>
            </div>

            {/* Document Title */}
            <div className="mb-6 border-l-4 border-blue-600 pl-4 py-1">
              <h1 className="text-xl md:text-2xl font-black text-slate-950 tracking-tight uppercase leading-none font-sans">
                {title}
              </h1>
              <p className="text-[9px] text-slate-500 font-mono mt-1.5 tracking-wider">
                REAL-TIME THREAT DETONATION LOGS // SEC-OPS COMPLIANCE REPORT
              </p>
            </div>

            {/* Risk Assessment Box */}
            <div className="grid grid-cols-1 md:grid-cols-12 border border-slate-200 rounded-lg overflow-hidden mb-6 shadow-sm bg-slate-50/50">
              <div className={`md:col-span-8 p-5 border-b md:border-b-0 md:border-r border-slate-200 border-l-4 ${
                threatLevel === "CRITICAL" ? "border-l-red-500" :
                threatLevel === "HIGH" ? "border-l-orange-500" :
                threatLevel === "MEDIUM" || threatLevel === "FAIR" ? "border-l-yellow-500" :
                threatLevel === "GOOD" ? "border-l-blue-500" :
                "border-l-emerald-500"
              }`}>
                <span className="text-[9px] font-bold font-mono tracking-widest text-slate-500 block uppercase mb-1">
                  TACTICAL COMPLIANCE ANALYSIS & AUDIT REPORT
                </span>
                <h3 className="text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5 font-mono">
                  Threat Evaluation: <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-100 font-bold border border-slate-300 ml-1.5">{threatLevel} RISK</span>
                </h3>
                <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
                  Real-time exfiltration assessment details active log payloads, credential harvest metrics, system detonation telemetry, and volumetric flood parameters. Score indicates target hardening status.
                </p>
              </div>
              <div className="md:col-span-4 p-4 flex flex-col items-center justify-center bg-slate-50 select-none">
                <div className="relative flex items-center justify-center h-16 w-16">
                  {/* Radial progress background path */}
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-200"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className={
                        threatLevel === "CRITICAL" ? "text-red-500" :
                        threatLevel === "HIGH" ? "text-orange-500" :
                        threatLevel === "MEDIUM" || threatLevel === "FAIR" ? "text-yellow-500" :
                        threatLevel === "GOOD" ? "text-blue-500" :
                        "text-emerald-500"
                      }
                      strokeDasharray={`${threatScore}, 100`}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute font-mono text-center">
                    <span className="text-base font-black text-slate-900 block leading-none">{Math.round(threatScore)}</span>
                    <span className="text-[7px] font-bold text-slate-500 uppercase tracking-wider block mt-0.5">SCORE</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Document Metadata Grid */}
            <div className="mb-6">
              <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-widest mb-2 font-mono flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 bg-blue-600 rounded-full"></span>
                [1.0] Audit Metadata
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 bg-slate-50 border border-slate-200 p-4 rounded text-xs font-mono">
                {Object.entries(metadata).map(([key, val]) => (
                  <div key={key} className="flex justify-between border-b border-slate-100 pb-1.5 gap-4">
                    <span className="text-slate-500 font-medium shrink-0">{key}:</span>
                    <span className="text-slate-800 font-semibold text-right break-all max-w-[65%]">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Key Metrics Panels */}
            <div className="mb-6">
              <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-widest mb-2.5 font-mono flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 bg-blue-600 rounded-full"></span>
                [2.0] Execution Key Metrics
              </h4>
              <div className={`grid gap-3.5 ${stats.length >= 6 ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" : "grid-cols-2 lg:grid-cols-4"}`}>
                {stats.map((stat, i) => (
                  <div key={i} className="bg-white border border-slate-200 hover:border-slate-350 p-4 rounded-lg shadow-xs flex flex-col justify-between items-start transition-all relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-full h-1 bg-blue-500/10 group-hover:bg-blue-500/30 transition-colors"></div>
                    <div className="flex items-center justify-between w-full mb-3 select-none">
                      <span className="text-[9px] font-bold font-mono text-slate-400 uppercase tracking-wider">{stat.label}</span>
                      <div className="p-1.5 rounded-md bg-slate-50 border border-slate-100 text-slate-700 shrink-0">
                        {stat.icon}
                      </div>
                    </div>
                    <span className="text-lg font-black text-slate-950 font-mono tracking-tight">{stat.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Multi-Vector Simulation Breakdown */}
            {type === "unified" ? (
              <div className="space-y-6 mb-8">
                <h4 className="text-xs font-bold uppercase text-blue-700 tracking-wider font-mono">
                  [2.0] Simulation Module Audits Detail
                </h4>

                {/* Phishing section */}
                <div className="border border-slate-200 rounded p-4 bg-slate-50">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide font-mono mb-2">
                    [2.1] Social Engineering Phishing Assessment
                  </h5>
                  <p className="text-[10px] text-slate-600 mb-3 leading-relaxed">
                    Evaluates organization-wide susceptibility to spoofing tactics and password harvesting.
                  </p>

                  {/* Configuration inputs list */}
                  {data.phishingCampaigns && data.phishingCampaigns.length > 0 && (
                    <div className="mt-3 mb-4 select-none">
                      <span className="text-[9px] font-bold font-mono text-slate-400 uppercase tracking-wider block mb-2">
                        Compiled Campaign Configurations:
                      </span>
                      <div className="overflow-hidden border border-slate-200 rounded shadow-xs mb-3">
                        <table className="w-full text-[10px] text-slate-700 bg-white">
                          <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[8px] border-b border-slate-200 font-mono">
                            <tr>
                              <th className="px-3 py-2 text-left">Campaign Name</th>
                              <th className="px-3 py-2 text-left">Subject Line</th>
                              <th className="px-3 py-2 text-left">Template</th>
                              <th className="px-3 py-2 text-left">Date Created</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {data.phishingCampaigns.map((c, i) => (
                              <tr key={i} className="hover:bg-slate-50 transition-colors">
                                <td className="px-3 py-2 font-semibold text-slate-850">{c.name || `Campaign #${c.id}`}</td>
                                <td className="px-3 py-2 text-slate-600 truncate max-w-[180px]" title={c.subject}>{c.subject || "N/A"}</td>
                                <td className="px-3 py-2 text-slate-600 uppercase">{c.template || "N/A"}</td>
                                <td className="px-3 py-2 text-slate-500">
                                  {c.created_at ? new Date(c.created_at).toLocaleDateString() : "N/A"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Sent</span>
                      <span className="text-slate-800 font-bold">{data.phishing?.sent || 0}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Opened</span>
                      <span className="text-slate-800 font-bold">{data.phishing?.opened || 0}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Clicked</span>
                      <span className="text-slate-800 font-bold">{data.phishing?.clicked || 0}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Captured</span>
                      <span className="text-slate-800 font-bold text-red-500">{data.phishing?.submitted || 0}</span>
                    </div>
                  </div>

                  {/* Detailed Recipient Intercept Log Table */}
                  {data.phishingDetails && data.phishingDetails.length > 0 && (
                    <div className="mt-4 border border-slate-200 rounded overflow-hidden">
                      <table className="w-full text-[10px] text-slate-700 bg-white">
                        <thead className="bg-slate-100 text-slate-800 font-bold uppercase tracking-wider text-[8px] border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2 text-left">Target Recipient</th>
                            <th className="px-3 py-2 text-left">Audit State</th>
                            <th className="px-3 py-2 text-left">Exfiltrated Data</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {data.phishingDetails.map((u, i) => {
                            let stateLabel = "SENT";
                            let stateColor = "text-slate-500 bg-slate-50";
                            if (u.submitted) {
                              stateLabel = "SUBMITTED CREDENTIALS";
                              stateColor = "text-red-600 bg-red-50";
                            } else if (u.clicked) {
                              stateLabel = "CLICKED LINK";
                              stateColor = "text-orange-600 bg-orange-50";
                            } else if (u.opened) {
                              stateLabel = "OPENED EMAIL";
                              stateColor = "text-amber-600 bg-amber-50";
                            }
                            return (
                              <tr key={i} className="hover:bg-slate-50 transition-colors">
                                <td className="px-3 py-2 font-semibold text-slate-800 truncate max-w-[200px]" title={u.email}>
                                  {u.email}
                                </td>
                                <td className="px-3 py-2">
                                  <span className={`px-2 py-0.5 rounded text-[8px] font-bold ${stateColor}`}>
                                    {stateLabel}
                                  </span>
                                </td>
                                <td className="px-3 py-2 font-bold text-slate-900">
                                  {u.password ? (
                                    <span className="text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                                      Password: {u.password}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-normal">None Captured</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Bruteforce section */}
                <div className="border border-slate-200 rounded p-4 bg-slate-50">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide font-mono mb-2">
                    [2.2] Network Discovery & Dictionary Bruteforce Audit
                  </h5>
                  <p className="text-[10px] text-slate-600 mb-3 leading-relaxed">
                    Audits targeted host login interfaces against dictionary wordlists to check for weak administrative credentials.
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs font-mono">
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Active Hosts Found</span>
                      <span className="text-slate-800 font-bold">{data.bruteforce?.hostsCount || 0}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Attempts Checked</span>
                      <span className="text-slate-800 font-bold">{data.bruteforce?.attempts || 0}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Cracked Logins</span>
                      <span className={`font-bold ${data.bruteforce?.breaches > 0 ? "text-red-500" : "text-emerald-500"}`}>
                        {data.bruteforce?.breaches > 0 ? "YES (CRITICAL)" : "NO"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sandbox section */}
                <div className="border border-slate-200 rounded p-4 bg-slate-50">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide font-mono mb-2">
                    [2.3] Behavioral Payload Sandbox Detonation
                  </h5>
                  <p className="text-[10px] text-slate-600 mb-3 leading-relaxed">
                    Monitors behavioral triggers and processes within a sandboxed virtual machine environment to trace file hazards.
                  </p>
                  <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Files Detonated</span>
                      <span className="text-slate-800 font-bold">{data.sandbox?.total || 0}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Critical Events Flagged</span>
                      <span className="text-slate-800 font-bold text-red-500">{data.sandbox?.critical || 0}</span>
                    </div>
                  </div>
                </div>

                {/* DDoS section */}
                <div className="border border-slate-200 rounded p-4 bg-slate-50">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wide font-mono mb-2">
                    [2.4] Volumetric DDoS Stressor Traffic Audit
                  </h5>
                  <p className="text-[10px] text-slate-600 mb-3 leading-relaxed">
                    Applies massive request volumes to check target infrastructure response limits.
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs font-mono">
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Flood Packets Sent</span>
                      <span className="text-slate-800 font-bold">{(data.ddos?.packets || 0).toLocaleString()}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Spawned Threads</span>
                      <span className="text-slate-800 font-bold">{data.ddos?.threads || 4}</span>
                    </div>
                    <div className="bg-white border border-slate-200 p-2.5 rounded text-center">
                      <span className="text-[9px] text-slate-500 block">Attack Type</span>
                      <span className="text-slate-800 font-bold">{data.ddos?.type || "None"}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : type === "bruteforce" ? (
              <div className="space-y-6 mb-8">
                {/* [3.0] Positive Breach Findings & Credential Exfiltration */}
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                  <div className={`px-4 py-3 border-b flex items-center justify-between ${
                    bruteforceCracked.length > 0 
                      ? "bg-red-50/90 border-red-200 text-red-950" 
                      : "bg-emerald-50/90 border-emerald-200 text-emerald-950"
                  }`}>
                    <div className="flex items-center gap-2">
                      <Shield size={16} className={bruteforceCracked.length > 0 ? "text-red-600" : "text-emerald-600"} />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono">
                        [3.0] Positive Breach Findings & Credential Exfiltration
                      </h4>
                    </div>
                    <span className={`text-[10px] font-bold font-mono px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      bruteforceCracked.length > 0 
                        ? "bg-red-600 text-white shadow-xs" 
                        : "bg-emerald-600 text-white"
                    }`}>
                      {bruteforceCracked.length > 0 ? `${bruteforceCracked.length} Verified Breaches` : "Hardened / No Breaches"}
                    </span>
                  </div>

                  {bruteforceCracked.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-mono text-[10px] uppercase tracking-wider">
                            <th className="p-3">Target Endpoint</th>
                            <th className="p-3">Service / Vector</th>
                            <th className="p-3">Compromised User</th>
                            <th className="p-3">Exfiltrated Password</th>
                            <th className="p-3">Breach Status</th>
                            <th className="p-3 text-right">Detection Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {bruteforceCracked.map((c, idx) => (
                            <tr key={idx} className="bg-red-50/20 hover:bg-red-50/40 transition-colors">
                              <td className="p-3 font-bold text-slate-900">
                                {c.ip || bruteforceTarget}:{c.port || bruteforceTargetedPort || 22}
                              </td>
                              <td className="p-3 text-slate-700 font-semibold">
                                {c.proto || (Number(c.port) === 22 ? "SSH" : Number(c.port) === 21 ? "FTP" : "PORT " + c.port)}
                              </td>
                              <td className="p-3">
                                <span className="bg-slate-100 text-slate-900 px-2.5 py-0.5 rounded font-bold border border-slate-300">
                                  {c.user}
                                </span>
                              </td>
                              <td className="p-3">
                                <span className="bg-red-100 text-red-700 px-2.5 py-0.5 rounded-md font-bold border border-red-300 inline-block shadow-xs">
                                  {c.pass}
                                </span>
                              </td>
                              <td className="p-3">
                                <span className="whitespace-nowrap inline-flex items-center gap-1.5 bg-red-600 text-white px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
                                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse"></span>
                                  CRITICAL COMPROMISE
                                </span>
                              </td>
                              <td className="p-3 text-right text-slate-500 text-[11px]">
                                {c.timestamp || new Date().toLocaleTimeString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center bg-white">
                      <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2" />
                      <p className="text-xs font-bold text-slate-800">No Credentials Compromised</p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
                        Targeted credential burst against port {bruteforceTargetedPort || "audited"} completed with 0 plaintext dictionary matches. Service authentication was resilient.
                      </p>
                    </div>
                  )}
                </div>

                {/* [4.0] Target Host Port Audit & Attack Surface */}
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Server size={16} className="text-blue-600" />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-800">
                        [4.0] Target Host Port Audit — {bruteforceTarget} ({bruteforceServices.length} Open Ports Detected)
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold font-mono text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full uppercase">
                      Deep Scan Complete
                    </span>
                  </div>

                  {bruteforceServices.length > 0 ? (
                    <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-mono text-[10px] uppercase tracking-wider">
                            <th className="p-3 w-24">Port</th>
                            <th className="p-3 w-44">Service</th>
                            <th className="p-3">Detected Banner / Version Fingerprint</th>
                            <th className="p-3 w-32 text-center">Severity</th>
                            <th className="p-3 w-40 text-right">Audit Verdict</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {bruteforceServices.map((s, idx) => {
                            const isTargetedPort = Number(s.port) === Number(bruteforceTargetedPort) || bruteforceCracked.some(c => Number(c.port) === Number(s.port));
                            const isHigh = s.risk === "HIGH";
                            const isMed = s.risk === "MEDIUM";

                            return (
                              <tr key={idx} className={`hover:bg-slate-50/70 transition-colors ${
                                isTargetedPort ? "bg-red-50/20" : idx % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                              }`}>
                                <td className="p-3 font-bold text-slate-900">
                                  <span className="font-mono text-xs">{s.port}</span>
                                  <span className="text-[9px] text-slate-400 font-normal ml-1">/TCP</span>
                                </td>
                                <td className="p-3 font-semibold text-slate-800">
                                  {s.name || "UNKNOWN"}
                                </td>
                                <td className="p-3 text-slate-600 text-[11px] max-w-[340px] truncate" title={s.banner || s.version || "Active TCP Service"}>
                                  {s.banner || s.version || "Active TCP Service"}
                                </td>
                                <td className="p-3 text-center">
                                  <span className={`whitespace-nowrap inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase border ${
                                    isHigh 
                                      ? "bg-red-50 text-red-700 border-red-200" 
                                      : isMed 
                                      ? "bg-amber-50 text-amber-700 border-amber-200" 
                                      : "bg-blue-50 text-blue-700 border-blue-200"
                                  }`}>
                                    {s.risk || "LOW"}
                                  </span>
                                </td>
                                <td className="p-3 text-right">
                                  {isTargetedPort ? (
                                    <span className="whitespace-nowrap inline-flex items-center gap-1 bg-red-100 text-red-700 border border-red-200 px-2.5 py-0.5 rounded text-[9px] font-bold uppercase">
                                      Target Vector
                                    </span>
                                  ) : s.is_bruteforce_candidate ? (
                                    <span className="whitespace-nowrap inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded text-[9px] font-bold uppercase">
                                      Vector Candidate
                                    </span>
                                  ) : (
                                    <span className="whitespace-nowrap inline-flex items-center text-slate-500 text-[9px] font-medium uppercase bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                      Open Service
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center text-slate-500 font-mono text-xs">
                      No open services recorded in port scan.
                    </div>
                  )}
                </div>

                {/* [5.0] Subnet Reconnaissance: Discovered Live Hosts */}
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Network size={16} className="text-blue-600" />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-800">
                        [5.0] Subnet Reconnaissance — Discovered Live Hosts ({bruteforceHosts.length} Active Nodes)
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">
                      Subnet: <strong className="text-slate-800">{bruteforceSubnet}</strong>
                    </span>
                  </div>

                  {bruteforceHosts.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-mono text-[10px] uppercase tracking-wider">
                            <th className="p-3">Host IP Address</th>
                            <th className="p-3">Device / Hostname</th>
                            <th className="p-3">Hardware MAC Address</th>
                            <th className="p-3">Hardware Vendor</th>
                            <th className="p-3 text-right">Device Category</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {bruteforceHosts.map((h, idx) => {
                            const isTarget = h.ip === bruteforceTarget;

                            return (
                              <tr key={idx} className={`hover:bg-slate-50/70 transition-colors ${
                                isTarget ? "bg-blue-50/30" : idx % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                              }`}>
                                <td className="p-3 font-bold text-slate-900 flex items-center gap-2">
                                  <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                                  <span>{h.ip}</span>
                                  {isTarget && (
                                    <span className="text-[8px] bg-blue-600 text-white font-bold px-1.5 py-0.5 rounded uppercase">
                                      TARGET
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 font-semibold text-slate-800">
                                  {h.hostname || "host-" + h.ip.split('.').pop()}
                                </td>
                                <td className="p-3 text-slate-500 font-mono text-[11px]">
                                  {h.mac || "N/A"}
                                </td>
                                <td className="p-3 text-slate-600">
                                  {h.vendor || "Generic Hardware"}
                                </td>
                                <td className="p-3 text-right">
                                  <span className="inline-block bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded text-[9px] font-bold uppercase">
                                    {h.device_type || "Workstation / PC"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center text-slate-500 font-mono text-xs">
                      No live subnet hosts mapped.
                    </div>
                  )}
                </div>
              </div>
            ) : type === "ddos" ? (
              <div className="space-y-6 mb-8 font-mono">
                {/* Big Verdict Banner */}
                <div className={`p-5 rounded-lg border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs ${
                  ddosCanHandle ? "bg-emerald-50/70 border-emerald-300 text-emerald-950" : "bg-red-50/70 border-red-300 text-red-950"
                }`}>
                  <div className="flex items-start gap-3.5">
                    <div className={`p-2.5 rounded-lg shrink-0 ${ddosCanHandle ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                      {ddosCanHandle ? <CheckCircle2 size={28} /> : <AlertTriangle size={28} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase font-mono tracking-wider ${
                          ddosCanHandle ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
                        }`}>
                          {ddosCanHandle ? "VERDICT: CAN HANDLE LOAD" : "VERDICT: CANNOT HANDLE LOAD"}
                        </span>
                        <span className="text-xs font-bold uppercase font-mono text-slate-800">
                          {ddosCanHandle ? "Target System Resilient" : "Service Overwhelmed / Unresponsive"}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-700 mt-1.5 leading-relaxed max-w-2xl">
                        {ddosAssessment}
                      </p>
                    </div>
                  </div>
                  <div className={`text-right shrink-0 px-4 py-2.5 rounded-lg border font-mono ${
                    ddosCanHandle ? "bg-white border-emerald-200" : "bg-white border-red-200"
                  }`}>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Packets Dispatched</span>
                    <span className="text-xl font-black text-slate-900">{ddosPacketCount.toLocaleString()}</span>
                  </div>
                </div>

                {/* Section [3.0] Target Stress Capacity & Resilience Assessment Table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ServerCrash size={16} className={ddosCanHandle ? "text-emerald-600" : "text-red-600"} />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-800">
                        [3.0] Target Stress Capacity & Resilience Verdict
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">
                      Target: <strong className="text-slate-800">{ddosTargetIp}:{ddosTargetPort}</strong>
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-mono text-[10px] uppercase tracking-wider">
                          <th className="p-3 w-48">Audit Parameter</th>
                          <th className="p-3 w-56">Observed Telemetry</th>
                          <th className="p-3 w-40">Handling Result</th>
                          <th className="p-3 text-right">Technical Impact Analysis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        <tr className="bg-white hover:bg-slate-50/70">
                          <td className="p-3 font-bold text-slate-900">Total Packets Sent</td>
                          <td className="p-3 font-bold text-blue-700">{ddosPacketCount.toLocaleString()} Packets</td>
                          <td className="p-3">
                            <span className="inline-block bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded text-[9px] font-bold uppercase">
                              Audited
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 text-right">
                            Volumetric load generated across {metadata["Active Threads"] || "1 thread"}.
                          </td>
                        </tr>
                        <tr className="bg-slate-50/30 hover:bg-slate-50/70">
                          <td className="p-3 font-bold text-slate-900">Attack Vector & Port</td>
                          <td className="p-3 text-slate-800 font-semibold">{ddosAttackType} on Port {ddosTargetPort}</td>
                          <td className="p-3">
                            <span className="inline-block bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-0.5 rounded text-[9px] font-bold uppercase">
                              Layer-3/4 Vector
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 text-right">
                            Simulated connection exhaustion aimed at target interface.
                          </td>
                        </tr>
                        <tr className="bg-white hover:bg-slate-50/70">
                          <td className="p-3 font-bold text-slate-900">Target Responsiveness</td>
                          <td className="p-3 text-slate-800 font-semibold">{ddosStatus} ({ddosLatency})</td>
                          <td className="p-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                              ddosCanHandle ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
                            }`}>
                              {ddosCanHandle ? "RESPONSIVE" : "UNRESPONSIVE"}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 text-right">
                            Real-time TCP socket connection handshake measured after attack.
                          </td>
                        </tr>
                        <tr className={`hover:bg-slate-50/70 ${ddosCanHandle ? "bg-emerald-50/20" : "bg-red-50/20"}`}>
                          <td className="p-3 font-bold text-slate-900">Handling Capacity</td>
                          <td className={`p-3 font-bold ${ddosCanHandle ? "text-emerald-700" : "text-red-700"}`}>
                            {ddosCanHandle ? "CAN HANDLE LOAD" : "CANNOT HANDLE LOAD"}
                          </td>
                          <td className="p-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded text-[9px] font-bold uppercase text-white ${
                              ddosCanHandle ? "bg-emerald-600" : "bg-red-600"
                            }`}>
                              {ddosCanHandle ? "PASS" : "FAIL"}
                            </span>
                          </td>
                          <td className="p-3 text-slate-700 font-medium text-right">
                            {ddosCanHandle 
                              ? "Target system absorbed packet surge without service interruption." 
                              : "Target system dropped connections or became unresponsive during stress test."}
                          </td>
                        </tr>
                        <tr className="bg-slate-50/30 hover:bg-slate-50/70">
                          <td className="p-3 font-bold text-slate-900">Resilience Verdict</td>
                          <td className="p-3 text-slate-800 font-semibold">{ddosVerdict}</td>
                          <td className="p-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                              ddosCanHandle ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
                            }`}>
                              {ddosCanHandle ? "RESILIENT" : "CRITICAL"}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 text-right">
                            {ddosCanHandle ? "Zero denial of service detected under stress." : "Service degradation / exhaustion confirmed under stress."}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (

              <div>
                <div className="mb-8">
                  <h4 className="text-xs font-bold uppercase text-blue-700 tracking-wider mb-3 font-mono">
                    [2.5] Multi-Vector Simulation Breakdowns
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5 bg-slate-50 border border-slate-200 p-4 rounded text-xs font-mono">
                    <div className="flex justify-between border-b border-slate-150 pb-1.5 gap-4">
                      <span className="text-slate-500 font-medium shrink-0">Social Engineering Phishing:</span>
                      <span className="text-slate-800 font-semibold text-right">{totalTargets} targets engaged, {clickPct}% CTR, {submitPct}% harvest rate</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-150 pb-1.5 gap-4">
                      <span className="text-slate-500 font-medium shrink-0">Subnet Port Scanner:</span>
                      <span className="text-slate-800 font-semibold text-right">{statsObj.scanner_events || 0} scan queries executed</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-150 pb-1.5 gap-4">
                      <span className="text-slate-500 font-medium shrink-0">Administrative Bruteforce:</span>
                      <span className="text-slate-800 font-semibold text-right">{statsObj.bruteforce_events || 0} attempts checked</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-150 pb-1.5 gap-4">
                      <span className="text-slate-500 font-medium shrink-0">Malware Sandbox Detonation:</span>
                      <span className="text-slate-800 font-semibold text-right">{statsObj.sandbox_events || 0} binaries detonated</span>
                    </div>
                    <div className="flex justify-between pb-0.5 gap-4">
                      <span className="text-slate-500 font-medium shrink-0">Volumetric DDoS Stressor:</span>
                      <span className="text-slate-800 font-semibold text-right">{(statsObj.ddos_packets || 0).toLocaleString()} flood packets sent</span>
                    </div>
                  </div>
                </div>

                {/* Activity Log Grid / Table */}
                <div className="mb-8">
                  <h4 className="text-xs font-bold uppercase text-blue-700 tracking-wider mb-3 font-mono">
                    [3.0] Technical Detonation Records
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-mono">
                          <th className="p-3">Identity / Phase</th>
                          <th className="p-3">Engagement</th>
                          <th className="p-3">Audit Details</th>
                          <th className="p-3">Origin IP</th>
                          <th className="p-3">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logs.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="p-8 text-center text-slate-500 font-mono">
                               NO ACTIVE LOGS REPORTED IN CURRENT REAL-TIME SNAPSHOT
                            </td>
                          </tr>
                        ) : (
                          logs.map((log, idx) => (
                            <tr key={idx} className={`border-b border-slate-100 hover:bg-slate-50/50 ${idx % 2 === 0 ? 'bg-slate-50/30' : ''}`}>
                              <td className="p-3 font-semibold font-mono text-slate-800">{log.col1}</td>
                              <td className="p-3">
                                <span className={`whitespace-nowrap px-2.5 py-0.5 rounded text-[10px] font-bold font-mono ${
                                  log.isCompromised
                                    ? "bg-red-50 text-red-600"
                                    : log.col2.includes("CLICK")
                                    ? "bg-orange-50 text-orange-600"
                                    : "bg-blue-50 text-blue-600"
                                }`}>
                                  {log.col2}
                                </span>
                              </td>
                              <td className={`p-3 font-mono break-all ${log.isCompromised ? "text-red-600 font-semibold" : "text-slate-600"}`}>
                                {log.col3}
                              </td>
                              <td className="p-3 font-mono text-slate-600">{log.col4}</td>
                              <td className="p-3 text-slate-600">{log.col5}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Conclusions and Recommendations */}
            {conclusions.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 text-xs font-mono">
                {/* Conclusions */}
                <div className="bg-slate-50 border border-slate-200 p-5 rounded-lg border-l-4 border-l-red-500 shadow-xs select-none">
                  <h4 className="text-[10px] font-bold uppercase text-red-700 tracking-wider mb-3 font-mono flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 bg-red-500 rounded-full animate-pulse"></span>
                    [{type === "bruteforce" ? "6.0" : "4.0"}] Tactical Audit Conclusions
                  </h4>
                  <ul className="space-y-2 text-slate-650 text-[10px] list-disc pl-4 leading-relaxed">
                    {conclusions.map((c, idx) => (
                      <li key={idx} className="normal-case">{c}</li>
                    ))}
                  </ul>
                </div>

                {/* Recommendations */}
                <div className="bg-slate-50 border border-slate-200 p-5 rounded-lg border-l-4 border-l-emerald-500 shadow-xs select-none">
                  <h4 className="text-[10px] font-bold uppercase text-emerald-700 tracking-wider mb-3 font-mono flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full"></span>
                    [{type === "bruteforce" ? "7.0" : "5.0"}] Hardening Recommendations
                  </h4>
                  <ul className="space-y-2 text-slate-650 text-[10px] list-disc pl-4 leading-relaxed">
                    {recommendations.map((r, idx) => (
                      <li key={idx} className="normal-case">{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}



            {/* Footer Branding Info */}
            <div className="mt-12 pt-5 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center text-[10px] text-slate-400 font-mono">
              <span>ROBLOCKSEC COMPLIANCE SYSTEMS VER. 3.4.1</span>
              <span className="mt-2 md:mt-0 select-none">CLASSIFIED CONFIDENTIAL SECURITY REPORT</span>
            </div>

          </div>
        </div>

        {/* Sticky Action Footer Bar (Always visible regardless of scroll) */}
        <div className="px-6 py-3 border-t border-white/10 bg-[#0c1220] flex flex-col sm:flex-row items-center justify-between gap-3 select-none shrink-0 no-print z-20">
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
            <span>Shortcut: Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-bold">Ctrl + P</kbd> to print immediately</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2 rounded-lg border border-slate-600 transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Printer size={15} className="text-cyan-400" />
              Print / Save as PDF
            </button>
            <button
              onClick={onDownload}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-lg transition-all cursor-pointer shadow-md active:scale-95"
            >
              <Download size={15} />
              Download PDF Report
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}
