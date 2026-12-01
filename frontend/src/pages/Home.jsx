import { useEffect, useState, useRef, useContext } from "react";
import { Link } from "react-router-dom";
import { Shield, Target, Building, Crosshair, FileText, Activity, GraduationCap, Zap, Award, Mail, ArrowUpRight, Cpu, HardDrive, Wifi, Users } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell } from "recharts";
import { AuthContext } from "../context/AuthContext";
import { useSecurity } from "../context/SecurityContext";
import API from "../services/api";
import Chart from "../components/Chart";
import VectorRadar from "../components/VectorRadar";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ReportPreviewModal from "../components/ReportPreviewModal";

export default function Home() {
  const { user } = useContext(AuthContext);
  const { sandboxData, scannerData, ddosData, setDdosData, summaryData, setSummaryData } = useSecurity();
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDark, setIsDark] = useState(document.documentElement.classList.contains("dark"));

  const [campaigns, setCampaigns] = useState([]);
  const [reportSelectModal, setReportSelectModal] = useState({
    isOpen: false,
    actionType: "", // "preview"
    selectionType: "all", // "all" | "selected"
    tempSelectedIds: [],
  });
  const [compiledCampaignIds, setCompiledCampaignIds] = useState("all");
  const [compiledCampaigns, setCompiledCampaigns] = useState([]);
  const [notification, setNotification] = useState(null);

  const [cpuStress, setCpuStress] = useState(0);
  const [memoryBuffer, setMemoryBuffer] = useState(0);
  const [networkThru, setNetworkThru] = useState(0.0);
  const [activeThreads, setActiveThreads] = useState(0);
  const lastNetRef = useRef({ bytes: 0, time: Date.now() });

  useEffect(() => {
    let isMounted = true;
    const fetchSystemMetrics = async () => {
      try {
        const res = await API.get("/dashboard/system-metrics");
        if (!isMounted || !res.data) return;
        const d = res.data;
        setCpuStress(d.cpu_percent || 0);
        setMemoryBuffer(d.memory_percent || 0);
        setActiveThreads(d.active_threads || 0);

        const now = Date.now();
        const totalBytes = (d.bytes_sent || 0) + (d.bytes_recv || 0);
        if (lastNetRef.current.bytes > 0 && now > lastNetRef.current.time) {
          const deltaSec = (now - lastNetRef.current.time) / 1000;
          const deltaMB = (totalBytes - lastNetRef.current.bytes) / (1024 * 1024);
          if (deltaSec > 0 && deltaMB >= 0) {
            setNetworkThru(parseFloat((deltaMB / deltaSec).toFixed(2)));
          }
        }
        lastNetRef.current = { bytes: totalBytes, time: now };
      } catch (_) {}
    };

    fetchSystemMetrics();
    const timer = setInterval(fetchSystemMetrics, 2000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    // Dynamic theme observer
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const fetchData = async () => {
      try {
        const [summaryRes, timelineRes, phishingDetailsRes, campaignsRes] = await Promise.all([
          API.get("/dashboard/summary"),
          API.get("/dashboard/timeline"),
          API.get("/dashboard/phishing/all/details"),
          API.get("/dashboard/campaigns")
        ]);
        
        const summary = summaryRes.data || {};
        const campaignsList = campaignsRes.data || [];
        setCampaigns(campaignsList);
        setCompiledCampaigns(campaignsList);
        
        // Populate DDoS packetCount from backend cache if not actively running
        if (summary.ddos_packets > 0 && !ddosData.isRunning) {
          setDdosData(prev => ({ ...prev, packetCount: summary.ddos_packets }));
        }

        setSummaryData(prev => ({
          ...prev,
          ...summary,
          phishing_details: phishingDetailsRes.data || []
        }));

        const timelineData = timelineRes.data || {};
        const formatted = Object.entries(timelineData).map(([date, count]) => ({
          date,
          count
        }));
        setTimeline(formatted);
      } catch (err) {
        console.error("Fetch Error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    return () => {
      observer.disconnect();
    };
  }, [setSummaryData]);

  const bruteforceAttempts = scannerData.attackLogs.filter(log => log.includes('[PACKET]')).length;
  const bruteforceBreaches = scannerData.attackLogs.filter(log => log.includes('[!] SUCCESS')).length;
  const sandboxCritical = sandboxData.logs.filter(log => log.includes('[CRITICAL]')).length;

  const scoreDeductions = (summaryData.phishing_stats.submitted * 10) + (bruteforceBreaches * 20) + (sandboxCritical * 5);
  const securityScore = Math.max(0, 100 - scoreDeductions);
  
  let scoreColor = "text-emerald-500";
  let scoreBg = "bg-emerald-500";
  if (securityScore < 75) { scoreColor = "text-amber-500"; scoreBg = "bg-amber-500"; }
  if (securityScore < 50) { scoreColor = "text-red-500"; scoreBg = "bg-red-500"; }

  const generatePDF = async () => {
    const doc = new jsPDF();
    const getNextY = (margin = 12, fallback = 25) => {
      if (doc.lastAutoTable && typeof doc.lastAutoTable.finalY === 'number') {
        return doc.lastAutoTable.finalY + margin;
      }
      return fallback;
    };

    try {
      const logoImg = await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = "/logo.png";
      });
      if (logoImg) {
        doc.addImage(logoImg, "PNG", doc.internal.pageSize.width - 52, 8, 38, 14);
      }
    } catch (_) {}
    
    // Theme colors matching ReportLab PDF style
    const NAVY = [11, 19, 43];
    const BLUE = [27, 78, 140];
    const RED = [217, 64, 64];
    const EMERALD = [16, 185, 129];
    const LIGHT_GREY = [248, 250, 252];
    const BORDER_GREY = [226, 232, 240];
    const TEXT_MAIN = [30, 41, 59];

    // Document Title & Organization Info
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text("COMPREHENSIVE AUDIT & THREAT REPORT", 14, 25);
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const scopeLabel = compiledCampaignIds === "all" ? "ALL CAMPAIGNS" : `CAMPAIGN(S): ${compiledCampaignIds}`;
    doc.text(`GENERATE TIME: ${new Date().toLocaleString()} | TARGET ORG: ${(user?.name || "AUDIT").toUpperCase()} | SCOPE: ${scopeLabel}`, 14, 31);
    
    // Add threat rating score card
    const threatScore = ((100 - securityScore) / 10).toFixed(1);
    
    let threatLevel = "LOW";
    let colorRGB = EMERALD;
    let bgRGB = [236, 253, 245];
    if (parseFloat(threatScore) > 7.5) {
      threatLevel = "CRITICAL";
      colorRGB = RED;
      bgRGB = [254, 242, 242];
    } else if (parseFloat(threatScore) > 5.0) {
      threatLevel = "HIGH";
      colorRGB = [249, 115, 22]; // Orange
      bgRGB = [255, 247, 237];
    } else if (parseFloat(threatScore) > 2.0) {
      threatLevel = "MEDIUM";
      colorRGB = [234, 179, 8]; // Yellow
      bgRGB = [254, 252, 232];
    }

    doc.setFillColor(bgRGB[0], bgRGB[1], bgRGB[2]);
    doc.setDrawColor(colorRGB[0], colorRGB[1], colorRGB[2]);
    doc.rect(14, 38, doc.internal.pageSize.width - 28, 22, 'FD');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(colorRGB[0], colorRGB[1], colorRGB[2]);
    doc.text(`${threatLevel} RISK LEVEL`, 18, 45);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    doc.text("Unified tactical command security score compiled across phishing, sandbox execution, network stress tests and bruteforce sweeps.", 18, 51, { maxWidth: doc.internal.pageSize.width - 60 });
    
    // Threat badge block
    const badgeX = doc.internal.pageSize.width - 14 - 18;
    doc.setFillColor(colorRGB[0], colorRGB[1], colorRGB[2]);
    doc.rect(badgeX, 42, 14, 14, 'F');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(threatScore.toString(), badgeX + 7, 51.5, { align: "center" });

    // Section 1.0: Audit Metadata
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
    doc.text("1.0 Audit Summary Metadata", 14, 70);
    
    const metaRows = [
      ["Target Organization", user?.name || "Internal Directory"],
      ["Total Active Modules", "4 Simulation Suites"],
      ["Unified Threat Rating", `${threatScore} / 10.0 (CVSS Equivalent)`],
      ["Overall Security Posture", `${securityScore}% (Healthy Base)`],
      ["Capture Timeline Range", "Real-Time Operations Command Log"]
    ];

    autoTable(doc, {
      startY: 74,
      body: metaRows,
      theme: 'plain',
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
    });

    // --- SECTION 2.0: PHISHING COMPLIANCE & SOCIAL ENGINEERING AUDIT ---
    let currentY = getNextY(12, 74);
    if (currentY > 220) {
      doc.addPage();
      currentY = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
    doc.text("2.0 Phishing Compliance & Social Engineering Audit", 14, currentY);
    currentY += 4;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    const phishDesc = "This section evaluates organizational susceptibility to external email spoofing and credential exfiltration. The simulated campaigns target user email addresses to record click-through actions and password submissions.";
    doc.text(phishDesc, 14, currentY, { maxWidth: doc.internal.pageSize.width - 28 });
    currentY += 10;

    const phishRows = [
      ["Emails Transmitted", `${summaryData.phishing_stats.sent} messages`],
      ["Links Clicked", `${summaryData.phishing_stats.clicked} link clicks`],
      ["Intercepted Credentials", `${summaryData.phishing_stats.submitted} harvested passwords`]
    ];

    autoTable(doc, {
      startY: currentY,
      head: [['Phishing Metric', 'Audit Value / Observations']],
      body: phishRows,
      theme: 'grid',
      headStyles: { fillColor: BLUE, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    // Configuration Inputs Table
    const configRows = compiledCampaigns.map((c, idx) => [
      idx + 1,
      c.name || `Campaign #${c.id}`,
      c.subject || "N/A",
      c.template ? c.template.toUpperCase() : "N/A",
      c.created_at ? new Date(c.created_at).toLocaleDateString() : "N/A"
    ]);

    if (configRows.length > 0) {
      currentY = getNextY(8, currentY);
      if (currentY > 220) {
        doc.addPage();
        currentY = 25;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
      doc.text("2.0.1 Phishing Campaign Configuration Inputs", 14, currentY);
      currentY += 4;

      autoTable(doc, {
        startY: currentY,
        head: [['#', 'Campaign Name', 'Email Subject Line', 'Template Theme', 'Created Date']],
        body: configRows,
        theme: 'grid',
        headStyles: { fillColor: BLUE, fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 2.5 }
      });
    }

    // Detailed recipient log list
    const detailRows = (summaryData.phishing_details || []).map((u, index) => {
      let status = "Sent";
      if (u.submitted) status = "Submitted Credentials";
      else if (u.clicked) status = "Clicked Link";
      
      return [
        index + 1,
        u.email,
        status,
        u.password ? `CAPTURED (${u.password})` : "None Captured"
      ];
    });

    if (detailRows.length > 0) {
      currentY = getNextY(8, currentY);
      if (currentY > 220) {
        doc.addPage();
        currentY = 25;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
      doc.text("2.1 Detailed Phishing Recipient Intercept Log", 14, currentY);
      currentY += 4;

      autoTable(doc, {
        startY: currentY,
        head: [['#', 'Target Email', 'Engagement Status', 'Exfiltrated Credentials']],
        body: detailRows,
        theme: 'grid',
        headStyles: { fillColor: NAVY, fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 2.5 },
        columnStyles: { 0: { width: 10 }, 1: { fontStyle: 'bold' } }
      });
    }

    // --- SECTION 3.0: REGIONAL RISK PROFILING & HEATMAP OVERSIGHT ---
    currentY = getNextY(12, currentY);
    if (currentY > 220) {
      doc.addPage();
      currentY = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
    doc.text("3.0 Regional Risk Profiling & Heatmap Oversight", 14, currentY);
    currentY += 4;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    const riskDesc = "Continuous behavioral risk profiling across West, North, South, and East regions. Automatically flags repeat clickers into quarantine for mandatory remedial LMS intervention.";
    doc.text(riskDesc, 14, currentY, { maxWidth: doc.internal.pageSize.width - 28 });
    currentY += 10;

    const riskRows = [
      ["Monitored Seat Scale", "Active Enterprise Directory Scope"],
      ["Banking Zones Monitored", "National Coverage: West, North, South, East"],
      ["Quarantine Repeat Clickers", "Automated Remedial Isolation Active"],
      ["Statutory Compliance", "RBI CSITE Circular Compliant"]
    ];

    autoTable(doc, {
      startY: currentY,
      head: [['Risk Profiling Metric', 'Audit Value / Observations']],
      body: riskRows,
      theme: 'grid',
      headStyles: { fillColor: BLUE, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    // --- SECTION 4.0: SECURITY AWARENESS LMS & CERTIFICATION ---
    currentY = getNextY(12, currentY);
    if (currentY > 220) {
      doc.addPage();
      currentY = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
    doc.text("4.0 Security Training & Certification Engine", 14, currentY);
    currentY += 4;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    const lmsDesc = "6 mandatory modules localized into 8 regional languages. Issues tamper-evident SHA-256 completion certificates and applies automatic risk score healing.";
    doc.text(lmsDesc, 14, currentY, { maxWidth: doc.internal.pageSize.width - 28 });
    currentY += 10;

    const lmsRows = [
      ["Curriculum Tracks", "6 Modules: UPI Fraud, DPDP Act 2023, SWIFT, Vishing, CSITE, Hygiene"],
      ["Supported Languages", "8 Languages (English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali)"],
      ["Remedial Program Status", "Continuous Automated Enrollment Active"],
      ["Tamper-Evident Verification", "SHA-256 Hash Stamped Audit Credentials"]
    ];

    autoTable(doc, {
      startY: currentY,
      head: [['LMS Awareness Metric', 'Audit Value / Observations']],
      body: lmsRows,
      theme: 'grid',
      headStyles: { fillColor: BLUE, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    // --- SECTION 5.0: AUTONOMOUS M365 MAILBOX PURGE REMEDIATION ---
    currentY = getNextY(12, currentY);
    if (currentY > 220) {
      doc.addPage();
      currentY = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
    doc.text("5.0 Autonomous M365 Mailbox Purge Remediation (< 180s SLA)", 14, currentY);
    currentY += 4;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    const purgeDesc = "Instant Microsoft Graph API tenant-wide search and quarantine sequence across monitored mailboxes to neutralize confirmed threats before secondary employee clicks.";
    doc.text(purgeDesc, 14, currentY, { maxWidth: doc.internal.pageSize.width - 28 });
    currentY += 10;

    const purgeRows = [
      ["Target Purge SLA", "Under 180 Seconds (< 3.0 Minutes)"],
      ["SLA Enforcement", "Strict < 180s SLA Active"],
      ["Tenant-Wide Scope", "Monitored Enterprise Mailboxes Scanned in Parallel"],
      ["CISO Forensics Audit", "Digitally Signed JSON Incident Manifest"]
    ];

    autoTable(doc, {
      startY: currentY,
      head: [['M365 Purge Metric', 'Audit Value / Observations']],
      body: purgeRows,
      theme: 'grid',
      headStyles: { fillColor: BLUE, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    // --- SECTION 6.0: CONSOLIDATED SECURITY OPERATIONS LOG STREAM ---
    currentY = getNextY(12, currentY);
    if (currentY > 220) {
      doc.addPage();
      currentY = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
    doc.text("6.0 Consolidated Security Operations Log Stream", 14, currentY);
    currentY += 4;

    const logRows = (summaryData.live_logs || []).map((log, index) => {
      let moduleName = "SYSTEM";
      if (log.includes('[PHISHING]')) moduleName = "PHISHING";
      if (log.includes('[BRUTEFORCE]')) moduleName = "BRUTEFORCE";
      if (log.includes('[SANDBOX]')) moduleName = "SANDBOX";
      if (log.includes('[DDOS]')) moduleName = "DDOS";

      return [
        index + 1,
        moduleName,
        log.replace(/\[.*?\]\s*/g, ""),
        "Command Center Stream"
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: [['Event', 'Simulation Origin', 'Audit Log Details', 'Capture Source']],
      body: logRows.slice(0, 30),
      theme: 'grid',
      headStyles: { fillColor: NAVY, fontSize: 8.5 },
      styles: { fontSize: 7.5, cellPadding: 3 },
      columnStyles: { 0: { width: 15 }, 1: { fontStyle: 'bold', width: 35 } }
    });

    // Page decorations loop
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      
      // Background watermark
      if (typeof doc.saveGraphicsState === "function" && doc.GState) {
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.03 }));
        doc.setFont("helvetica", "bold");
        doc.setFontSize(45);
        doc.setTextColor(100, 116, 139);
        doc.text("ROBLOCKSEC", doc.internal.pageSize.width/2, doc.internal.pageSize.height/2, { align: 'center', angle: 30 });
        doc.restoreGraphicsState();
      } else {
        // Fallback for environments where graphics state management is not loaded
        doc.setFont("helvetica", "bold");
        doc.setFontSize(45);
        doc.setTextColor(240, 240, 240); // static light color fallback
        doc.text("ROBLOCKSEC", doc.internal.pageSize.width/2, doc.internal.pageSize.height/2, { align: 'center', angle: 30 });
      }

      // Top running header line (only pages > 1)
      if (i > 1) {
        doc.setDrawColor(BLUE[0], BLUE[1], BLUE[2]);
        doc.setLineWidth(0.5);
        doc.line(14, 15, doc.internal.pageSize.width - 14, 15);
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
        doc.text("SECURITY COMPLIANCE SYSTEMS // OPERATIONS COMMAND CENTER", 14, 12);
      }

      // Bottom running footer (all pages)
      doc.setDrawColor(BORDER_GREY[0], BORDER_GREY[1], BORDER_GREY[2]);
      doc.setLineWidth(0.5);
      doc.line(14, doc.internal.pageSize.height - 15, doc.internal.pageSize.width - 14, doc.internal.pageSize.height - 15);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("AUDIT ENGINE: COMPREHENSIVE COMMAND SECURITY OPERATIONS REPORT", 14, doc.internal.pageSize.height - 10);
      doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 14, doc.internal.pageSize.height - 10, { align: "right" });
    }

    const companyName = (user?.name || "audit").replace(/\s+/g, "_").toLowerCase();
    doc.save(`roblocksec_unified_${companyName}_report.pdf`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[80vh] bg-transparent">
        <div className="relative flex justify-center items-center">
            <div className="absolute animate-ping w-16 h-16 rounded-full bg-blue-500/20"></div>
            <Shield className="text-blue-500 animate-pulse z-10" size={48} />
        </div>
      </div>
    );
  }

  const sentCount = summaryData.phishing_stats?.sent || 0;
  const clickedCount = summaryData.phishing_stats?.clicked || 0;
  const submittedCount = summaryData.phishing_stats?.submitted || 0;
  const funnelChartData = [
    { name: "Dispatched", value: sentCount, fill: "#2563eb" },
    { name: "Clicked", value: clickedCount, fill: "#d97706" },
    { name: "Harvested", value: submittedCount, fill: "#dc2626" },
  ];

  const postureRadius = 34;
  const postureCircumference = 2 * Math.PI * postureRadius;
  const postureOffset = postureCircumference - (securityScore / 100) * postureCircumference;
  const postureStroke = securityScore >= 75 ? "#10b981" : securityScore >= 50 ? "#f59e0b" : "#ef4444";

  return (
    <div className="w-full pb-16 space-y-6 text-[var(--text-secondary)] relative">
      {/* 🟢 TOP EXECUTIVE COMMAND MASTHEAD */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-600"></div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-widest text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-500/30">
                <Building size={11} />
                {user?.name || "ENTERPRISE"} SEC OPS
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                MONITOR ACTIVE
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-3">
              <Shield className="text-blue-600 dark:text-blue-400 shrink-0" size={28} />
              Operations Command Center
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Unified security posture, multi-vector telemetry, and executive orchestration across all 6 security dashboards.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Link
              to="/profile-risk"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all"
            >
              <Crosshair size={14} className="text-cyan-600 dark:text-cyan-400" />
              <span>Launch Simulation</span>
            </Link>
            <button
              onClick={async () => {
                try {
                  const res = await API.get("/dashboard/campaigns");
                  const list = res.data || [];
                  setCampaigns(list);
                  setReportSelectModal({
                    isOpen: true,
                    actionType: "preview",
                    selectionType: compiledCampaignIds === "all" ? "all" : "selected",
                    tempSelectedIds: compiledCampaignIds !== "all" && compiledCampaignIds ? compiledCampaignIds.split(",") : [],
                  });
                } catch (err) {
                  console.error("Fetch Campaigns Error:", err);
                }
              }}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer shadow-md active:scale-95 uppercase tracking-wider"
            >
              <FileText size={14} /> Generate Report
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 ROW 1: EXECUTIVE KPI TELEMETRY STRIP (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Security Posture Ring */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Security Posture
            </span>
            <div className={`text-3xl font-black ${scoreColor}`}>{securityScore}%</div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {securityScore >= 75 ? "Stable margins" : securityScore >= 50 ? "Advisory warnings" : "High threats flagged"}
            </div>
          </div>
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r={postureRadius} stroke="currentColor" strokeWidth="7" fill="transparent" className="text-slate-100 dark:text-slate-800" />
              <circle
                cx="40"
                cy="40"
                r={postureRadius}
                stroke={postureStroke}
                strokeWidth="7"
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={postureCircumference}
                strokeDashoffset={postureOffset}
              />
            </svg>
            <Shield size={20} className={`absolute ${scoreColor}`} />
          </div>
        </div>

        {/* KPI 2: Monitored Workforce */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Monitored Workforce
            </span>
            <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center">
              <Users size={15} className="text-cyan-600 dark:text-cyan-400" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-slate-100 my-1">
            {summaryData?.monitored_headcount ? summaryData.monitored_headcount.toLocaleString() : "0"}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>Active Campaign:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[130px]" title={summaryData.active_campaign || "None"}>
              {summaryData.active_campaign || "None"}
            </span>
          </div>
        </div>

        {/* KPI 3: Phishing Funnel Summary */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Simulation Funnel
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
              {summaryData.total_events || 0} Events
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 my-2 text-center">
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Sent</div>
              <div className="text-base font-black text-blue-600 dark:text-blue-400">{sentCount}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Clicked</div>
              <div className="text-base font-black text-amber-600 dark:text-amber-400">{clickedCount}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Harvested</div>
              <div className="text-base font-black text-rose-600 dark:text-rose-400">{submittedCount}</div>
            </div>
          </div>
        </div>

        {/* KPI 4: Infrastructure & Telemetry */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Node Telemetry
            </span>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">ONLINE</span>
          </div>
          <div className="grid grid-cols-2 gap-2 my-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <Cpu size={13} className="text-blue-500" />
              <span>CPU: <strong>{cpuStress}%</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <HardDrive size={13} className="text-purple-500" />
              <span>MEM: <strong>{memoryBuffer}%</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <Wifi size={13} className="text-cyan-500" />
              <span>NET: <strong>{networkThru} MB/s</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <Activity size={13} className="text-amber-500" />
              <span>Threads: <strong>{activeThreads}</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* 🟢 ROW 2: MULTI-VISUAL ANALYTICS (TIMELINE AREA + FUNNEL BAR + THREAT RADAR) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Visual 1: Event Timeline Area Chart (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between min-h-[300px]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Activity size={15} className="text-blue-600 dark:text-blue-400" />
                Simulation Activity Timeline
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Daily recorded security events</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {timeline.length} Days
            </span>
          </div>
          <div className="flex-1 h-[210px] w-full">
            {timeline.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No timeline events recorded yet. Run a simulation to populate telemetry.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeline} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cmdTimelineGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#1e293b" : "#e2e8f0"} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: isDark ? "#94a3b8" : "#64748b" }} />
                  <YAxis tick={{ fontSize: 10, fill: isDark ? "#94a3b8" : "#64748b" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? "#0f172a" : "#ffffff",
                      borderColor: isDark ? "#334155" : "#cbd5e1",
                      fontSize: "11px",
                      borderRadius: "6px"
                    }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={2.5} fill="url(#cmdTimelineGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Visual 2: Phishing Conversion Bar Chart (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between min-h-[300px]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Crosshair size={15} className="text-amber-600 dark:text-amber-400" />
                Phishing Funnel Breakdown
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Dispatch vs Click vs Credential Harvest</p>
            </div>
          </div>
          <div className="flex-1 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#1e293b" : "#e2e8f0"} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? "#94a3b8" : "#475569" }} />
                <YAxis tick={{ fontSize: 10, fill: isDark ? "#94a3b8" : "#64748b" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#0f172a" : "#ffffff",
                    borderColor: isDark ? "#334155" : "#cbd5e1",
                    fontSize: "11px",
                    borderRadius: "6px"
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {funnelChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Visual 3: Threat Vector Radar (3 cols) */}
        <div className="lg:col-span-3 bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between min-h-[300px]">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 mb-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Target size={15} className="text-indigo-600 dark:text-indigo-400" />
              Threat Vector Radar
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Multi-domain exposure profile</p>
          </div>
          <div className="flex-1 h-[210px] w-full flex items-center justify-center">
            <VectorRadar
              darkTheme={isDark}
              data={[
                { subject: "Human Phishing", A: submittedCount * 2 + 25, fullMark: 100 },
                { subject: "Executive BEC", A: 35, fullMark: 100 },
                { subject: "SWIFT Nostro", A: 28, fullMark: 100 },
                { subject: "Wire Escrow", A: 30, fullMark: 100 },
                { subject: "PII DPDP Risk", A: 20, fullMark: 100 }
              ]}
            />
          </div>
        </div>
      </div>

      {/* 🟢 ROW 3: ALL 6 SECURITY DASHBOARDS COMMAND HUB */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Enterprise Security Dashboards
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Direct operational launchpad across all 6 live security modules.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* 1. Risk Profiling */}
          <Link to="/profile-risk" className="group bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center">
                  <Crosshair size={17} className="text-cyan-600 dark:text-cyan-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Risk Profiling</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Regional Heatmap &amp; Simulation</div>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30">
                LIVE
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-500 block text-[10px]">Sent</span><strong>{sentCount}</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Clicked</span><strong className="text-amber-600 dark:text-amber-400">{clickedCount}</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Captured</span><strong className="text-rose-600 dark:text-rose-400">{submittedCount}</strong></div>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-cyan-700 dark:text-cyan-400">
              <span>Open Risk Profiling</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </Link>

          {/* 2. Security Training */}
          <Link to="/lms-training" className="group bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center">
                  <GraduationCap size={17} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Security Training</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">LMS &amp; A4 Audit Certificates</div>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                LMS
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-500 block text-[10px]">Tracks</span><strong>6 Courses</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Languages</span><strong>8 Regional</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Evidence</span><strong className="text-emerald-600 dark:text-emerald-400">SHA-256</strong></div>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <span>Open Security Training</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </Link>

          {/* 3. Email Reporter */}
          <Link to="/reporter-analytics" className="group bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-500/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center">
                  <Mail size={17} className="text-rose-600 dark:text-rose-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Email Reporter</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">SOC Triage &amp; Outlook Add-in</div>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                ADD-IN
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-500 block text-[10px]">Queue</span><strong>SOC Triage</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Headers</span><strong>RFC-822</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Status</span><strong className="text-emerald-600 dark:text-emerald-400">Active</strong></div>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-400">
              <span>Open Email Reporter</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </Link>

          {/* 4. Mailbox Cleanup */}
          <Link to="/remediator" className="group bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-500/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
                  <Zap size={17} className="text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Mailbox Cleanup</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Autonomous M365 Purge</div>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                FAST
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-500 block text-[10px]">Scope</span><strong>{summaryData?.monitored_headcount ? summaryData.monitored_headcount.toLocaleString() : "0"} Seats</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Target SLA</span><strong className="text-amber-600 dark:text-amber-400">&lt; 180s</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Engine</span><strong>Graph API</strong></div>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400">
              <span>Open Mailbox Cleanup</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </Link>

          {/* 5. Executive Cohort */}
          <Link to="/cxo-cohort" className="group bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-purple-400 dark:hover:border-purple-500/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 flex items-center justify-center">
                  <Award size={17} className="text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Executive Cohort</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">CXO &amp; VIP Spear Defense</div>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30">
                VIP
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-500 block text-[10px]">Tier</span><strong>Executive</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Vector</span><strong className="text-purple-600 dark:text-purple-400">AI Spear</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Defense</span><strong className="text-emerald-600 dark:text-emerald-400">Active</strong></div>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-purple-700 dark:text-purple-400">
              <span>Open Executive Cohort</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </Link>

          {/* 6. Compliance Review */}
          <Link to="/ciso-review" className="group bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center">
                  <Building size={17} className="text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Compliance Review</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">RBI CSITE &amp; CISO Attestation</div>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                AUDIT
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div><span className="text-slate-500 block text-[10px]">Mandate</span><strong>RBI CSITE</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Privacy</span><strong>DPDP 2023</strong></div>
              <div><span className="text-slate-500 block text-[10px]">Pack</span><strong className="text-indigo-600 dark:text-indigo-400">Signed</strong></div>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-400">
              <span>Open Compliance Review</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </Link>
        </div>
      </div>

      {/* 🟢 ROW 4: SYSTEM RESOURCE TELEMETRY & MITIGATION ADVISORIES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Live System Status & Gauges (6 cols) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">System Status &amp; Network Probe</span>
            </div>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">LIVE PROBE FEED</span>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">CPU Usage</span>
                <span className="text-blue-600 dark:text-blue-400 font-bold">{cpuStress}%</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-blue-500 h-full rounded-full transition-all duration-500" style={{ width: `${cpuStress}%` }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Memory Usage</span>
                <span className="text-purple-600 dark:text-purple-400 font-bold">{memoryBuffer}%</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-purple-500 h-full rounded-full transition-all duration-500" style={{ width: `${memoryBuffer}%` }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Active Connections</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold">{activeThreads > 0 ? `${activeThreads} Sinks` : "Active"}</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-amber-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(Math.max(activeThreads * 3, 10), 100)}%` }}></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">CISO Sentinel</div>
              <div className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">ONLINE</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Bandwidth</div>
              <div className="font-bold text-blue-600 dark:text-blue-400 mt-0.5">{networkThru} MB/s</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Scope Subnet</div>
              <div className="font-bold text-slate-900 dark:text-slate-200 mt-0.5 truncate">192.168.29.0/24</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Total Events</div>
              <div className="font-bold text-slate-900 dark:text-slate-200 mt-0.5">{summaryData.total_events || 0}</div>
            </div>
          </div>
        </div>

        {/* Right: Mitigation Advisories (6 cols — no icons in Mitigation Advisories) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Mitigation Advisories
            </span>
            <span className="text-[10px] text-amber-700 dark:text-amber-300 uppercase font-bold tracking-wider bg-amber-50 dark:bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30">
              ENTERPRISE CISO
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            {summaryData.phishing_stats.submitted > 0 ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs">
                <span className="font-bold block mb-1">[PHISHING DEFEAT]</span>
                Enforce WebAuthn (FIDO2) key authentication and quarantine repeat clickers.
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs">
                <span className="font-bold block mb-1">[PHISHING RESILIENCE]</span>
                Bank-wide human risk score maintained within safe thresholds (&lt; 25.0).
              </div>
            )}

            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs">
              <span className="font-bold block mb-1">[DPDP ACT 2023 SAFEGUARDS]</span>
              Mandatory customer PII privacy modules active across 8 regional languages.
            </div>

            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 text-purple-700 dark:text-purple-300 text-xs">
              <span className="font-bold block mb-1">[500 CXO &amp; TREASURY HVT]</span>
              Level 4/5 generative AI multi-stage spear simulations deployed with white-glove debriefs.
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs">
              <span className="font-bold block mb-1">[M365 TENANT PURGE SLA]</span>
              Autonomous search-and-destroy sequence active under 180s target SLA.
            </div>
          </div>
        </div>
      </div>
      
      {notification && (
        <div className="fixed bottom-6 left-6 z-[60] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-5 shadow-2xl font-mono text-xs text-[var(--text-primary)]">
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

      {reportSelectModal.isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-6 w-full max-w-md shadow-2xl relative font-mono select-none">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-[var(--border)] pb-3 mb-4">
              <h3 className="text-xs font-bold uppercase text-[var(--text-primary)] tracking-widest">
                Select Audit Campaigns
              </h3>
              <button 
                onClick={() => setReportSelectModal(prev => ({ ...prev, isOpen: false }))} 
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-4 text-[var(--text-primary)]">
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Choose whether you wish to aggregate all historical simulation campaigns or compile a report for selected ones:
              </p>
              
              <div className="flex gap-4 p-2 bg-[var(--bg-elevated)] border border-[var(--border)] rounded-lg">
                <label className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-md cursor-pointer select-none text-xs font-semibold transition-all border ${
                  reportSelectModal.selectionType === "all" 
                    ? "bg-blue-500/15 border-blue-500/30 text-blue-500" 
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}>
                  <input
                    type="radio"
                    name="reportSelectionType"
                    checked={reportSelectModal.selectionType === "all"}
                    onChange={() => setReportSelectModal(prev => ({ ...prev, selectionType: "all" }))}
                    className="accent-blue-500 cursor-pointer"
                  />
                  <span>All Campaigns</span>
                </label>
                <label className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-md cursor-pointer select-none text-xs font-semibold transition-all border ${
                  reportSelectModal.selectionType === "selected" 
                    ? "bg-blue-500/15 border-blue-500/30 text-blue-500" 
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}>
                  <input
                    type="radio"
                    name="reportSelectionType"
                    checked={reportSelectModal.selectionType === "selected"}
                    onChange={() => setReportSelectModal(prev => ({ ...prev, selectionType: "selected" }))}
                    className="accent-blue-500 cursor-pointer"
                  />
                  <span>Selected Ones</span>
                </label>
              </div>

              {reportSelectModal.selectionType === "selected" && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto border border-[var(--border)] rounded-lg p-2.5 bg-[var(--bg-elevated)] divide-y divide-[var(--border)]">
                  {campaigns.map((c) => {
                    const isChecked = reportSelectModal.tempSelectedIds.includes(String(c.id));
                    return (
                      <label key={c.id} className="flex items-center gap-3 py-2 cursor-pointer select-none text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            setReportSelectModal(prev => {
                              const ids = prev.tempSelectedIds.includes(String(c.id))
                                ? prev.tempSelectedIds.filter(id => id !== String(c.id))
                                : [...prev.tempSelectedIds, String(c.id)];
                              return { ...prev, tempSelectedIds: ids };
                            });
                          }}
                          className="accent-blue-500 rounded border-[var(--border-bright)] cursor-pointer"
                        />
                        <div className="flex-1 flex justify-between items-center pr-1">
                          <span className="font-semibold">{c.name || `Campaign #${c.id}`}</span>
                          <span className="text-[10px] text-[var(--text-muted)] font-mono">Status: {c.status}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => setReportSelectModal(prev => ({ ...prev, isOpen: false }))}
                className="flex-1 py-2.5 bg-[var(--bg-elevated)] hover:bg-[var(--accent-dim)] border border-[var(--border-bright)] text-[var(--text-primary)] hover:text-red-500 rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button 
                onClick={async () => {
                  let targetId = "";
                  let targetCampaignsList = [];
                  if (reportSelectModal.selectionType === "all") {
                    targetId = "all";
                    targetCampaignsList = campaigns;
                  } else {
                    if (reportSelectModal.tempSelectedIds.length === 0) {
                      setNotification({
                        type: "error",
                        title: "Selection Required",
                        message: "Please select at least one campaign."
                      });
                      return;
                    }
                    targetId = reportSelectModal.tempSelectedIds.join(",");
                    targetCampaignsList = campaigns.filter(c => reportSelectModal.tempSelectedIds.includes(String(c.id)));
                  }
                  
                  // Close this modal
                  setReportSelectModal(prev => ({ ...prev, isOpen: false }));
                  
                  // Fetch the aggregated summary stats
                  try {
                    const [summaryRes, detailsRes] = await Promise.all([
                      API.get(`/dashboard/summary?campaign_ids=${targetId}`),
                      API.get(`/dashboard/phishing/${targetId}/details`)
                    ]);
                    setSummaryData(prev => ({
                      ...prev,
                      ...summaryRes.data,
                      phishing_details: detailsRes.data || []
                    }));
                    setCompiledCampaigns(targetCampaignsList);
                    setCompiledCampaignIds(targetId);
                    setIsPreviewOpen(true);
                  } catch (err) {
                    console.error("Fetch Aggregated Summary Error:", err);
                    setNotification({
                      type: "error",
                      title: "Sync Failed",
                      message: "Failed to compile summary stats for the selected campaigns."
                    });
                  }
                }}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-md"
              >
                Confirm & Generate
              </button>
            </div>
          </div>
        </div>
      )}

      <ReportPreviewModal 
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        type="unified"
        data={{
          phishing: summaryData.phishing_stats,
          phishingDetails: summaryData.phishing_details,
          phishingCampaigns: compiledCampaigns,
          bruteforce: {
            attempts: scannerData.attackLogs.length,
            breaches: bruteforceBreaches,
            hostsCount: scannerData.liveHosts.length
          },
          sandbox: {
            total: summaryData.sandbox_events || 0,
            critical: sandboxCritical
          },
          ddos: {
            packets: ddosData.packetCount,
            type: ddosData.attackType || "None",
            elapsed: ddosData.elapsed
          },
          securityScore: securityScore,
          liveLogs: summaryData.live_logs
        }}
        onDownload={generatePDF}
      />

    </div>
  );
}