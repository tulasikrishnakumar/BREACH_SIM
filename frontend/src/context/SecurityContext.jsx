import React, { createContext, useState, useContext, useEffect } from 'react';
import API from '../services/api';
import { getWsBaseUrl } from '../config/apiConfig';

const SecurityContext = createContext();

export const SecurityProvider = ({ children }) => {
    // 🟢 EXISTING: DDoS State (with session persistence)
    const [ddosData, setDdosData] = useState(() => {
        const defaults = {
            targetIp: "", logs: [], packetCount: 0, isRunning: false, attackType: "SYN Flood", url: "", duration: 60
        };
        try {
            const cached = sessionStorage.getItem("cached_ddos_data");
            if (cached) {
                const parsed = JSON.parse(cached);
                return { ...defaults, ...parsed, isRunning: false };
            }
        } catch (_) {}
        return defaults;
    });

    useEffect(() => {
        try {
            sessionStorage.setItem("cached_ddos_data", JSON.stringify({
                targetIp: ddosData.targetIp,
                logs: (ddosData.logs || []).slice(0, 100),
                packetCount: ddosData.packetCount,
                attackType: ddosData.attackType,
                url: ddosData.url,
                duration: ddosData.duration
            }));
        } catch (_) {}
    }, [ddosData.targetIp, ddosData.logs, ddosData.packetCount, ddosData.attackType, ddosData.url, ddosData.duration]);

    // 🟢 EXISTING: Sandbox State (with session persistence)
    const [sandboxData, setSandboxData] = useState(() => {
        const defaults = {
            selectedFile: null,
            selectedOS: "Windows 10 Pro",
            isRunning: false,
            logs: [],
            analysisReport: null
        };
        try {
            const cached = sessionStorage.getItem("cached_sandbox_data");
            if (cached) {
                const parsed = JSON.parse(cached);
                return { ...defaults, ...parsed, isRunning: false };
            }
        } catch (_) {}
        return defaults;
    });

    useEffect(() => {
        try {
            sessionStorage.setItem("cached_sandbox_data", JSON.stringify({
                selectedOS: sandboxData.selectedOS,
                logs: (sandboxData.logs || []).slice(0, 100),
                analysisReport: sandboxData.analysisReport
            }));
        } catch (_) {}
    }, [sandboxData.selectedOS, sandboxData.logs, sandboxData.analysisReport]);

    // 🔵 NEW: Phishing (Breach Simulation) State
    const [phishingData, setPhishingData] = useState({
        users: [], 
        logs: [], 
        campaignId: "",
        campaignName: "",
        subject: "",
        emails: []
    });

    // 🔵 NEW: Bruteforce & Network Scanner State (with full session persistence)
    const [scannerData, setScannerData] = useState(() => {
        const defaults = {
            interfaces: [],
            selectedIface: "",
            targetRange: "192.168.29.0/24",
            liveHosts: [],
            lockedTarget: null,
            auditData: null,
            attackLogs: [],
            crackedCredentials: [],
            isAttacking: false,
            loading: false,
            isAuditing: false,
            scanProgress: 0,
            scanMessage: "",
            scanStats: { scanned: 0, total: 254, live_count: 0, current_ip: "" },
            auditProgress: 0,
            auditMessage: "",
            auditMode: "top100",
            auditStats: { scanned: 0, total: 0, open_found: 0, current_port: 0 },
            attackProgress: 0,
            activeOperation: "idle" // "scan" | "audit" | "attack" | "idle"
        };
        try {
            const cached = sessionStorage.getItem("cached_scanner_data");
            if (cached) {
                const parsed = JSON.parse(cached);
                return {
                    ...defaults,
                    liveHosts: Array.isArray(parsed.liveHosts) ? parsed.liveHosts : [],
                    lockedTarget: parsed.lockedTarget || null,
                    auditData: parsed.auditData || null,
                    attackLogs: Array.isArray(parsed.attackLogs) ? parsed.attackLogs.slice(0, 200) : [],
                    crackedCredentials: Array.isArray(parsed.crackedCredentials) ? parsed.crackedCredentials : [],
                    targetRange: parsed.targetRange || defaults.targetRange,
                    selectedIface: parsed.selectedIface || "",
                    auditMode: parsed.auditMode || "top100"
                };
            }
        } catch (_) {}
        return defaults;
    });

    // Persist scanner data across browser reloads
    useEffect(() => {
        try {
            const dataToSave = {
                liveHosts: scannerData.liveHosts,
                lockedTarget: scannerData.lockedTarget,
                auditData: scannerData.auditData,
                attackLogs: (scannerData.attackLogs || []).slice(0, 200),
                crackedCredentials: scannerData.crackedCredentials,
                targetRange: scannerData.targetRange,
                selectedIface: scannerData.selectedIface,
                auditMode: scannerData.auditMode
            };
            sessionStorage.setItem("cached_scanner_data", JSON.stringify(dataToSave));
        } catch (_) {}
    }, [
        scannerData.liveHosts,
        scannerData.lockedTarget,
        scannerData.auditData,
        scannerData.attackLogs,
        scannerData.crackedCredentials,
        scannerData.targetRange,
        scannerData.selectedIface,
        scannerData.auditMode
    ]);

    // 🔵 Persistent Summary Operations Data
    const [summaryData, setSummaryData] = useState({
        total_campaigns: 0,
        total_events: 0,
        phishing_stats: { sent: 0, opened: 0, clicked: 0, submitted: 0 },
        sandbox_events: 0,
        bruteforce_events: 0,
        live_logs: [],
        active_campaign: null,
        latest_campaign: "None",
        last_detonated_file: "None"
    });

    // Persistent background WebSocket listener
    useEffect(() => {
        let ws = null;
        let isCurrent = true;

        const connect = () => {
            if (!isCurrent) return;
            ws = new WebSocket(getWsBaseUrl());
            
            ws.onmessage = (event) => {
                if (!isCurrent) return;
                try {
                    const message = JSON.parse(event.data);
                    let newLog = null;
                    
                    if (message.type === "campaign_update") {
                        API.get("/dashboard/summary").then(res => {
                            if (isCurrent) setSummaryData(res.data);
                        }).catch(e => console.error(e));
                    }
                    
                    // ── Update individual sub-module states in real-time ──
                    if (message.type === "sandbox_status") {
                        setSandboxData(prev => ({ ...prev, isRunning: message.active, logs: [`[SYSTEM] ${message.message}`, ...prev.logs] }));
                    }
                    if (message.type === "sandbox_log") {
                        setSandboxData(prev => ({ ...prev, logs: [message.message, ...prev.logs] }));
                    }

                    // ── Subnet Scanner Real-Time Events ──
                    if (message.type === "scan_progress") {
                        setScannerData(prev => ({
                            ...prev,
                            scanProgress: message.progress ?? prev.scanProgress,
                            scanMessage: message.message || prev.scanMessage,
                            scanStats: {
                                scanned: message.scanned !== undefined ? message.scanned : (prev.scanStats?.scanned || 0),
                                total: message.total !== undefined ? message.total : (prev.scanStats?.total || 254),
                                live_count: message.live_count !== undefined ? message.live_count : prev.liveHosts.length,
                                current_ip: message.current_ip || (prev.scanStats?.current_ip || "")
                            },
                            loading: message.progress < 100,
                            activeOperation: message.progress < 100 ? "scan" : (prev.activeOperation === "scan" ? "idle" : prev.activeOperation)
                        }));
                    }
                    if (message.type === "scan_host_discovered" && message.host) {
                        setScannerData(prev => {
                            const exists = prev.liveHosts.some(h => h.ip === message.host.ip);
                            if (exists) return prev;
                            return {
                                ...prev,
                                liveHosts: [...prev.liveHosts, message.host]
                            };
                        });
                    }

                    // ── Target Port Audit Real-Time Events ──
                    if (message.type === "audit_progress") {
                        setScannerData(prev => ({
                            ...prev,
                            auditProgress: message.progress ?? prev.auditProgress,
                            auditMessage: message.message || prev.auditMessage,
                            isAuditing: message.progress < 100,
                            auditStats: {
                                scanned: message.scanned ?? prev.auditStats.scanned,
                                total: message.total ?? prev.auditStats.total,
                                open_found: message.open_found ?? prev.auditStats.open_found,
                                current_port: message.current_port ?? prev.auditStats.current_port
                            },
                            activeOperation: message.progress < 100 ? "audit" : (prev.activeOperation === "audit" ? "idle" : prev.activeOperation)
                        }));
                    }
                    if (message.type === "audit_port_discovered") {
                        setScannerData(prev => {
                            const newLogEntry = `[PORT AUDIT] Open Port Discovered: ${message.ip || "Target"}:${message.port}`;
                            return {
                                ...prev,
                                attackLogs: [newLogEntry, ...prev.attackLogs].slice(0, 100)
                            };
                        });
                    }

                    // ── SSH Bruteforce Real-Time Events ──
                    if (message.type === "bruteforce_status") {
                        setScannerData(prev => ({ 
                            ...prev, 
                            isAttacking: message.active,
                            activeOperation: message.active ? "attack" : "idle"
                        }));
                    }
                    if (["execution_step", "bruteforce_attempt", "bruteforce_success"].includes(message.type)) {
                        setScannerData(prev => {
                            let formattedLog = "";
                            let isAttacking = prev.isAttacking;
                            let attackProgress = prev.attackProgress;
                            let activeOp = prev.activeOperation;
                            let crackedList = prev.crackedCredentials || [];
                            
                            if (message.type === "execution_step") {
                                const cmd = message.command || "";
                                const prefix = cmd.includes("⚠️") || cmd.includes("Recommendation:") || cmd.includes("✓") ? "" : "root@kali:~$ ";
                                
                                const isTerminated = (
                                    cmd.includes("AUDIT HALTED") ||
                                    cmd.includes("Audit Complete") ||
                                    cmd.includes("is closed") ||
                                    cmd.includes("Connection refused") ||
                                    (message.progress === 100 && cmd.includes("COMPLETE"))
                                ) && !cmd.includes("Continuing");

                                const isAttackStep = cmd.includes("_AUTH →") || cmd.includes("Credential Audit");

                                formattedLog = `${prefix}${cmd}`;
                                if (isTerminated) {
                                    isAttacking = false;
                                    activeOp = "idle";
                                } else if (isAttackStep) {
                                    isAttacking = true;
                                    activeOp = "attack";
                                    if (message.progress !== undefined) attackProgress = message.progress;
                                } else if (message.status === "scanning") {
                                    activeOp = "scan";
                                } else if (message.status === "initializing" || message.status === "auditing") {
                                    activeOp = "audit";
                                } else if (isAttacking && message.progress !== undefined) {
                                    attackProgress = message.progress;
                                }
                            } else if (message.type === "bruteforce_attempt") {
                                formattedLog = `[PACKET] TCP_SYN → ${message.ip}:${message.port} (AUTH: ${message.user}:${message.pass})`;
                                activeOp = "attack";
                                isAttacking = true;
                                if (message.progress !== undefined) attackProgress = message.progress;
                            } else if (message.type === "bruteforce_success") {
                                formattedLog = `[!] SUCCESS: ${message.creds?.user}:${message.creds?.pass} CRACKED ON ${message.ip}`;
                                isAttacking = false;
                                attackProgress = 100;
                                activeOp = "idle";
                                if (message.creds) {
                                    const matchCred = message.creds;
                                    const exists = crackedList.some(c => 
                                        c.ip === matchCred.ip && 
                                        c.port === matchCred.port && 
                                        c.user === matchCred.user && 
                                        c.pass === matchCred.pass
                                    );
                                    if (!exists) {
                                        crackedList = [matchCred, ...crackedList];
                                    }
                                }
                            }
                            
                            return {
                                ...prev,
                                attackLogs: [formattedLog, ...prev.attackLogs].slice(0, 100),
                                crackedCredentials: crackedList,
                                isAttacking,
                                attackProgress,
                                activeOperation: isAttacking ? "attack" : activeOp
                            };
                        });
                    }

                    if (message.type === "ddos_status") {
                        setDdosData(prev => ({
                            ...prev,
                            isRunning: message.active,
                            logs: [`[SYSTEM] ${message.message}`, ...prev.logs]
                        }));
                    }
                    if (message.type === "ddos_packet") {
                        setDdosData(prev => ({
                            ...prev,
                            packetCount: message.count,
                            logs: [`[TRAFFIC] OUTBOUND → ${message.count.toLocaleString()} PKTS`, ...prev.logs.slice(0, 100)]
                        }));
                    }
                    
                    setSummaryData(prev => {
                        const updated = { ...prev, phishing_stats: { ...prev.phishing_stats } };
                        
                        // ── Phishing ──
                        if (message.type === "sent") { updated.phishing_stats.sent += 1; updated.total_events += 1; newLog = `[PHISHING] Email sent to ${message.email}`; }
                        if (message.type === "opened") { updated.phishing_stats.opened += 1; updated.total_events += 1; newLog = `[PHISHING] Email opened`; }
                        if (message.type === "clicked") { updated.phishing_stats.clicked += 1; newLog = `[PHISHING] Link clicked`; }
                        if (message.type === "submitted") { updated.phishing_stats.submitted += 1; updated.total_events += 1; newLog = `[CRITICAL] Credentials captured!`; }
                        
                        // ── Sandbox ──
                        if (message.type === "sandbox_status" || message.type === "sandbox_log") {
                            updated.sandbox_events += 1;
                            updated.total_events += 1;
                            newLog = `[SANDBOX] ${message.message}`;
                            if (message.type === "sandbox_status") {
                                const match = message.message.match(/Target:\s*([^\s(]+)/);
                                if (match) {
                                    updated.last_detonated_file = match[1];
                                }
                            }
                        }
                        
                        // ── Bruteforce / Scanner ──
                        if (["execution_step", "bruteforce_attempt", "bruteforce_success"].includes(message.type)) {
                            updated.bruteforce_events += 1;
                            updated.total_events += 1;
                            if (message.command) newLog = `[BRUTEFORCE] ${message.command}`;
                            if (message.type === "bruteforce_success") newLog = `[CRITICAL] Credentials found for ${message.ip}!`;
                        }
                        
                        // ── DDoS ──
                        if (message.type === "ddos_status") {
                            updated.total_events += 1;
                            newLog = `[DDOS] ${message.message}`;
                        }
                        if (message.type === "ddos_packet") {
                            newLog = `[DDOS] ${message.count?.toLocaleString()} pkts → ${message.target}`;
                        }
                        
                        if (newLog) {
                            updated.live_logs = [newLog, ...updated.live_logs].slice(0, 30);
                        }
                        
                        return updated;
                    });
                } catch (e) {
                    console.error("WS background parse error:", e);
                }
            };
            
            ws.onopen = () => {
                // Connection established
            };
            
            ws.onerror = () => {
                // Handle cold-start or temporary disconnect gracefully
            };
            
            ws.onclose = () => {
                if (isCurrent) {
                    setTimeout(connect, 3000);
                }
            };
        };
        
        connect();
        return () => {
            isCurrent = false;
            if (ws) {
                ws.onclose = null;
                ws.onerror = null;
                ws.onmessage = null;
                if (ws.readyState === WebSocket.OPEN) {
                    try { ws.close(); } catch (_) {}
                } else if (ws.readyState === WebSocket.CONNECTING) {
                    ws.onopen = () => {
                        try { ws.close(); } catch (_) {}
                    };
                }
            }
        };
    }, []);

    return (
        <SecurityContext.Provider value={{ 
            ddosData, setDdosData, 
            sandboxData, setSandboxData,
            phishingData, setPhishingData,
            scannerData, setScannerData,
            summaryData, setSummaryData
        }}>
            {children}
        </SecurityContext.Provider>
    );
};

export const useSecurity = () => useContext(SecurityContext);