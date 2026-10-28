import React, { useEffect, useState, useContext } from 'react';
import API from '../services/api';
import { useSecurity } from '../context/SecurityContext';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Crosshair, ShieldAlert, TerminalSquare, Activity, Network, Upload, Fingerprint, Lock, 
  ShieldCheck, X, Eye, Download, Server, Shield, Terminal, Laptop, Smartphone, Radio, 
  HardDrive, Globe, Cpu, CheckCircle2, Zap, Info, Layers, Trash2, Copy, Check, Key, Filter, Sparkles
} from "lucide-react";
import NpcapCheckModal from '../components/NpcapCheckModal';
import CustomSelect from '../components/CustomSelect';
import ReportPreviewModal from '../components/ReportPreviewModal';
import { AuthContext } from '../context/AuthContext';

const getDeviceIcon = (deviceType = "") => {
  const dt = deviceType.toLowerCase();
  if (dt.includes("router") || dt.includes("gateway")) return <Globe size={14} className="text-cyan-400" />;
  if (dt.includes("mobile") || dt.includes("phone") || dt.includes("tablet")) return <Smartphone size={14} className="text-purple-400" />;
  if (dt.includes("server") || dt.includes("linux") || dt.includes("database")) return <Server size={14} className="text-emerald-400" />;
  if (dt.includes("iot") || dt.includes("embedded") || dt.includes("node")) return <Radio size={14} className="text-amber-400" />;
  if (dt.includes("virtual") || dt.includes("vm")) return <HardDrive size={14} className="text-indigo-400" />;
  return <Laptop size={14} className="text-blue-400" />;
};

const getDeviceBadgeColor = (deviceType = "") => {
  const dt = deviceType.toLowerCase();
  if (dt.includes("router") || dt.includes("gateway")) return "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/30";
  if (dt.includes("mobile") || dt.includes("phone") || dt.includes("tablet")) return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/30";
  if (dt.includes("server") || dt.includes("linux") || dt.includes("database")) return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
  if (dt.includes("iot") || dt.includes("embedded")) return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30";
  if (dt.includes("virtual") || dt.includes("vm")) return "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/30";
  return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30";
};

const Scanner = () => {
    const { user } = useContext(AuthContext);
    const { scannerData, setScannerData } = useSecurity();
    const updateScanner = (fields) => setScannerData(prev => ({ ...prev, ...fields }));

    const [wordlistConfig, setWordlistConfig] = useState({ useCustom: false, file: null, passwords: [] });
    const [targetUsername, setTargetUsername] = useState("");
    const [uploadError, setUploadError] = useState("");
    const [selectedPort, setSelectedPort] = useState(null);
    const [auditMode, setAuditMode] = useState("top100"); // "top100" | "top1000" | "all65535"
    const [npcapEnabled, setNpcapEnabled] = useState(true);
    const [npcapDetected, setNpcapDetected] = useState(null);
    const [npcapModalOpen, setNpcapModalOpen] = useState(false);
    const [forceNpcapCheck, setForceNpcapCheck] = useState(false);
    const [notification, setNotification] = useState(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [dismissedFirewalledHosts, setDismissedFirewalledHosts] = useState([]);
    const [positiveViewMode, setPositiveViewMode] = useState("cards"); // "cards" | "terminal"
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [consoleLogFilter, setConsoleLogFilter] = useState("all"); // "all" | "positive"

    useEffect(() => {
        const fetchCrackedHistory = async () => {
            try {
                const res = await API.get('/bruteforce/cracked');
                if (Array.isArray(res.data) && res.data.length > 0) {
                    updateScanner({ crackedCredentials: res.data });
                }
            } catch (err) {
                console.error("Error fetching cracked history:", err);
            }
        };
        fetchCrackedHistory();
    }, []);

    useEffect(() => {
        const checkStatus = async () => {
            try {
                const res = await API.get('/bruteforce/status');
                if (res.data?.is_attacking) {
                    updateScanner({ isAttacking: true, activeOperation: "attack" });
                } else if (scannerData.isAttacking && !res.data?.is_attacking) {
                    updateScanner({ isAttacking: false, activeOperation: "idle" });
                }
            } catch (err) {
                // Ignore status polling errors
            }
        };
        checkStatus();
        const interval = setInterval(checkStatus, 1500);
        return () => clearInterval(interval);
    }, [scannerData.isAttacking]);

    useEffect(() => {
        const fetchInterfaces = async () => {
            try {
                const res = await API.get('/scanner/interfaces');
                updateScanner({ interfaces: res.data });
                if (res.data?.length > 0 && !scannerData.selectedIface) {
                    const firstIface = res.data[0];
                    let defaultRange = "";
                    if (firstIface.ip) {
                        const parts = firstIface.ip.split(".");
                        if (parts.length === 4) defaultRange = `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
                    }
                    updateScanner({ selectedIface: firstIface.name, targetRange: scannerData.targetRange || defaultRange });
                }
            } catch (err) { console.error("Interface hardware error:", err); }
        };

        const checkNpcap = async () => {
            const checkedBefore = sessionStorage.getItem("npcap_checked") === "true";
            if (!checkedBefore) {
                setNpcapModalOpen(true);
            } else {
                const savedDetected = sessionStorage.getItem("npcap_detected") === "true";
                setNpcapDetected(savedDetected);
                setNpcapEnabled(savedDetected);
            }
        };

        if (scannerData.interfaces.length === 0) fetchInterfaces();
        checkNpcap();
    }, [scannerData.interfaces]);

    useEffect(() => {
        const latestLog = scannerData.attackLogs[0];
        if (latestLog && latestLog.includes("[!] SUCCESS:")) {
            setNotification({
                type: "success",
                title: "Breach Successful",
                message: latestLog.replace("[!] ", "")
            });
        }
    }, [scannerData.attackLogs[0]]);

    const handleNpcapDetected = (detected) => {
        setNpcapDetected(detected);
        setNpcapEnabled(detected);
    };

    const handleStartScan = async () => {
        updateScanner({ 
            loading: true, 
            scanProgress: 0,
            scanStats: { scanned: 0, total: 254, live_count: 0, current_ip: "" },
            scanMessage: `Initiating reconnaissance sweep on ${scannerData.targetRange}...`,
            liveHosts: [], 
            lockedTarget: null, 
            auditData: null, 
            activeOperation: "scan",
            attackLogs: [`[DISCOVERY] Subnet Recon Started on ${scannerData.targetRange}`, ...scannerData.attackLogs] 
        });

        try {
            const res = await API.get(`/scanner/run-scan`, { 
                params: { 
                    interface: scannerData.selectedIface, 
                    target: scannerData.targetRange, 
                    use_npcap: npcapEnabled 
                } 
            });
            updateScanner({ 
                liveHosts: res.data.hosts || [],
                scanProgress: 100,
                scanStats: {
                    scanned: 254,
                    total: 254,
                    live_count: res.data.hosts?.length || 0,
                    current_ip: "Completed"
                },
                scanMessage: `Scan complete: ${res.data.hosts?.length || 0} active hosts discovered.`
            });
        } catch (err) { 
            updateScanner({ 
                scanProgress: 0,
                scanMessage: "Discovery scan failed.",
                attackLogs: ["❌ Error: Subnet discovery failed. Check network permissions.", ...scannerData.attackLogs] 
            }); 
        } finally { 
            updateScanner({ loading: false }); 
        }
    };

    const handleAudit = async () => {
        if (!scannerData.lockedTarget) return;
        const totalExpected = auditMode === "all65535" ? 65535 : (auditMode === "top1000" ? 1000 : 100);
        
        updateScanner({ 
            isAuditing: true, 
            auditProgress: 0,
            auditData: null, 
            activeOperation: "audit",
            auditStats: { scanned: 0, total: totalExpected, open_found: 0, current_port: 0 },
            auditMessage: `Auditing ${auditMode === "all65535" ? "All 65,535 Ports" : (auditMode === "top1000" ? "Top 1,000 Ports" : "Top 100 Ports")} on ${scannerData.lockedTarget}...`,
            attackLogs: [`[AUDIT] Starting ${auditMode.toUpperCase()} port sweep on ${scannerData.lockedTarget}`, ...scannerData.attackLogs] 
        });

        try {
            const res = await API.get(`/scanner/audit-target`, { 
                params: { 
                    ip: scannerData.lockedTarget, 
                    mode: auditMode,
                    use_npcap: npcapEnabled 
                } 
            });
            updateScanner({ 
                auditData: res.data,
                auditProgress: 100,
                auditMessage: `Port audit complete: Found ${res.data.services?.length || 0} open services on ${scannerData.lockedTarget}.`
            });
        } catch (err) { 
            const errorMsg = err.response?.data?.message || err.message || "Target port audit failed.";
            updateScanner({ 
                auditProgress: 0,
                auditMessage: "Port audit failed.",
                attackLogs: [`❌ Error: ${errorMsg}`, ...scannerData.attackLogs] 
            }); 
        } finally { 
            updateScanner({ isAuditing: false }); 
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        setUploadError("");
        if (!file) return;

        if (!file.name.endsWith('.txt') && file.type !== 'text/plain') {
            setUploadError("❌ Invalid file type. Only .txt files are supported.");
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target.result;
            const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
            
            if (lines.length === 0) {
                setUploadError("❌ The uploaded wordlist is empty.");
            } else {
                setWordlistConfig({ ...wordlistConfig, file: file, passwords: lines });
            }
        };
        reader.onerror = () => setUploadError("❌ Failed to read the file.");
        reader.readAsText(file);
    };

    const executeAttack = async () => {
        setUploadError("");

        if (wordlistConfig.useCustom && wordlistConfig.passwords.length === 0) {
            setUploadError("❌ You must upload a valid custom wordlist (.txt) to proceed.");
            return;
        }

        const userLabel = targetUsername.trim() ? `for account '${targetUsername.trim()}'` : "(All Default Accounts)";
        updateScanner({ 
            isAttacking: true, 
            attackProgress: 0,
            activeOperation: "attack",
            attackLogs: [`[ATTACK] Deploying Attack Kernel on ${scannerData.lockedTarget}:${selectedPort} ${userLabel}...`, ...scannerData.attackLogs] 
        });

        try {
            await API.post('/bruteforce/start-ssh-burst', {
                ip: scannerData.lockedTarget,
                port: selectedPort,
                target_username: targetUsername.trim() || undefined,
                use_custom: wordlistConfig.useCustom,
                custom_passwords: wordlistConfig.passwords
            });
        } catch (err) { 
            updateScanner({ 
                isAttacking: false, 
                attackLogs: ["❌ Engine Error: Attack initialization failed.", ...scannerData.attackLogs] 
            }); 
        }
    };

    const isAttackActive = Boolean(scannerData.isAttacking || scannerData.activeOperation === "attack");
    const isAnyActive = Boolean(isAttackActive || scannerData.isAuditing || scannerData.loading);

    const stopAttack = async () => {
        try {
            await API.post('/bruteforce/stop-ssh-burst', { ip: scannerData.lockedTarget || undefined });
            updateScanner({ 
                isAttacking: false, 
                activeOperation: "idle",
                attackLogs: ["⚠️ ATTACK ABORTED: Credential burst session stopped by operator.", ...scannerData.attackLogs] 
            });
            setNotification({
                type: "warning",
                title: "Attack Aborted",
                message: "The brute force simulation was stopped successfully."
            });
        } catch (err) {
            console.error("Stop attack error:", err);
            updateScanner({ 
                isAttacking: false, 
                activeOperation: "idle",
                attackLogs: ["⚠️ ATTACK ABORTED (local): Session stopped by operator.", ...scannerData.attackLogs] 
            });
        }
    };

    const handleStopActiveOperation = async () => {
        if (isAttackActive) {
            await stopAttack();
        } else if (scannerData.isAuditing) {
            try {
                await API.post('/scanner/stop-audit');
            } catch (e) {
                console.error("Stop audit error:", e);
            }
            updateScanner({
                isAuditing: false,
                activeOperation: "idle",
                auditMessage: "⚠️ Port audit stopped by operator.",
                attackLogs: ["⚠️ PORT AUDIT STOPPED by operator.", ...scannerData.attackLogs]
            });
            setNotification({
                type: "warning",
                title: "Audit Stopped",
                message: "The port audit sweep was stopped."
            });
        } else if (scannerData.loading) {
            try {
                await API.post('/scanner/stop-scan');
            } catch (e) {
                console.error("Stop scan error:", e);
            }
            updateScanner({
                loading: false,
                activeOperation: "idle",
                scanMessage: "⚠️ Subnet scan stopped by operator.",
                attackLogs: ["⚠️ RECON SCAN STOPPED by operator.", ...scannerData.attackLogs]
            });
            setNotification({
                type: "warning",
                title: "Scan Stopped",
                message: "The subnet discovery scan was stopped."
            });
        }
    };

    const firewalledHosts = scannerData.attackLogs
        .filter(log => log.includes("actively blocking") || log.includes("Firewall Drop") || log.includes("FILTERED"))
        .map(log => log.match(/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/)?.[0])
        .filter((val, id, self) => val && self.indexOf(val) === id && !dismissedFirewalledHosts.includes(val));

    // Compute dynamic live progress & status label for the top terminal bar
    let liveProgressPercent = 0;
    let liveProgressLabel = "CONSOLE READY";
    let liveProgressBarColor = "bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]";
    
    if (isAttackActive) {
        liveProgressPercent = Math.min(Math.max(scannerData.attackProgress || 0, 0), 100);
        liveProgressLabel = `BRUTEFORCE: ${liveProgressPercent}%`;
        liveProgressBarColor = "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]";
    } else if (scannerData.isAuditing) {
        liveProgressPercent = Math.min(Math.max(scannerData.auditProgress || 0, 0), 100);
        const { scanned = 0, total = 100, current_port = 0 } = scannerData.auditStats || {};
        const portDetail = current_port ? ` :${current_port}` : '';
        liveProgressLabel = `AUDITING: ${liveProgressPercent}% (${scanned.toLocaleString()}/${total.toLocaleString()}${portDetail})`;
        liveProgressBarColor = "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]";
    } else if (scannerData.loading) {
        liveProgressPercent = Math.min(Math.max(scannerData.scanProgress || 0, 0), 100);
        const { scanned = 0, total = 254 } = scannerData.scanStats || {};
        liveProgressLabel = `SUBNET SCAN: ${liveProgressPercent}% (${scanned}/${total})`;
        liveProgressBarColor = "bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]";
    } else if (scannerData.auditData) {
        liveProgressPercent = 100;
        liveProgressLabel = `AUDIT COMPLETE (${scannerData.auditData.services?.length || 0} PORTS)`;
        liveProgressBarColor = "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]";
    } else if (scannerData.liveHosts.length > 0) {
        liveProgressPercent = 100;
        liveProgressLabel = `RECON COMPLETE (${scannerData.liveHosts.length} HOSTS)`;
        liveProgressBarColor = "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]";
    } else {
        liveProgressPercent = 0;
        liveProgressLabel = "CONSOLE READY";
        liveProgressBarColor = "bg-cyan-400/30";
    }

    const handleCopyText = (text, identifier) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedIndex(identifier);
        setTimeout(() => setCopiedIndex(null), 2000);
    };

    const parseCrackedLog = (log) => {
        if (!log) return null;
        const regex = /\[!\]\s*SUCCESS:\s*([^:]+):(\S+)\s+CRACKED\s+ON\s+(\S+)/i;
        const match = log.match(regex);
        if (match) {
            return {
                user: match[1],
                pass: match[2],
                ip: match[3],
                port: selectedPort || 22,
                proto: "SSH",
                status: "SUCCESS",
                timestamp: new Date().toLocaleTimeString()
            };
        }
        return null;
    };

    const isPositiveLog = (log) => {
        if (!log) return false;
        const l = log.toLowerCase();
        return (
            log.includes('[!] SUCCESS') ||
            log.includes('[SUCCESS]') ||
            l.includes('cracked on') ||
            log.includes('[PORT AUDIT] Open Port Discovered') ||
            (l.includes('match') && !l.includes('no match') && !l.includes('mismatch'))
        );
    };

    const positiveLogs = (scannerData.attackLogs || []).filter(isPositiveLog);

    const combinedCrackedCredentials = React.useMemo(() => {
        const list = [...(scannerData.crackedCredentials || [])];
        (scannerData.attackLogs || []).forEach(log => {
            const parsed = parseCrackedLog(log);
            if (parsed) {
                const exists = list.some(c => c.ip === parsed.ip && c.user === parsed.user && c.pass === parsed.pass);
                if (!exists) {
                    list.push(parsed);
                }
            }
        });
        return list;
    }, [scannerData.crackedCredentials, scannerData.attackLogs, selectedPort]);

    const positivePortFindings = React.useMemo(() => {
        const findings = [];
        (scannerData.attackLogs || []).forEach(log => {
            if (log.includes('[PORT AUDIT] Open Port Discovered:')) {
                const targetStr = log.replace('[PORT AUDIT] Open Port Discovered:', '').trim();
                if (!findings.some(f => f.target === targetStr)) {
                    findings.push({
                        target: targetStr,
                        log: log,
                        timestamp: new Date().toLocaleTimeString()
                    });
                }
            }
        });
        return findings;
    }, [scannerData.attackLogs]);

    const handleClearPositiveOutputs = async () => {
        try {
            await API.delete('/bruteforce/cracked');
        } catch (e) {
            console.error("Failed to clear cracked history:", e);
        }
        updateScanner({
            crackedCredentials: [],
            attackLogs: (scannerData.attackLogs || []).filter(l => !isPositiveLog(l))
        });
        setNotification({
            type: "success",
            title: "Positive Outputs Cleared",
            message: "All verified breach outputs and credentials have been reset."
        });
    };

    const handleCopyAllPositive = () => {
        if (combinedCrackedCredentials.length === 0 && positivePortFindings.length === 0 && positiveLogs.length === 0) return;
        const lines = [
            "=== ROBLOCKSEC BREACH REPORT - POSITIVE OUTPUTS ===",
            `Generated: ${new Date().toLocaleString()}`,
            "",
            "--- CRACKED CREDENTIALS ---"
        ];
        if (combinedCrackedCredentials.length === 0) {
            lines.push("None");
        } else {
            combinedCrackedCredentials.forEach((c, idx) => {
                lines.push(`[${idx + 1}] Target: ${c.ip}:${c.port} (${c.proto || 'AUTH'}) | User: ${c.user} | Pass: ${c.pass} | Status: ${c.status || 'CRACKED'}`);
            });
        }
        lines.push("");
        lines.push("--- DISCOVERED OPEN PORTS ---");
        if (positivePortFindings.length === 0) {
            lines.push("None");
        } else {
            positivePortFindings.forEach((p, idx) => {
                lines.push(`[${idx + 1}] ${p.target}`);
            });
        }
        if (positiveLogs.length > 0) {
            lines.push("");
            lines.push("--- POSITIVE LOGS ---");
            positiveLogs.forEach(l => lines.push(l));
        }
        navigator.clipboard.writeText(lines.join("\n"));
        setCopiedIndex("all-positive");
        setTimeout(() => setCopiedIndex(null), 2500);
    };

    const displayedConsoleLogs = consoleLogFilter === "positive" ? positiveLogs : (scannerData.attackLogs || []);

    const handleIfaceChange = (e) => {
        const ifaceName = e.target.value;
        const selectedObj = scannerData.interfaces.find(i => i.name === ifaceName);
        
        let newTargetRange = scannerData.targetRange;
        if (selectedObj && selectedObj.ip) {
            const parts = selectedObj.ip.split(".");
            if (parts.length === 4) newTargetRange = `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
        }
        
        updateScanner({
            selectedIface: ifaceName,
            targetRange: newTargetRange
        });
    };

    const loadImage = (url) => {
        return new Promise((resolve) => {
            const img = new Image();
            img.src = url;
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
        });
    };

    const generatePDF = async () => {
        try {
            if (scannerData.liveHosts.length === 0 && scannerData.attackLogs.length === 0) {
                setNotification({
                    type: "error",
                    title: "Data Required",
                    message: "Perform a subnet scan or port audit first to generate a report."
                });
                return;
            }

            const doc = new jsPDF('p', 'mm', 'a4');
            
            const logoImg = await loadImage('/logo.png');
            if (logoImg) {
                doc.addImage(logoImg, 'PNG', 14, 12, 28, 8);
            }
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);
            doc.text("SECURE TACTICAL CONTROL CENTER // RECON & PORT AUDIT LOG", logoImg ? 46 : 14, 17);
            
            doc.setDrawColor(27, 78, 140);
            doc.setLineWidth(0.5);
            doc.line(14, 29, doc.internal.pageSize.width - 14, 29);
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.setTextColor(11, 19, 43);
            doc.text("SUBNET DISCOVERY & DEEP AUDIT REPORT", 14, 40);

            const hasSuccess = scannerData.attackLogs.some(log => log.includes("[SUCCESS]") || log.toLowerCase().includes("cracked") || log.toLowerCase().includes("matched") || log.toLowerCase().includes("success"));
            let threatScore = 1.0;
            let threatLevel = "LOW";
            let colorRGB = [16, 185, 129];
            let bgRGB = [236, 253, 245];
            
            if (hasSuccess) {
                threatScore = 9.6;
                threatLevel = "CRITICAL";
                colorRGB = [217, 64, 64];
                bgRGB = [254, 242, 242];
            } else if (scannerData.auditData?.services?.length > 0) {
                threatScore = 6.8;
                threatLevel = "HIGH";
                colorRGB = [234, 88, 12];
                bgRGB = [255, 247, 237];
            } else if (scannerData.liveHosts.length > 0) {
                threatScore = 4.5;
                threatLevel = "MEDIUM";
                colorRGB = [234, 179, 8];
                bgRGB = [254, 252, 232];
            }

            doc.setFillColor(bgRGB[0], bgRGB[1], bgRGB[2]);
            doc.setDrawColor(colorRGB[0], colorRGB[1], colorRGB[2]);
            doc.rect(14, 44, doc.internal.pageSize.width - 28, 22, 'FD');
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(10);
            doc.setTextColor(colorRGB[0], colorRGB[1], colorRGB[2]);
            doc.text(`${threatLevel} RISK LEVEL`, 18, 51);
            
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(80, 80, 80);
            const descriptionWidth = doc.internal.pageSize.width - 28 - 32;
            doc.text("Subnet reconnaissance device discovery, MAC telemetry, and deep port service fingerprinting records.", 18, 57, { maxWidth: descriptionWidth });
            
            const badgeX = doc.internal.pageSize.width - 14 - 18;
            doc.setFillColor(colorRGB[0], colorRGB[1], colorRGB[2]);
            doc.rect(badgeX, 48, 14, 14, 'F');
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(11);
            doc.setTextColor(255, 255, 255);
            doc.text(threatScore.toFixed(1), badgeX + 7, 57.5, { align: "center" });

            const targetedPortName = selectedPort 
                ? `Port ${selectedPort} (${scannerData.auditData?.services?.find(s => s.port === selectedPort)?.name || "Active Service"})` 
                : (combinedCrackedCredentials[0]?.port ? `Port ${combinedCrackedCredentials[0].port} (${combinedCrackedCredentials[0].proto || "Service"})` : "Audit Scanned");

            const breachSummary = combinedCrackedCredentials.length > 0 
                ? `${combinedCrackedCredentials.length} Credentials Breached (${combinedCrackedCredentials.map(c => `${c.user}:${c.pass}`).join(", ")})` 
                : "No Active Credentials Compromised";

            const metaRows = [
                ["Target Network Subnet", scannerData.targetRange || "N/A"],
                ["Active Network Interface", scannerData.selectedIface || "N/A"],
                ["Hosts Up (Discovered)", `${scannerData.liveHosts.length} active hosts`],
                ["Targeted Host IP", scannerData.lockedTarget || "None Locked"],
                ["Port Audit Done Scan", `${scannerData.auditData?.services?.length || 0} open ports detected`],
                ["Targeted Attack Port", targetedPortName],
                ["Breach Findings", breachSummary],
                ["Report Timestamp", new Date().toLocaleString()]
            ];

            autoTable(doc, {
                startY: 72,
                head: [['Audit Scope Parameters', 'Configuration Value']],
                body: metaRows,
                theme: 'striped',
                headStyles: { fillColor: [27, 78, 140], fontSize: 8.5 },
                styles: { fontSize: 8, cellPadding: 3.5 },
                columnStyles: {
                    0: { fontStyle: 'bold', width: 60 }
                }
            });

            // Discovered Hosts with rich telemetry
            const targetRows = scannerData.liveHosts.map(h => [
                h.ip, 
                h.hostname || "host-" + h.ip.split('.').pop(), 
                h.mac || "N/A", 
                h.vendor || "Generic Hardware", 
                h.device_type || "Workstation / PC"
            ]);

            autoTable(doc, {
                startY: doc.lastAutoTable.finalY + 10,
                head: [['Host IP', 'Device Name', 'Hardware MAC', 'Hardware Vendor', 'Device Type']],
                body: targetRows.length === 0 ? [['N/A', 'No active hosts discovered', '', '', '']] : targetRows,
                theme: 'grid',
                headStyles: { fillColor: [11, 19, 43], fontSize: 8 },
                styles: { fontSize: 7.5, cellPadding: 3 }
            });

            // Open Ports / Services Table if audited
            if (scannerData.auditData?.services?.length > 0) {
                const serviceRows = scannerData.auditData.services.map(s => [
                    s.port,
                    s.name || "UNKNOWN",
                    s.version || "N/A",
                    s.banner || "Active",
                    s.risk || "LOW"
                ]);

                autoTable(doc, {
                    startY: doc.lastAutoTable.finalY + 10,
                    head: [['Port', 'Service Protocol', 'Detected Version', 'Banner / Response Info', 'Risk Level']],
                    body: serviceRows,
                    theme: 'grid',
                    headStyles: { fillColor: [27, 78, 140], fontSize: 8 },
                    styles: { fontSize: 7.5, cellPadding: 3 }
                });
            }

            // Dedicated Targeted Port & Breach Findings Table (Positive Findings Only - No trial logs)
            const findingRows = combinedCrackedCredentials.map(c => [
                c.ip || scannerData.lockedTarget || "Target Host",
                `Port ${c.port || selectedPort || 22} (${c.proto || "SSH"})`,
                c.user,
                c.pass,
                "VERIFIED BREACH (CRITICAL)"
            ]);

            if (findingRows.length === 0) {
                findingRows.push([
                    scannerData.lockedTarget || "None Locked",
                    targetedPortName,
                    "Dictionary Tested",
                    "No valid credentials cracked",
                    "SECURE / HARDENED"
                ]);
            }

            autoTable(doc, {
                startY: doc.lastAutoTable.finalY + 10,
                head: [['Target Host', 'Targeted Port & Service', 'Account Username', 'Extracted Password / Finding', 'Security Status']],
                body: findingRows,
                theme: 'grid',
                headStyles: { 
                    fillColor: combinedCrackedCredentials.length > 0 ? [185, 28, 28] : [16, 185, 129], 
                    fontSize: 8 
                },
                styles: { fontSize: 7.5, cellPadding: 3.5 },
                columnStyles: {
                    4: { fontStyle: 'bold', textColor: combinedCrackedCredentials.length > 0 ? [185, 28, 28] : [16, 185, 129] }
                }
            });

            // Multi-page decorations
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                
                doc.saveGraphicsState();
                if (doc.GState) {
                    doc.setGState(new doc.GState({ opacity: 0.03 }));
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(45);
                    doc.setTextColor(100, 116, 139);
                } else {
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(45);
                    doc.setTextColor(248, 250, 252);
                }
                doc.text("ROBLOCKSEC", doc.internal.pageSize.width / 2, doc.internal.pageSize.height / 2, {
                    align: "center",
                    angle: 35
                });
                doc.restoreGraphicsState();
                
                if (i > 1) {
                    doc.setDrawColor(27, 78, 140);
                    doc.setLineWidth(0.5);
                    doc.line(14, 12, doc.internal.pageSize.width - 14, 12);
                    
                    doc.setFont("helvetica", "bold");
                    doc.setFontSize(8);
                    doc.setTextColor(27, 78, 140);
                    doc.text("SECURITY TACTICAL CONTROL CENTER // RECON & PORT AUDIT", 14, 9);
                }
                
                doc.setDrawColor(226, 232, 240);
                doc.setLineWidth(0.5);
                doc.line(14, doc.internal.pageSize.height - 15, doc.internal.pageSize.width - 14, doc.internal.pageSize.height - 15);
                
                doc.setFont("helvetica", "normal");
                doc.setFontSize(7.5);
                doc.setTextColor(150, 150, 150);
                doc.text("Confidential Security Audit - Generated by Command Center Recon & Port Audit Engine", 14, doc.internal.pageSize.height - 10);
                doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 25, doc.internal.pageSize.height - 10);
            }

            const companyName = (user?.name || "audit").replace(/\s+/g, "_").toLowerCase();
            const subnetClean = (scannerData.targetRange || "192.168.29.0").replace(/[\/\.]/g, "_");
            doc.save(`roblocksec_recon_${companyName}_subnet_${subnetClean}.pdf`);

        } catch (err) {
            console.error("PDF generation failed:", err);
            setNotification({
                type: "error",
                title: "Generation Failed",
                message: `Failed to compile PDF report: ${err.message}`
            });
        }
    };

  return (
    <div className="p-6 md:p-8 bg-[#0a1128] min-h-screen text-slate-200 relative">
      
      {/* 🟢 HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-white/5 pb-6 mb-8 gap-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-3">
            <Fingerprint className="text-cyan-500" size={32} />
            Bruteforce & Network Recon
          </h1>
          <p className="text-slate-400 mt-1 text-xs">Subnet sweep, device fingerprinting, full 65,535 port audit, and credential dictionary attacks.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button 
            onClick={() => {
              if (scannerData.liveHosts.length === 0 && scannerData.attackLogs.length === 0) {
                setNotification({
                  type: "error",
                  title: "Data Required",
                  message: "Perform a subnet scan or port audit first to preview a report."
                });
                return;
              }
              setIsPreviewOpen(true);
            }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 border border-blue-500 px-4 py-2 rounded-lg text-white text-xs font-bold transition-all cursor-pointer shadow-md"
          >
            <Eye size={14} />
            Preview Report
          </button>
          <button 
            onClick={generatePDF}
            className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--accent-dim)] border border-[var(--border-bright)] px-4 py-2 rounded-lg text-[var(--text-primary)] hover:text-[var(--accent-blue)] text-xs font-bold transition-all cursor-pointer"
          >
            <Download size={14} />
            Export Intel Report
          </button>
          {isAnyActive && (
            <button 
              onClick={handleStopActiveOperation}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-500 px-4 py-2 rounded-lg text-white text-xs font-bold transition-all cursor-pointer shadow-lg shadow-red-600/30 border border-red-500 animate-pulse select-none"
              title="Stop ongoing process"
            >
              <X size={14} className="stroke-[3]" />
              {isAttackActive ? "Stop Attack" : (scannerData.isAuditing ? "Stop Audit" : "Stop Scan")}
            </button>
          )}
          <div className="flex items-center gap-2 bg-slate-900 border border-white/5 px-4 py-2 rounded-lg select-none">
            <span className={`h-2 w-2 rounded-full ${isAnyActive ? 'bg-red-500 animate-ping' : 'bg-cyan-500 animate-pulse'} shadow-[0_0_10px_rgba(239,68,68,0.8)]`}></span>
            <span className="text-xs font-bold uppercase tracking-wider font-mono">
              {isAttackActive 
                ? <strong className="text-red-400">Attack Kernel Active</strong>
                : (scannerData.isAuditing 
                    ? <strong className="text-amber-400">Port Auditing</strong>
                    : (scannerData.loading 
                        ? <strong className="text-cyan-400">Subnet Sweeping</strong>
                        : <span className="text-cyan-400">Discovery Kernel Active</span>))}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* 🟢 LEFT COLUMN: Recon & Config */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          
          {/* Discovery Module */}
          <div className="bg-[#111827] p-6 rounded-xl border border-white/5 relative overflow-hidden">
            <div className="flex items-center gap-3 border-b border-white/5 pb-3 mb-4">
              <Network className="text-cyan-400" size={16} />
              <h2 className="text-xs font-bold uppercase text-white tracking-wider">Discovery Configuration</h2>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5 block">Network Interface</label>
                <CustomSelect 
                  value={scannerData.selectedIface} 
                  onChange={handleIfaceChange}
                  options={scannerData.interfaces.map(iface => ({
                    value: iface.name,
                    label: `${iface.name} (${iface.ip})`
                  }))}
                />
              </div>
              
              <div>
                <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5 block">Target Subnet (CIDR)</label>
                <input 
                  className="w-full p-3 bg-black/40 rounded-lg border border-white/10 text-cyan-400 font-mono text-xs outline-none focus:border-cyan-500 focus:bg-white/5 transition-all placeholder:text-gray-700" 
                  placeholder="e.g. 192.168.1.0/24"
                  value={scannerData.targetRange} 
                  onChange={(e) => updateScanner({targetRange: e.target.value})} 
                />
              </div>

              <div className="flex flex-col gap-2 pt-1 select-none">
                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="npcap-toggle"
                    checked={npcapEnabled}
                    disabled={npcapDetected === false}
                    onChange={(e) => setNpcapEnabled(e.target.checked)}
                    className={`w-3.5 h-3.5 accent-[#d4af37] border-white/20 rounded bg-black/40 focus:ring-0 ${npcapDetected === false ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                  />
                  <label htmlFor="npcap-toggle" className={`text-[10px] font-bold uppercase tracking-wider ${npcapDetected === false ? 'text-gray-600 cursor-not-allowed' : 'text-gray-400 cursor-pointer'}`}>
                    Enable Npcap Raw Packet Sweep
                  </label>
                </div>

                <div className="text-[9px] font-mono font-bold flex flex-col gap-1.5 mt-1">
                  {npcapDetected === true && (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-600/5 dark:bg-emerald-500/5 border border-emerald-600/10 dark:border-emerald-500/10 p-3 rounded-lg w-full select-none">
                      <span className="text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        Npcap Active & Loadable
                      </span>
                      <button 
                        onClick={() => { setForceNpcapCheck(true); setNpcapModalOpen(true); }}
                        className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white text-[9px] font-bold uppercase tracking-wider rounded transition-all shadow-sm flex items-center gap-1 cursor-pointer border border-transparent"
                        style={{ color: '#ffffff' }}
                      >
                        Diagnostics
                      </button>
                    </div>
                  )}
                  {npcapDetected === false && (
                    <div className="flex flex-col gap-2 bg-amber-500/5 border border-amber-500/10 p-3.5 rounded-lg w-full select-none">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-amber-600 dark:text-amber-400 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                          Npcap Missing - Socket Fallback
                        </span>
                        <button 
                          onClick={() => { setForceNpcapCheck(true); setNpcapModalOpen(true); }}
                          className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white text-[9px] font-bold uppercase tracking-wider rounded transition-all shadow-sm flex items-center gap-1 cursor-pointer border border-transparent"
                          style={{ color: '#ffffff' }}
                        >
                          Diagnostics
                        </button>
                      </div>
                      <span className="text-slate-500 dark:text-slate-400 text-[9px] font-normal leading-normal mt-0.5 normal-case block">
                        Using multi-threaded socket ARP sweep. Install Npcap driver for raw kernel SYN packets.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Live Subnet Scan Progress Bar & Persistent Complete Card */}
              {scannerData.loading ? (
                <div className="bg-cyan-950/40 border border-cyan-500/30 rounded-xl p-3.5 space-y-2.5 animate-in fade-in shadow-inner">
                  <div className="flex justify-between items-center text-[10px] font-mono">
                    <span className="text-cyan-400 font-bold flex items-center gap-1.5 truncate max-w-[70%]">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping shrink-0"></span>
                      <span className="truncate">{scannerData.scanMessage || "Sweeping target subnet..."}</span>
                    </span>
                    <span className="text-cyan-300 font-bold bg-cyan-500/20 px-2 py-0.5 rounded border border-cyan-500/30 font-mono">
                      {scannerData.scanProgress || 0}%
                    </span>
                  </div>
                  
                  <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden p-0.5 border border-cyan-500/20">
                    <div 
                      className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-emerald-400 rounded-full transition-all duration-300 shadow-[0_0_10px_rgba(6,182,212,0.8)]"
                      style={{ width: `${Math.min(Math.max(scannerData.scanProgress || 0, 5), 100)}%` }}
                    ></div>
                  </div>

                  <div className="grid grid-cols-2 text-[9px] text-gray-400 font-mono bg-black/30 p-2 rounded-lg border border-white/5">
                    <div>Probed: <strong className="text-white">{scannerData.scanStats?.scanned || 0} / {scannerData.scanStats?.total || 254} IPs</strong></div>
                    <div className="text-right">Active Discovered: <strong className="text-cyan-300">{scannerData.liveHosts.length} Hosts</strong></div>
                  </div>
                </div>
              ) : (scannerData.liveHosts.length > 0 && (
                <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-xl p-3 flex items-center justify-between animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-400" />
                    <div>
                      <span className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider block">Recon Sweep Complete</span>
                      <span className="text-[9px] text-gray-400 font-mono">
                        Found <strong className="text-white">{scannerData.liveHosts.length} responsive nodes</strong> across {scannerData.targetRange}
                      </span>
                    </div>
                  </div>
                  <span className="text-[9px] font-mono font-bold bg-emerald-500/10 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/20">
                    100%
                  </span>
                </div>
              ))}

              <div className="flex gap-4">
                <button 
                  onClick={handleStartScan}
                  disabled={scannerData.loading}
                  style={{ color: scannerData.loading ? 'var(--text-muted)' : '#ffffff' }}
                  className={`flex-1 py-3 rounded-lg font-bold uppercase tracking-wider text-[11px] transition-all cursor-pointer flex items-center justify-center gap-2 ${scannerData.loading ? 'bg-[var(--bg-elevated)] border border-[var(--border)] cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/20 hover:shadow-cyan-500/30'}`}
                >
                  {scannerData.loading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></span>
                      SCANNING SUBNET ({scannerData.scanProgress || 0}%)...
                    </>
                  ) : (
                    <>
                      <Zap size={14} />
                      RUN SUBNET SCAN
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Active Nodes Matrix with Rich Telemetry */}
          <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border)] overflow-hidden flex flex-col shadow-sm">
            <div className="p-4 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex justify-between items-center select-none">
              <div className="flex items-center gap-2">
                <Activity size={14} className="text-cyan-400" />
                <h2 className="text-[11px] font-bold uppercase text-[var(--text-primary)] tracking-wider">
                  Live Network Discovered Nodes
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-2.5 py-0.5 rounded border border-cyan-500/20">
                  {scannerData.liveHosts.length} Hosts Active
                </span>
                {scannerData.liveHosts.length > 0 && (
                  <button
                    onClick={() => updateScanner({ liveHosts: [], lockedTarget: null, auditData: null })}
                    className="text-[9px] font-mono text-gray-400 hover:text-red-400 bg-white/5 hover:bg-red-500/10 px-2 py-0.5 rounded border border-white/10 hover:border-red-500/30 transition-all cursor-pointer"
                    title="Clear Discovered Nodes"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            
            <div className="max-h-[380px] overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-white/10 pr-2">
              {scannerData.liveHosts.length === 0 && (
                <div className="text-center py-12 px-4 text-gray-500">
                  <Network className="mx-auto text-gray-600 mb-2 opacity-50" size={32} />
                  <p className="text-xs font-mono">// Awaiting subnet scan execution...</p>
                  <p className="text-[10px] text-gray-600 mt-1">Click "Run Subnet Scan" above to discover connected devices.</p>
                </div>
              )}

              {scannerData.liveHosts.map((host, i) => {
                const isLocked = scannerData.lockedTarget === host.ip;
                const devType = host.device_type || "Workstation / PC";
                const devName = host.hostname || `host-${host.ip.split('.').pop()}`;
                const vendor = host.vendor || "Generic Hardware";
                const mac = host.mac || "N/A";

                return (
                  <div 
                    key={i} 
                    className={`p-3 rounded-xl border transition-all cursor-pointer group flex flex-col gap-2 ${
                      isLocked 
                        ? 'bg-cyan-950/30 border-cyan-500/60 shadow-md shadow-cyan-900/20 ring-1 ring-cyan-500/40' 
                        : 'bg-[#111827] border-white/5 hover:border-cyan-500/30 hover:bg-white/5'
                    }`} 
                    onClick={() => updateScanner({ lockedTarget: host.ip, auditData: null, selectedPort: null })}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-lg ${isLocked ? 'bg-cyan-500/20 text-cyan-400' : 'bg-black/30 text-gray-400 group-hover:text-cyan-400'}`}>
                          {getDeviceIcon(devType)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-white tracking-wide">{host.ip}</span>
                            <span className="text-[10px] text-gray-400 font-mono truncate max-w-[120px]">({devName})</span>
                          </div>
                          <p className="text-[10px] text-gray-400 font-medium">{vendor}</p>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end gap-1">
                        <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border flex items-center gap-1 ${getDeviceBadgeColor(devType)}`}>
                          {devType}
                        </span>
                        <span 
                          className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded transition-all ${
                            isLocked 
                              ? 'bg-cyan-600 text-white shadow-xs' 
                              : 'text-gray-400 bg-black/40 opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isLocked ? "✓ Target Locked" : "Lock Target"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/5 pt-2 text-[9px] font-mono text-gray-400">
                      <span className="flex items-center gap-1">
                        <span className="text-gray-500">MAC:</span> 
                        <strong className="text-gray-300 font-semibold">{mac}</strong>
                      </span>
                      <span className="text-emerald-400 font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ONLINE
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* IDS / Drop Detection */}
          {firewalledHosts.length > 0 && (
            <div className="bg-red-500/5 p-4 rounded-xl border border-red-500/20">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-[10px] font-bold uppercase text-red-500 tracking-wider flex items-center gap-1.5">
                  <ShieldAlert size={14} /> Firewall Drop Detection
                </h2>
                <button 
                  onClick={() => setDismissedFirewalledHosts(prev => [...prev, ...firewalledHosts])}
                  className="text-[9px] font-mono text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 px-2 py-0.5 rounded border border-red-500/20 transition-all cursor-pointer"
                  title="Dismiss All Detected Drop Warnings"
                >
                  Dismiss All
                </button>
              </div>
              <div className="space-y-1.5">
                {firewalledHosts.map(ip => (
                  <div key={ip} className="flex items-center justify-between text-red-800 dark:text-red-400 font-bold font-mono text-xs bg-red-600/10 dark:bg-red-950/20 p-2.5 rounded-lg border border-red-600/20 dark:border-red-500/20">
                    <div className="flex items-center gap-1.5 select-none">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600 dark:bg-red-500 animate-pulse"></span>
                      {ip} 
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-red-700 dark:text-red-300 text-[10px] font-black uppercase tracking-wider select-none">FILTERED</span>
                      <button 
                        onClick={() => setDismissedFirewalledHosts(prev => [...prev, ip])}
                        className="text-red-400 hover:text-red-200 p-0.5 hover:bg-red-500/20 rounded transition-colors"
                        title="Dismiss Host"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 🟢 RIGHT COLUMN: Terminal, Port Audit & Exploit Matrix */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          
          {/* Live Terminal Stream */}
          <div className="bg-[#030712] p-5 rounded-xl border border-white/5 h-[300px] flex flex-col relative overflow-hidden">
            <div className="flex flex-wrap justify-between items-center mb-3 border-b border-white/5 pb-3 gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/80"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/80"></div>
                </div>
                <span className="text-[10px] font-bold uppercase text-gray-500 tracking-wider font-mono ml-2">Console Stream</span>

                {/* Filter Switcher: All vs Positive Only */}
                <div className="flex items-center bg-black/60 p-0.5 rounded-md border border-white/10 text-[9px] font-mono ml-1">
                  <button
                    onClick={() => setConsoleLogFilter("all")}
                    className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                      consoleLogFilter === "all"
                        ? 'bg-white/20 text-white font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    All ({scannerData.attackLogs?.length || 0})
                  </button>
                  <button
                    onClick={() => setConsoleLogFilter("positive")}
                    className={`px-2 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 ${
                      consoleLogFilter === "positive"
                        ? 'bg-emerald-600 text-white font-bold'
                        : 'text-gray-400 hover:text-emerald-400'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    Positive ({positiveLogs.length})
                  </button>
                </div>

                {scannerData.attackLogs?.length > 0 && (
                  <button 
                    onClick={() => {
                      updateScanner({ attackLogs: [] });
                      setDismissedFirewalledHosts([]);
                    }}
                    className="flex items-center gap-1 text-[9px] font-mono text-gray-400 hover:text-red-400 bg-white/5 hover:bg-red-500/10 px-2 py-0.5 rounded border border-white/10 hover:border-red-500/30 transition-all cursor-pointer"
                    title="Clear Terminal Logs"
                  >
                    <Trash2 size={10} /> Clear
                  </button>
                )}
              </div>
              
              {/* Dynamic Live Progress Bar & Stop Button in Top-Right Terminal */}
              <div className="flex items-center gap-2.5">
                {isAnyActive && (
                  <button
                    onClick={handleStopActiveOperation}
                    className="flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-500 text-white rounded-md text-[10px] font-mono font-bold uppercase tracking-wider shadow-lg shadow-red-600/30 border border-red-500 animate-pulse transition-all cursor-pointer select-none"
                    title="Stop ongoing process"
                  >
                    <X size={12} className="stroke-[3]" />
                    {isAttackActive ? "Stop Attack" : (scannerData.isAuditing ? "Stop Audit" : "Stop Scan")}
                  </button>
                )}
                <span className="text-[9px] font-mono text-gray-400 font-bold uppercase tracking-wider hidden sm:inline-block">
                  {liveProgressLabel}
                </span>
                <div className="w-28 h-1.5 bg-white/10 rounded-full overflow-hidden border border-white/10">
                  <div 
                    className={`h-full transition-all duration-300 ${liveProgressBarColor}`} 
                    style={{ width: `${liveProgressPercent}%` }}
                  ></div>
                </div>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border min-w-[42px] text-center ${
                  scannerData.isAttacking 
                    ? 'text-red-400 bg-red-500/10 border-red-500/30' 
                    : (scannerData.isAuditing 
                        ? 'text-amber-300 bg-amber-500/10 border-amber-500/30' 
                        : (liveProgressPercent === 100 
                            ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' 
                            : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'))
                }`}>
                  {liveProgressPercent}%
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 font-mono text-xs scrollbar-thin scrollbar-thumb-white/10 pr-2">
              {displayedConsoleLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-600 font-mono text-xs italic">
                  {consoleLogFilter === "positive" 
                    ? "// No positive logs captured yet. Click 'All' to view raw packet attempts."
                    : "// Terminal idle. Awaiting command execution..."}
                </div>
              ) : (
                displayedConsoleLogs.map((log, i) => {
                  let logColor = "text-slate-400";
                  let bgStyle = "";
                  if (log.includes('⚠️')) { logColor = "text-yellow-400"; bgStyle = "bg-yellow-500/5 border-l border-yellow-500 pl-2 py-0.5"; }
                  else if (log.includes('root@kali')) { logColor = "text-emerald-400"; }
                  else if (log.includes('[!] SUCCESS')) { logColor = "text-cyan-400 font-bold"; bgStyle = "bg-cyan-500/10 border-l border-cyan-400 pl-2 py-0.5"; }
                  else if (log.includes('[PORT AUDIT]')) { logColor = "text-emerald-300 font-bold"; bgStyle = "bg-emerald-500/10 border-l border-emerald-500 pl-2 py-0.5"; }
                  else if (log.includes('[DISCOVERY]')) { logColor = "text-cyan-300"; }
                  else if (log.includes('[PACKET]')) { logColor = "text-slate-500"; }
                  else if (log.includes('❌')) { logColor = "text-red-400"; bgStyle = "bg-red-500/5 border-l border-red-500 pl-2 py-0.5"; }

                  return (
                    <div key={i} className={`flex gap-2 items-start leading-relaxed ${logColor} ${bgStyle}`}>
                      <span className="opacity-95">{log}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 🔵 DEDICATED POSITIVE OUTPUTS PANEL */}
          <div className="bg-[#030914] p-5 rounded-xl border border-emerald-500/30 shadow-xl shadow-emerald-950/20 flex flex-col relative overflow-hidden transition-all duration-300">
            {/* Top ambient glowing cyber line */}
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500/0 via-emerald-400 to-emerald-500/0 opacity-70"></div>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/5 pb-3 mb-3 gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="relative flex items-center justify-center">
                  <span className={`w-2.5 h-2.5 rounded-full ${(combinedCrackedCredentials.length + positivePortFindings.length) > 0 ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'bg-emerald-600/40'}`}></span>
                  {(combinedCrackedCredentials.length + positivePortFindings.length) > 0 && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping absolute"></span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase text-white tracking-wider flex items-center gap-1.5 font-mono">
                      <ShieldCheck size={14} className="text-emerald-400" />
                      Positive Outputs & Breach Findings
                    </h3>
                    <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                      (combinedCrackedCredentials.length + positivePortFindings.length) > 0
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-xs'
                        : 'bg-white/5 text-gray-500 border-white/10'
                    }`}>
                      {combinedCrackedCredentials.length + positivePortFindings.length} Confirmed Hits
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-400 font-mono mt-0.5">
                    Real-time isolated successes: cracked credentials & open vulnerable vectors without attempt noise
                  </p>
                </div>
              </div>

              {/* View switch and actions */}
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <div className="flex items-center bg-black/60 p-0.5 rounded-lg border border-white/10 text-[9px] font-mono">
                  <button
                    onClick={() => setPositiveViewMode("cards")}
                    className={`px-2 py-1 rounded transition-all cursor-pointer ${
                      positiveViewMode === "cards" 
                        ? 'bg-emerald-600 text-white font-bold shadow-xs' 
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    Cards View
                  </button>
                  <button
                    onClick={() => setPositiveViewMode("terminal")}
                    className={`px-2 py-1 rounded transition-all cursor-pointer ${
                      positiveViewMode === "terminal" 
                        ? 'bg-emerald-600 text-white font-bold shadow-xs' 
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    Monospace Stream
                  </button>
                </div>

                {(combinedCrackedCredentials.length > 0 || positivePortFindings.length > 0 || positiveLogs.length > 0) && (
                  <>
                    <button
                      onClick={handleCopyAllPositive}
                      className="flex items-center gap-1 text-[9px] font-mono bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded transition-all cursor-pointer shadow-xs"
                      title="Copy all positive hits to clipboard"
                    >
                      {copiedIndex === "all-positive" ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                      {copiedIndex === "all-positive" ? "Copied" : "Copy All"}
                    </button>
                    <button
                      onClick={handleClearPositiveOutputs}
                      className="flex items-center gap-1 text-[9px] font-mono text-gray-400 hover:text-red-400 bg-white/5 hover:bg-red-500/10 px-2 py-1 rounded border border-white/10 hover:border-red-500/30 transition-all cursor-pointer"
                      title="Clear Positive Hits"
                    >
                      <Trash2 size={11} /> Clear
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Body */}
            {(combinedCrackedCredentials.length === 0 && positivePortFindings.length === 0 && positiveLogs.length === 0) ? (
              <div className="flex flex-col items-center justify-center py-7 px-4 text-center border border-dashed border-emerald-500/20 rounded-lg bg-emerald-950/10 min-h-[140px]">
                <div className="p-2.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-2 text-emerald-400">
                  <ShieldCheck size={22} />
                </div>
                <span className="text-xs font-bold font-mono text-gray-300 uppercase tracking-wider">
                  No Positive Outputs Yet
                </span>
                <p className="text-[10px] text-gray-400 font-mono max-w-md mt-1 leading-relaxed">
                  This dedicated section captures <strong className="text-emerald-400 font-bold">only positive outputs</strong> (verified credentials, cracked accounts, open exploitable ports). Failed packet trials and routine socket events will not clutter this view.
                </p>
                {scannerData.isAttacking ? (
                  <div className="mt-3 flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full text-[10px] font-mono text-emerald-300 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    Bruteforce attack in progress: valid credentials will automatically isolate here...
                  </div>
                ) : scannerData.isAuditing ? (
                  <div className="mt-3 flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full text-[10px] font-mono text-amber-300 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                    Port audit in progress: listening services will be captured here...
                  </div>
                ) : (
                  <span className="text-[9px] text-gray-600 font-mono mt-2">
                    // Launch an audit or credential brute force attack to generate positive hits
                  </span>
                )}
              </div>
            ) : positiveViewMode === "cards" ? (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto scrollbar-thin scrollbar-thumb-emerald-500/20 pr-1">
                {/* Cracked Credentials Cards */}
                {combinedCrackedCredentials.map((cred, idx) => (
                  <div 
                    key={`cred-${idx}`} 
                    className="p-3.5 rounded-lg border border-emerald-500/40 bg-gradient-to-r from-emerald-950/40 via-emerald-950/20 to-black/60 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                          {cred.proto || "AUTH"} : Port {cred.port || selectedPort || 22}
                        </span>
                        <span className="text-xs font-mono font-bold text-white">
                          {cred.ip}
                        </span>
                        <span className="text-[9px] font-mono text-emerald-400/90 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30 font-bold flex items-center gap-1">
                          <CheckCircle2 size={10} className="text-emerald-400" />
                          VERIFIED BREACH
                        </span>
                        {cred.timestamp && (
                          <span className="text-[9px] font-mono text-gray-500 ml-auto">
                            {cred.timestamp}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 pt-1 flex-wrap">
                        <div className="bg-black/60 px-2.5 py-1 rounded border border-white/10 text-xs font-mono">
                          <span className="text-gray-400 text-[10px]">USER: </span>
                          <strong className="text-cyan-300 font-bold">{cred.user}</strong>
                        </div>
                        <div className="bg-black/80 px-2.5 py-1 rounded border border-emerald-500/40 text-xs font-mono flex items-center gap-2 shadow-inner">
                          <span className="text-gray-400 text-[10px]">PASS: </span>
                          <strong className="text-emerald-400 font-bold tracking-wider">{cred.pass}</strong>
                          <button
                            onClick={() => handleCopyText(cred.pass, `pass-${idx}`)}
                            className="text-gray-400 hover:text-emerald-300 transition-colors cursor-pointer p-0.5 ml-1"
                            title="Copy Password"
                          >
                            {copiedIndex === `pass-${idx}` ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={() => handleCopyText(`${cred.user}:${cred.pass}`, `full-${idx}`)}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-mono font-bold uppercase tracking-wider rounded transition-all shadow-sm flex items-center gap-1 cursor-pointer border border-emerald-500"
                        title="Copy user:password string"
                      >
                        {copiedIndex === `full-${idx}` ? <Check size={11} /> : <Key size={11} />}
                        {copiedIndex === `full-${idx}` ? "Copied" : "Copy Auth"}
                      </button>
                      {scannerData.lockedTarget !== cred.ip && (
                        <button
                          onClick={() => updateScanner({ lockedTarget: cred.ip })}
                          className="px-2.5 py-1.5 bg-cyan-600/20 hover:bg-cyan-600 text-cyan-300 hover:text-white text-[10px] font-mono font-bold uppercase tracking-wider rounded transition-all border border-cyan-500/40 cursor-pointer"
                          title="Lock this target IP"
                        >
                          Lock Target
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* Open Port Positive Findings */}
                {positivePortFindings.map((portHit, idx) => (
                  <div 
                    key={`port-${idx}`} 
                    className="p-3 rounded-lg border border-cyan-500/30 bg-cyan-950/20 flex items-center justify-between gap-3 text-xs font-mono animate-in fade-in"
                  >
                    <div className="flex items-center gap-2.5">
                      <Zap size={14} className="text-cyan-400 shrink-0" />
                      <div>
                        <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block">Open Vulnerable Vector</span>
                        <span className="text-white font-bold">{portHit.target}</span>
                      </div>
                    </div>
                    <span className="text-[9px] bg-cyan-500/10 text-cyan-300 px-2 py-0.5 rounded border border-cyan-500/20 font-bold">
                      Open Listening Port
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              /* Monospace Stream View */
              <div className="space-y-1 font-mono text-xs max-h-[300px] overflow-y-auto scrollbar-thin scrollbar-thumb-emerald-500/20 pr-1">
                {positiveLogs.map((log, i) => (
                  <div 
                    key={`pos-stream-${i}`} 
                    className="flex gap-2 items-start leading-relaxed text-emerald-300 font-bold bg-emerald-500/10 border-l-2 border-emerald-400 pl-2.5 py-1 rounded-r animate-in fade-in"
                  >
                    <span className="text-emerald-500 select-none text-[10px]">HIT #{i + 1}</span>
                    <span className="opacity-95">{log}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Target Exploit & Deep Port Audit Matrix */}
          <div className="bg-[#111827] p-6 rounded-xl border border-white/5 flex-1 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/5 pb-4 mb-4 gap-3">
              <div className="flex items-center gap-3">
                <Crosshair className="text-red-400" size={18} />
                <div>
                  <h2 className="text-xs font-bold uppercase text-white tracking-wider">Target Exploit & Port Audit Matrix</h2>
                  <p className="text-[10px] text-gray-400 font-mono">
                    Locked Target: <strong className="text-cyan-400">{scannerData.lockedTarget || "None (Select a host from left matrix)"}</strong>
                  </p>
                </div>
              </div>

              {/* Port Scan Range Selector */}
              <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-lg border border-white/10 select-none">
                <button
                  type="button"
                  onClick={() => setAuditMode("top100")}
                  className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    auditMode === "top100" 
                      ? 'bg-cyan-600 text-white shadow-xs' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Top 100
                </button>
                <button
                  type="button"
                  onClick={() => setAuditMode("top1000")}
                  className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    auditMode === "top1000" 
                      ? 'bg-cyan-600 text-white shadow-xs' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Top 1,000
                </button>
                <button
                  type="button"
                  onClick={() => setAuditMode("all65535")}
                  className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    auditMode === "all65535" 
                      ? 'bg-amber-600 text-white shadow-xs' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  All 65,535
                </button>
              </div>
            </div>

            {/* Live Port Audit Progress Bar */}
            {scannerData.isAuditing && (
              <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-4 mb-4 space-y-2 animate-in fade-in">
                <div className="flex justify-between items-center text-[10px] font-mono">
                  <span className="text-amber-400 font-bold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                    {scannerData.auditMessage || `Auditing ${auditMode.toUpperCase()} ports on ${scannerData.lockedTarget}...`}
                  </span>
                  <span className="text-amber-300 font-bold bg-amber-500/20 px-2.5 py-0.5 rounded border border-amber-500/30">
                    {scannerData.auditProgress || 0}%
                  </span>
                </div>
                
                <div className="w-full h-2.5 bg-black/60 rounded-full overflow-hidden p-0.5 border border-amber-500/20">
                  <div 
                    className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 rounded-full transition-all duration-300 shadow-[0_0_12px_rgba(245,158,11,0.8)]"
                    style={{ width: `${Math.min(Math.max(scannerData.auditProgress || 0, 5), 100)}%` }}
                  ></div>
                </div>

                <div className="grid grid-cols-3 text-center gap-2 pt-1 text-[9px] font-mono text-gray-400">
                  <div className="bg-black/30 p-1.5 rounded border border-white/5">
                    Scanned: <strong className="text-white">{scannerData.auditStats?.scanned?.toLocaleString() || 0} / {scannerData.auditStats?.total?.toLocaleString() || 100}</strong>
                  </div>
                  <div className="bg-black/30 p-1.5 rounded border border-white/5">
                    Open Ports: <strong className="text-emerald-400">{scannerData.auditStats?.open_found || 0} Found</strong>
                  </div>
                  <div className="bg-black/30 p-1.5 rounded border border-white/5 truncate">
                    Current Probe: <strong className="text-amber-300">Port {scannerData.auditStats?.current_port || 0}</strong>
                  </div>
                </div>
              </div>
            )}
            
            {/* Audit Results Services Grid */}
            {scannerData.auditData && !selectedPort && (
              <div className="animate-in fade-in space-y-4">
                <div className="flex items-center justify-between bg-black/30 p-3 rounded-lg border border-white/5">
                  <span className="text-xs font-mono text-gray-300">
                    Audit target: <strong className="text-cyan-400">{scannerData.lockedTarget}</strong> ({scannerData.auditData.services?.length || 0} open services)
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    Deep Audit Complete
                  </span>
                </div>

                {scannerData.auditData.services.length === 0 ? (
                  <div className="w-full text-center py-8 bg-black/20 border border-white/5 rounded-lg">
                    <ShieldCheck className="mx-auto text-emerald-500 mb-2" size={28} />
                    <p className="text-xs font-mono text-gray-400">No open listening ports found on {scannerData.lockedTarget}.</p>
                    <p className="text-[10px] text-gray-500 mt-1">No services (SSH/HTTP/FTP/SMB) are actively listening on the scanned ports.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[320px] overflow-y-auto pr-1">
                    {scannerData.auditData.services.map((s, i) => {
                      const isTargeted = scannerData.auditData.bruteforce_ports.includes(s.port);
                      const isHighRisk = s.risk === "HIGH";

                      return (
                        <div 
                          key={i} 
                          className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 relative overflow-hidden transition-all ${
                            isTargeted
                              ? 'bg-red-950/20 border-red-500/30 hover:border-red-500/60'
                              : 'bg-emerald-950/10 border-emerald-500/20 hover:border-emerald-500/40'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-lg font-black text-white">{s.port}</span>
                                <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                                  isHighRisk ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                                }`}>
                                  {s.risk || "LOW"}
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-cyan-300 mt-0.5">{s.name || "UNKNOWN SERVICE"}</p>
                              <p className="text-[9px] text-gray-400 font-mono">{s.version || "Active Service"}</p>
                            </div>

                            {isTargeted && (
                              <span className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 border border-red-500/30">
                                Exploit Vector
                              </span>
                            )}
                          </div>

                          {s.banner && (
                            <div className="bg-black/40 p-2 rounded text-[9px] font-mono text-gray-400 truncate border border-white/5" title={s.banner}>
                              <span className="text-gray-500">Banner:</span> {s.banner}
                            </div>
                          )}
                          
                          {isTargeted ? (
                            <button 
                              onClick={() => setSelectedPort(s.port)} 
                              className="w-full bg-red-600 hover:bg-red-500 text-white text-[10px] py-2 rounded-lg font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                            >
                              <Crosshair size={12} />
                              Target Port {s.port}
                            </button>
                          ) : (
                            <div 
                              className="w-full text-center text-[9px] py-1.5 border border-emerald-500/20 text-emerald-400 rounded-lg font-bold uppercase tracking-wider bg-emerald-500/5"
                            >
                              Audited Service
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Selected Port Attack Configuration Panel */}
            {selectedPort && (
              <div className="bg-[var(--bg-elevated)] p-6 rounded-xl border border-red-500/30 shadow-inner">
                <div className="flex justify-between items-center border-b border-[var(--border)] pb-3 mb-4 select-none">
                  <h3 className="text-xs font-bold uppercase text-red-400 flex items-center gap-2 tracking-wider">
                    <Lock size={14} />
                    Configuration: Port {selectedPort}
                  </h3>
                  <button 
                    onClick={() => { setSelectedPort(null); setUploadError(""); }} 
                    className="text-[var(--text-secondary)] hover:text-white hover:bg-red-600 hover:border-red-600 p-1.5 rounded-full transition-all cursor-pointer border border-[var(--border)] flex items-center justify-center shadow-xs"
                    title="Close Configuration"
                  >
                    <X size={12} />
                  </button>
                </div>

                {/* Target Username Input */}
                <div className="mb-4">
                  <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5 block flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Key size={12} className="text-cyan-400"/> Target User Account
                    </span>
                    <span className="text-[9px] text-gray-500 font-mono font-normal">
                      Leave blank for all default accounts
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. msfadmin, root, admin, or leave blank"
                    value={targetUsername}
                    onChange={(e) => setTargetUsername(e.target.value)}
                    className="w-full p-2.5 bg-black/40 rounded-lg border border-white/10 text-white font-mono text-xs outline-none focus:border-cyan-500 transition-all placeholder:text-gray-600"
                  />
                  <span className="text-[9px] text-gray-400 font-mono mt-1 block">
                    Default accounts tested: msfadmin, root, admin, user, service, postgres...
                  </span>
                </div>
                
                <div className="flex gap-4 mb-4 select-none">
                  <button onClick={() => { setWordlistConfig({...wordlistConfig, useCustom: false}); setUploadError(""); }} 
                      style={{ color: !wordlistConfig.useCustom ? '#ffffff' : 'var(--text-muted)' }}
                      className={`flex-1 py-3 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all cursor-pointer ${!wordlistConfig.useCustom ? 'bg-cyan-600 text-white border-cyan-500 shadow-md' : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--border-bright)]'}`}>
                    Default Wordlist
                  </button>
                  <button onClick={() => { setWordlistConfig({...wordlistConfig, useCustom: true}); setUploadError(""); }} 
                      style={{ color: wordlistConfig.useCustom ? '#ffffff' : 'var(--text-muted)' }}
                      className={`flex-1 py-3 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all cursor-pointer ${wordlistConfig.useCustom ? 'bg-cyan-600 text-white border-cyan-500 shadow-md' : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--border-bright)]'}`}>
                    Custom Wordlist
                  </button>
                </div>

                {wordlistConfig.useCustom && (
                  <div className="flex flex-col gap-2 mb-4">
                    <input 
                      type="file" 
                      accept=".txt" 
                      onChange={handleFileUpload} 
                      className="hidden" 
                      id="file-upload" 
                    />
                    <label htmlFor="file-upload" className="w-full p-6 border-2 border-dashed border-cyan-600/30 dark:border-cyan-500/30 bg-cyan-600/5 dark:bg-cyan-500/5 hover:bg-cyan-600/10 dark:hover:bg-cyan-500/10 hover:border-cyan-600/50 dark:hover:border-cyan-500/50 rounded-xl cursor-pointer transition-all flex flex-col items-center justify-center gap-2 group shadow-inner select-none">
                      <div className="p-2 bg-cyan-600/10 dark:bg-cyan-500/10 rounded-lg group-hover:scale-110 group-hover:bg-cyan-600/20 dark:group-hover:bg-cyan-500/20 transition-all">
                        <Upload size={18} className="text-cyan-700 dark:text-cyan-400"/>
                      </div>
                      <div className="text-center">
                        <span className="block text-xs font-black uppercase text-cyan-800 dark:text-cyan-300 tracking-wider">
                          {wordlistConfig.file ? `Loaded: ${wordlistConfig.file.name}` : "Select wordlist file"}
                        </span>
                        <span className="block text-[9px] font-bold text-cyan-700/60 dark:text-cyan-400/50 uppercase tracking-widest mt-1">
                          {wordlistConfig.file ? `${wordlistConfig.passwords.length} payloads loaded` : "Plain text dictionary (.txt)"}
                        </span>
                      </div>
                    </label>
                    {uploadError && <p className="text-red-500 text-[9px] font-bold tracking-wider uppercase">{uploadError}</p>}
                  </div>
                )}

                {scannerData.isAttacking ? (
                  <button onClick={stopAttack} 
                    style={{ color: '#ffffff' }}
                    className="w-full bg-red-600 hover:bg-red-550 border border-transparent py-3 rounded-lg font-bold uppercase tracking-wider text-xs text-white transition-all flex items-center justify-center gap-1.5 mt-2 cursor-pointer"
                  >
                    ✕ Stop Attack
                  </button>
                ) : (
                  <button onClick={executeAttack} 
                    style={{ color: '#ffffff' }}
                    className="w-full bg-red-600 hover:bg-red-500 text-white py-3 rounded-lg font-bold uppercase tracking-wider text-xs transition-all cursor-pointer shadow-lg shadow-red-600/20 hover:shadow-red-500/30 border border-transparent flex items-center justify-center gap-2">
                    <Crosshair size={14} />
                    Launch {scannerData.auditData?.services.find(s => s.port === selectedPort)?.name?.toUpperCase() || "PORT"} Attack
                  </button>
                )}
              </div>
            )}
            
            {!selectedPort && (
              <button 
                disabled={!scannerData.lockedTarget || scannerData.isAuditing} 
                onClick={handleAudit} 
                style={{ color: !scannerData.lockedTarget || scannerData.isAuditing ? 'var(--text-muted)' : '#ffffff' }}
                className={`w-full mt-4 py-3.5 rounded-lg font-bold uppercase text-xs tracking-wider transition-all cursor-pointer border flex items-center justify-center gap-2
                  ${!scannerData.lockedTarget || scannerData.isAuditing
                    ? 'bg-[var(--bg-elevated)] border-[var(--border)] cursor-not-allowed'
                    : 'bg-cyan-600 hover:bg-cyan-500 text-white border-transparent shadow-lg shadow-cyan-600/20 hover:shadow-cyan-500/30'}`}
              >
                {scannerData.isAuditing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    AUDITING {auditMode.toUpperCase()} PORTS ({scannerData.auditProgress || 0}%)...
                  </>
                ) : (
                  <>
                    <Zap size={14} />
                    Audit Locked Target ({auditMode === "all65535" ? "All 65,535 Ports" : (auditMode === "top1000" ? "Top 1,000 Ports" : "Top 100 Ports")})
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <NpcapCheckModal 
        isOpen={npcapModalOpen} 
        onClose={() => {
          setNpcapModalOpen(false);
          setForceNpcapCheck(false);
        }} 
        onDetected={handleNpcapDetected}
        forceCheck={forceNpcapCheck}
      />

      {notification && (
        <div className="fixed bottom-6 left-6 z-[60] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-5 shadow-2xl font-mono text-xs">
          <div className="flex justify-between items-start mb-2.5 border-b border-[var(--border)] pb-2 select-none">
            <h4 className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${notification.type === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
              {notification.type === 'success' ? '✓ ' : '✕ '}{notification.title}
            </h4>
            <button onClick={() => setNotification(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors text-[9px] font-bold cursor-pointer">✕</button>
          </div>
          <p className="text-[var(--text-secondary)] text-[11px] leading-relaxed normal-case break-all">
            {notification.message}
          </p>
        </div>
      )}

      {/* 🔴 FLOATING EMERGENCY STOP PILL WHEN SOMETHING IS GOING ON */}
      {isAnyActive && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-red-950/95 border border-red-500/50 backdrop-blur-md px-4 py-2.5 rounded-xl shadow-2xl shadow-red-950/60 animate-in fade-in slide-in-from-bottom-4 select-none">
          <div className="relative flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping absolute"></span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-mono font-bold text-red-200">
              {isAttackActive 
                ? "Attack In Progress" 
                : (scannerData.isAuditing ? "Port Audit In Progress" : "Subnet Recon Active")}
            </span>
            <span className="text-[9px] font-mono text-red-300/80">
              {scannerData.lockedTarget ? `Target: ${scannerData.lockedTarget}` : scannerData.targetRange}
            </span>
          </div>
          <button
            onClick={handleStopActiveOperation}
            className="ml-2 flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-red-600/40 border border-red-500"
          >
            <X size={13} className="stroke-[3]" />
            Stop
          </button>
        </div>
      )}

      <ReportPreviewModal 
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        type="bruteforce"
        data={{
          targetRange: scannerData.targetRange,
          selectedIface: scannerData.selectedIface,
          liveHosts: scannerData.liveHosts,
          lockedTarget: scannerData.lockedTarget,
          auditData: scannerData.auditData,
          targetedPort: selectedPort || (combinedCrackedCredentials[0]?.port) || null,
          crackedCredentials: combinedCrackedCredentials,
          positiveFindings: positivePortFindings,
          positiveLogs: positiveLogs,
          attackLogs: positiveLogs
        }}
        onDownload={generatePDF}
      />
    </div>
  );
};

export default Scanner;