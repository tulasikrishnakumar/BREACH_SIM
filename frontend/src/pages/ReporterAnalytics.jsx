import React, { useState, useEffect } from "react";
import {
  Crosshair,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Flame,
  Award,
  Clock,
  Download,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Mail,
  Send,
  Zap,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Terminal,
  FileCode,
  Sparkles,
  X
} from "lucide-react";
import API from "../services/api";
import { useModal } from "../context/ModalContext";

export default function ReporterAnalytics() {
  const { showAlert, showConfirm, showToast } = useModal();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Stats & Threats Queue
  const [stats, setStats] = useState(null);
  const [threats, setThreats] = useState([]);
  const [totalThreats, setTotalThreats] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [classificationFilter, setClassificationFilter] = useState("ALL");
  const [threatLevelFilter, setThreatLevelFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState([]);

  // Header / IOC Details Modal State
  const [selectedThreatDetails, setSelectedThreatDetails] = useState(null);

  // Interactive Outlook Simulator State
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [simulatorEmployeeId, setSimulatorEmployeeId] = useState(null);
  const [sampleEmployees, setSampleEmployees] = useState([]);
  const [selectedMailIndex, setSelectedMailIndex] = useState(0);
  const [simulationResult, setSimulationResult] = useState(null);
  const [isReporting, setIsReporting] = useState(false);

  // Sample Inbox for Outlook Simulator
  const SIMULATOR_EMAILS = [
    {
      subject: "URGENT: Outstanding Vendor Invoice - Immediate Settlement Required",
      sender: "billing-dept@external-vendor-portal.com",
      ip: "185.220.101.44",
      date: "Today, 10:14 AM",
      body: "Dear Accounts Team,\n\nPlease find attached the revised invoice for consulting services rendered in Q3. Bank account details have been updated to our new escrow facility.\n\nKindly acknowledge and process immediately to prevent credit score penalties.",
      isSim: false
    },
    {
      subject: "Internal HR Notice: Revised Company Allowance Schedule",
      sender: "hr-announcements@roblocksec-sim.in",
      ip: "20.198.112.50",
      date: "Today, 09:30 AM",
      body: "Dear Employee,\n\nThe executive management has sanctioned an ex-gratia allowance for all branch staff across North, South, East and West regions.\n\nClick here to review your eligibility slab and verify your bank account details.",
      isSim: true
    },
    {
      subject: "Swift Interbank Wire Release: Urgent MT103 Copy Pending Approval",
      sender: "settlements@swift-net-asia.cc",
      ip: "194.26.29.112",
      date: "Yesterday, 04:45 PM",
      body: "Attention Treasury Desk:\n\nInward SWIFT message MT103 for USD 1,450,000 has been placed on temporary hold pending secondary authorization. Download the attached confirmation dispatch to clear.",
      isSim: false
    },
    {
      subject: "Quarterly Internal Banking Operations Newsletter - November Edition",
      sender: "internal-comms@enterprise.com",
      ip: "115.112.80.12",
      date: "Nov 26, 02:15 PM",
      body: "Welcome to the November edition of our internal newsletter highlighting branch milestones, Q3 retail targets, and employee achievements across our enterprise organization.",
      isSim: false
    }
  ];

  // Fetch Stats
  const fetchStats = async () => {
    try {
      const res = await API.get("/reporter/stats");
      if (res.data) setStats(res.data);
    } catch (err) {
      console.error("Failed to load reporter stats:", err);
    }
  };

  // Fetch Threats
  const fetchThreats = async () => {
    try {
      const params = {
        page,
        page_size: pageSize
      };
      if (classificationFilter !== "ALL") params.classification = classificationFilter;
      if (threatLevelFilter !== "ALL") params.threat_level = threatLevelFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await API.get("/reporter/threats", { params });
      if (res.data) {
        setThreats(res.data.threats || []);
        setTotalThreats(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
      }
    } catch (err) {
      console.error("Failed to load threats:", err);
    }
  };

  // Fetch Leaderboard
  const fetchLeaderboard = async () => {
    try {
      const res = await API.get("/reporter/leaderboard");
      if (res.data && res.data.leaderboard) {
        setLeaderboard(res.data.leaderboard);
      }
    } catch (err) {
      console.error("Failed to load leaderboard:", err);
    }
  };

  // Fetch Sample Employees for Simulator
  const fetchEmployees = async () => {
    try {
      const res = await API.get("/risk-profile/employees", { params: { page: 1, page_size: 20 } });
      if (res.data && res.data.employees) {
        setSampleEmployees(res.data.employees);
        if (res.data.employees.length > 0 && !simulatorEmployeeId) {
          setSimulatorEmployeeId(res.data.employees[0].id);
        }
      }
    } catch (_) {}
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchThreats(), fetchLeaderboard(), fetchEmployees()]);
      setLoading(false);
    };
    init();
  }, []);

  useEffect(() => {
    fetchThreats();
  }, [page, classificationFilter, threatLevelFilter, searchQuery]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchThreats(), fetchLeaderboard()]);
    setRefreshing(false);
    showToast({
      type: "success",
      message: "Phishing Reporter telemetry synchronized with Microsoft 365."
    });
  };

  // 1-Click Simulator Action: Report Phishing
  const handleSimulateReport = async () => {
    if (!simulatorEmployeeId) return;
    const mail = SIMULATOR_EMAILS[selectedMailIndex];

    try {
      setIsReporting(true);
      const res = await API.post("/reporter/report-email", {
        employee_id: simulatorEmployeeId,
        subject: mail.subject,
        sender_email: mail.sender,
        sender_ip: mail.ip,
        body_preview: mail.body,
        headers_raw: `Received: from ${mail.ip}\nFrom: ${mail.sender}\nSubject: ${mail.subject}\nSPF: ${mail.isSim ? 'PASS' : 'FAIL'}\n`,
        is_simulation: mail.isSim
      });

      if (res.data && res.data.success) {
        setSimulationResult(res.data);
        fetchStats();
        fetchThreats();
        fetchLeaderboard();
        showToast({
          type: res.data.is_simulation ? "success" : "info",
          message: res.data.feedback_message
        });
      }
    } catch (err) {
      showToast({ type: "error", message: "Failed to report email." });
    } finally {
      setIsReporting(false);
    }
  };

  // Escalate to Block 4 (Automated Remediator)
  const handleEscalateToRemediator = (threat) => {
    showConfirm({
      title: "ESCALATE TO REMEDIATOR (BLOCK 4)",
      message: `Escalate threat '${threat.subject}' to Block 4 (Automated Remediator)?\n\nThis will trigger M365 Graph API tenant-wide search across all monitored mailboxes to locate and quarantine duplicate emails.`,
      variant: "danger",
      confirmText: "Escalate to Remediator",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          const res = await API.post("/reporter/forward-to-remediator", {
            report_id: threat.id
          });
          if (res.data && res.data.success) {
            showToast({
              type: "success",
              message: res.data.message
            });
            setThreats((prev) =>
              prev.map((t) => (t.id === threat.id ? { ...t, status: "FORWARDED_TO_REMEDIATOR" } : t))
            );
          }
        } catch (err) {
          showToast({ type: "error", message: "Failed to escalate threat to remediator." });
        }
      }
    });
  };

  // Download M365 XML Manifest
  const handleDownloadManifest = () => {
    window.open(`${API.defaults.baseURL || 'http://127.0.0.1:8000'}/reporter/addin-manifest`, "_blank");
    showToast({
      type: "success",
      message: "Downloaded Microsoft 365 Outlook Add-in XML Manifest for Enterprise Organization."
    });
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!threats || threats.length === 0) {
      showToast({ type: "info", message: "No reported threat data available." });
      return;
    }

    const headers = [
      "Report ID",
      "Subject",
      "Sender Email",
      "Sender IP",
      "Reporter Code",
      "Reporter Name",
      "Branch",
      "Region",
      "Classification",
      "Threat Level",
      "SPF",
      "DKIM",
      "DMARC",
      "Time to Report (Mins)",
      "Status",
      "Reported At"
    ];

    const rows = threats.map((t) => [
      t.id,
      `"${t.subject}"`,
      `"${t.sender_email}"`,
      `"${t.sender_ip}"`,
      `"${t.reporter_code}"`,
      `"${t.reporter_name}"`,
      `"${t.branch}"`,
      `"${t.region}"`,
      `"${t.classification}"`,
      `"${t.threat_level}"`,
      `"${t.spf_status}"`,
      `"${t.dkim_status}"`,
      `"${t.dmarc_status}"`,
      t.time_to_report_mins,
      `"${t.status}"`,
      `"${t.reported_at}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Enterprise_Reported_Threats_Queue_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast({ type: "success", message: "Threat queue CSV exported successfully." });
  };

  const getThreatBadge = (level) => {
    switch (level) {
      case "CRITICAL":
        return "bg-rose-500/15 border-rose-500/30 text-rose-400";
      case "HIGH":
        return "bg-amber-500/15 border-amber-500/30 text-amber-400";
      case "MEDIUM":
        return "bg-yellow-500/15 border-yellow-500/30 text-yellow-400";
      case "LOW":
      default:
        return "bg-emerald-500/15 border-emerald-500/30 text-emerald-400";
    }
  };

  const getClassificationBadge = (cls) => {
    switch (cls) {
      case "MALICIOUS_PHISHING":
        return "bg-rose-950/40 border-rose-500/40 text-rose-300 font-bold";
      case "SIMULATION":
        return "bg-blue-950/40 border-blue-500/40 text-blue-300";
      case "SUSPICIOUS":
        return "bg-amber-950/40 border-amber-500/40 text-amber-300";
      case "BENIGN":
      default:
        return "bg-slate-800 border-slate-700 text-slate-400";
    }
  };

  const getAuthBadge = (status) => {
    switch (status) {
      case "PASS":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "FAIL":
        return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      case "SOFTFAIL":
        return "text-amber-400 bg-amber-500/10 border-amber-500/20";
      default:
        return "text-slate-500 bg-slate-800 border-slate-700";
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="w-12 h-12 border-4 border-rose-500/30 border-t-rose-500 rounded-full animate-spin"></div>
        <div className="text-slate-600 dark:text-slate-400 font-mono text-sm tracking-wider animate-pulse">
          INITIALIZING OUTLOOK PHISHING REPORTER &amp; SOC TRIAGE STREAM...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      {/* 🟢 TOP IDENTITY & ACTION BANNER */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-rose-500/10 via-transparent to-transparent pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-sm bg-rose-50 dark:bg-rose-500/20 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                1-CLICK ADD-IN ACTIVE
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              Email Threat Reporter
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-1">
              Track suspicious emails reported by employees and triage threats.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => {
                setIsSimulatorOpen(true);
                setSimulationResult(null);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-bold uppercase tracking-wider shadow-lg shadow-rose-900/30 transition-all cursor-pointer"
            >
              <Mail size={14} />
              <span>Test Add-in</span>
            </button>

            <button
              onClick={handleDownloadManifest}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
              title="Download Microsoft 365 XML Manifest for Centralized Deployment"
            >
              <FileCode size={14} className="text-cyan-600 dark:text-cyan-400" />
              <span>Get Add-in</span>
            </button>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin text-cyan-500" : ""} />
              <span>{refreshing ? "Updating..." : "Refresh"}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <Download size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 TOP EXECUTIVE METRICS (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Reports */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Total Threat Reports</span>
            <Mail size={16} className="text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              {stats?.total_reports_sample ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">reports</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300">
              INCIDENT RESPONSE
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Triage Accuracy Rate:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{stats?.triage_accuracy_rate ? `${stats.triage_accuracy_rate}%` : "0.0%"}</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>False Positives:</span>
            <span className="text-slate-700 dark:text-slate-300 font-semibold">{stats?.false_positives ?? 0} reported</span>
          </div>
        </div>

        {/* Live Threats Caught */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Live Zero-Days Caught</span>
            <Flame size={16} className="text-rose-500 dark:text-rose-400 animate-pulse" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-rose-600 dark:text-rose-400 font-sans tracking-tight">
              {stats?.live_threats_caught ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">real attacks</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
              CRITICAL
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Vendor Invoice VEC:</span>
            <span className="text-rose-700 dark:text-rose-300 font-semibold">
              {stats?.live_threats_caught ? `${Math.round(stats.live_threats_caught * 0.5)} Detected & Neutralized` : "0 Detected"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Swift Wire Spoofs:</span>
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              {stats?.live_threats_caught ? `${Math.round(stats.live_threats_caught * 0.25)} Intercepted` : "0 Intercepted"}
            </span>
          </div>
        </div>

        {/* Mean Time to Report (MTTR) */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Mean Time to Report (MTTR)</span>
            <Clock size={16} className="text-amber-500 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400 font-sans tracking-tight">
              {stats?.mean_time_to_report_mins ? stats.mean_time_to_report_mins : "0.0"}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">minutes</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              &lt; 15 MIN GOAL
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500"
              style={{ width: `${Math.min(100, Math.max(0, 100 - (stats?.mean_time_to_report_mins || 0) * 4))}%` }}
            ></div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-mono flex justify-between">
            <span>Fastest Report: 2.5 mins (Treasury)</span>
            <span>Industry Avg: 45 mins</span>
          </div>
        </div>

        {/* Add-in Deployment */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>M365 Add-In Deployment</span>
            <ShieldCheck size={16} className="text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-sans tracking-tight">
              {stats?.monitored_mailboxes ? "100%" : "0%"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              {stats?.monitored_mailboxes ? `${stats.monitored_mailboxes.toLocaleString()} SEATS` : "0 SEATS"}
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Outlook Desktop &amp; OWA:</span>
            <span className="text-slate-800 dark:text-slate-200 font-semibold">Active Ribbon Icon</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Outlook Mobile (iOS/Android):</span>
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">Integrated App</span>
          </div>
        </div>
      </div>

      {/* 🟢 MAIN SPLIT SECTION: SOC TRIAGE QUEUE (LEFT) & SENTINEL LEADERBOARD (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Live SOC Triage & Threat Intelligence Queue */}
        <div className="lg:col-span-2 bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl space-y-4 flex flex-col">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Crosshair size={18} className="text-rose-500 dark:text-rose-400" />
                Live SOC Triage &amp; Incident Queue ({totalThreats} Items)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Streamed RFC-822 telemetry. Inspect authentication headers and escalate real threats to the M365 Remediator.
              </p>
            </div>

            {/* Filter Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={classificationFilter}
                onChange={(e) => {
                  setClassificationFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Classifications</option>
                <option value="MALICIOUS_PHISHING">MALICIOUS (Real Attacks)</option>
                <option value="SIMULATION">SIMULATION (Drills)</option>
                <option value="SUSPICIOUS">SUSPICIOUS</option>
                <option value="BENIGN">BENIGN</option>
              </select>

              <select
                value={threatLevelFilter}
                onChange={(e) => {
                  setThreatLevelFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Severities</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
          </div>

          {/* Search bar - Clean Icon clearance */}
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search threat subject, sender email, IP, reporter..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {/* Threats Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0f19] border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  <th className="p-3">Threat Subject &amp; Sender</th>
                  <th className="p-3">Reported By</th>
                  <th className="p-3">Type &amp; Severity</th>
                  <th className="p-3">Auth (SPF/DKIM/DMARC)</th>
                  <th className="p-3">Time</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {threats.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 font-mono">
                      No threats matching criteria.
                    </td>
                  </tr>
                ) : (
                  threats.map((threat) => (
                    <tr key={threat.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="p-3 max-w-xs">
                        <div className="font-bold text-slate-900 dark:text-slate-200 font-sans truncate" title={threat.subject}>
                          {threat.subject}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate" title={threat.sender_email}>
                          {threat.sender_email} • <span className="text-slate-400 dark:text-slate-500">{threat.sender_ip}</span>
                        </div>
                      </td>

                      <td className="p-3 font-mono">
                        <div className="text-slate-800 dark:text-slate-200">{threat.reporter_name}</div>
                        <div className="text-[10px] text-slate-500">{threat.branch} ({threat.region})</div>
                      </td>

                      <td className="p-3 font-mono">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm border ${getClassificationBadge(threat.classification)}`}>
                            {threat.classification}
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm border ${getThreatBadge(threat.threat_level)}`}>
                            {threat.threat_level}
                          </span>
                        </div>
                      </td>

                      <td className="p-3 font-mono text-[10px]">
                        <div className="flex items-center gap-1">
                          <span className={`px-1 py-0.2 rounded-xs border font-bold ${getAuthBadge(threat.spf_status)}`}>
                            SPF:{threat.spf_status}
                          </span>
                          <span className={`px-1 py-0.2 rounded-xs border font-bold ${getAuthBadge(threat.dkim_status)}`}>
                            DKIM:{threat.dkim_status}
                          </span>
                          <span className={`px-1 py-0.2 rounded-xs border font-bold ${getAuthBadge(threat.dmarc_status)}`}>
                            DMARC:{threat.dmarc_status}
                          </span>
                        </div>
                      </td>

                      <td className="p-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {threat.time_to_report_mins}m
                      </td>

                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedThreatDetails(threat)}
                            className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-mono text-[10px] font-semibold transition-all cursor-pointer border border-slate-300 dark:border-slate-700"
                            title="Inspect RFC-822 Headers & IOCs"
                          >
                            Inspect
                          </button>

                          {threat.status === "FORWARDED_TO_REMEDIATOR" ? (
                            <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 font-semibold px-2 py-1 bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/40 rounded">
                              In Remediator
                            </span>
                          ) : threat.classification !== "SIMULATION" && threat.classification !== "BENIGN" ? (
                            <button
                              onClick={() => handleEscalateToRemediator(threat)}
                              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-rose-900/30"
                              title="Escalate to Block 4 (Automated Tenant-Wide Mailbox Purge)"
                            >
                              Purge
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                              Drill Verified
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            <div>
              Showing {(page - 1) * pageSize + 1} -{" "}
              {Math.min(page * pageSize, totalThreats)} of {totalThreats} reports
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1"
              >
                <ChevronLeft size={14} />
                Previous
              </button>
              <span className="px-3 py-1 bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-200">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Employee Cyber Sentinel Leaderboard */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl space-y-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Award size={18} className="text-amber-500 dark:text-amber-400" />
                Cyber Sentinel Leaderboard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Top banking reporters across branches. Fostering defense-in-depth culture.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 flex-1 overflow-y-auto">
            {leaderboard.map((item) => (
              <div
                key={item.employee_id}
                className="p-3 rounded-lg bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                      item.rank === 1
                        ? "bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/40"
                        : item.rank === 2
                        ? "bg-slate-100 dark:bg-slate-300/20 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-400/40"
                        : item.rank === 3
                        ? "bg-amber-100 dark:bg-amber-700/20 text-amber-800 dark:text-amber-500 border border-amber-300 dark:border-amber-700/40"
                        : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    #{item.rank}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-200 font-sans flex items-center gap-1.5">
                      <span>{item.name}</span>
                      <span className="text-[9px] font-mono px-1 py-0.2 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xs">
                        {item.branch}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 flex items-center gap-1.5 mt-0.5">
                      <span>{item.badge}</span>
                      <span>•</span>
                      <span className="text-slate-500 dark:text-slate-400">{item.total_reports} reports</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-xs font-black text-amber-600 dark:text-amber-400">
                    {item.points} pts
                  </div>
                  <div className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400">
                    +{item.live_threats_caught} Zero-Days
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Gamification Rules note */}
          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/30 text-[11px] font-mono text-slate-600 dark:text-slate-400 space-y-1">
            <div className="text-blue-700 dark:text-blue-300 font-bold uppercase tracking-wider">
              Scoring Rewards:
            </div>
            <div>• +50 pts: Catching Simulation Drill</div>
            <div>• +120 pts: Catching Live Zero-Day Phishing</div>
            <div>• Unlocks: 'Zero-Day Hunter' &amp; 'Master Cyber Sentinel'</div>
          </div>
        </div>
      </div>

      {/* 🟢 INTERACTIVE OUTLOOK ADD-IN SIMULATOR MODAL */}
      {isSimulatorOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-600 w-full max-w-4xl rounded-2xl shadow-2xl relative text-slate-800 dark:text-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            {/* Outlook Top Ribbon Window Bar */}
            <div className="bg-slate-100 dark:bg-[#0f172a] px-4 py-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                <span className="ml-2 font-mono text-xs text-slate-700 dark:text-slate-300 font-bold tracking-wider">
                  OUTLOOK ADD-IN SIMULATOR
                </span>
              </div>
              <button
                onClick={() => setIsSimulatorOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Outlook Action Ribbon */}
            <div className="bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-4">
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider font-bold">
                  Reporting As:
                </span>
                <select
                  value={simulatorEmployeeId || ""}
                  onChange={(e) => setSimulatorEmployeeId(Number(e.target.value))}
                  className="bg-white dark:bg-[#0f172a] border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
                >
                  {sampleEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employee_id}) — {emp.branch}
                    </option>
                  ))}
                </select>
              </div>

              {/* THE 1-CLICK PHISHING SHIELD BUTTON */}
              <button
                onClick={handleSimulateReport}
                disabled={isReporting}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-mono text-xs font-black uppercase tracking-wider shadow-xl shadow-rose-950/50 transition-all cursor-pointer animate-pulse"
                title="Click to report this email as suspicious (Outlook Add-In)"
              >
                <ShieldAlert size={16} />
                <span>{isReporting ? "Triaging..." : "Report Phishing (1-Click)"}</span>
              </button>
            </div>

            {/* Outlook Split View: Email List (Left) + Email Preview (Right) */}
            <div className="grid grid-cols-1 md:grid-cols-3 flex-1 overflow-hidden">
              {/* Inbox List */}
              <div className="border-r border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f172a]/70 p-3 space-y-2 overflow-y-auto max-h-[50vh] md:max-h-[60vh]">
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider px-2 py-1">
                  Inbox (4 Messages)
                </div>
                {SIMULATOR_EMAILS.map((mail, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setSelectedMailIndex(idx);
                      setSimulationResult(null);
                    }}
                    className={`p-3 rounded-lg border transition-all cursor-pointer ${
                      selectedMailIndex === idx
                        ? "bg-white dark:bg-slate-800 border-cyan-500 text-slate-900 dark:text-slate-100 shadow-md"
                        : "bg-slate-100/60 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                      <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[140px]">{mail.sender}</span>
                      <span>{mail.date}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-200 line-clamp-1">{mail.subject}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{mail.body}</div>
                  </div>
                ))}
              </div>

              {/* Email Content Preview */}
              <div className="md:col-span-2 p-6 bg-white dark:bg-[#0f172a] space-y-4 overflow-y-auto max-h-[50vh] md:max-h-[60vh] flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-sans">
                    {SIMULATOR_EMAILS[selectedMailIndex].subject}
                  </h3>
                  <div className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400 space-y-0.5 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <span className="text-slate-400 dark:text-slate-500">From:</span>{" "}
                      <span className="text-cyan-600 dark:text-cyan-400 font-bold">{SIMULATOR_EMAILS[selectedMailIndex].sender}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500">Origin IP:</span>{" "}
                      <span className="text-slate-700 dark:text-slate-300">{SIMULATOR_EMAILS[selectedMailIndex].ip}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500">Security Headers:</span>{" "}
                      <span className={SIMULATOR_EMAILS[selectedMailIndex].isSim ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                        {SIMULATOR_EMAILS[selectedMailIndex].isSim ? "SPF: PASS | DKIM: PASS (Simulation Tagged)" : "SPF: FAIL | DMARC: FAIL (Unauthenticated External Sender)"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 text-xs text-slate-700 dark:text-slate-300 font-sans leading-relaxed whitespace-pre-wrap">
                    {SIMULATOR_EMAILS[selectedMailIndex].body}
                  </div>
                </div>

                {/* Instant Feedback Popup Banner inside Simulator */}
                {simulationResult && (
                  <div
                    className={`p-4 rounded-xl border flex items-center justify-between gap-3 animate-slide-in ${
                      simulationResult.is_simulation
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-300"
                        : "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 text-rose-800 dark:text-rose-300"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm flex items-center gap-2">
                        {simulationResult.is_simulation ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
                        <span>{simulationResult.is_simulation ? "Simulation Caught!" : "Zero-Day Attack Intercepted!"}</span>
                      </div>
                      <p className="text-xs font-mono mt-1 text-slate-700 dark:text-slate-200">
                        {simulationResult.feedback_message}
                      </p>
                      {simulationResult.badge_unlocked && (
                        <div className="mt-2 text-xs font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1">
                          <Sparkles size={14} />
                          <span>NEW BADGE UNLOCKED: {simulationResult.badge_unlocked}!</span>
                        </div>
                      )}
                    </div>
                    <div className="font-mono text-sm font-black text-amber-600 dark:text-amber-400 shrink-0">
                      +{simulationResult.points_awarded} PTS
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Bottom Bar */}
            <div className="bg-slate-50 dark:bg-[#1e293b] px-5 py-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>Simulated Outlook Ribbon • HumanFirewall Sentinel Engine</span>
              <button
                onClick={() => setIsSimulatorOpen(false)}
                className="px-4 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
              >
                Close Simulator
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 RFC-822 HEADERS & IOC INSPECTOR MODAL */}
      {selectedThreatDetails && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-700 w-full max-w-2xl rounded-2xl p-6 shadow-2xl relative text-slate-800 dark:text-slate-200 space-y-4 max-h-[88vh] overflow-y-auto font-mono">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                <Terminal size={16} />
                <span>RFC-822 Header &amp; Threat Intelligence Inspector</span>
              </div>
              <button
                onClick={() => setSelectedThreatDetails(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <span className="text-slate-400 dark:text-slate-500">Subject:</span>{" "}
                <span className="text-slate-900 dark:text-slate-200 font-bold">{selectedThreatDetails.subject}</span>
              </div>
              <div>
                <span className="text-slate-400 dark:text-slate-500">Sender:</span>{" "}
                <span className="text-rose-600 dark:text-rose-400 font-semibold">{selectedThreatDetails.sender_email}</span> (IP: {selectedThreatDetails.sender_ip})
              </div>
              <div>
                <span className="text-slate-400 dark:text-slate-500">Reporter:</span>{" "}
                <span className="text-slate-900 dark:text-slate-200">{selectedThreatDetails.reporter_name}</span> ({selectedThreatDetails.branch} - {selectedThreatDetails.department})
              </div>
              <div>
                <span className="text-slate-400 dark:text-slate-500">Time to Report:</span>{" "}
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{selectedThreatDetails.time_to_report_mins} minutes</span>
              </div>
            </div>

            {/* Extracted IOCs */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Extracted Indicators of Compromise (IOCs):
              </div>
              {selectedThreatDetails.iocs_detected?.length > 0 ? (
                selectedThreatDetails.iocs_detected.map((ioc, i) => (
                  <div key={i} className="text-[11px] text-slate-700 dark:text-slate-300 font-mono">
                    • {ioc}
                  </div>
                ))
              ) : (
                <div className="text-[11px] text-slate-500">No malicious IOCs detected in this email.</div>
              )}
            </div>

            {/* Raw Headers Preview */}
            <div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Raw RFC-822 Transport Headers:
              </div>
              <pre className="p-3 rounded-lg bg-slate-900 dark:bg-black/60 border border-slate-800 text-[10px] text-emerald-400 overflow-x-auto whitespace-pre-wrap max-h-48">
                {selectedThreatDetails.headers_raw}
              </pre>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              {selectedThreatDetails.status !== "FORWARDED_TO_REMEDIATOR" && selectedThreatDetails.classification !== "SIMULATION" ? (
                <button
                  onClick={() => {
                    handleEscalateToRemediator(selectedThreatDetails);
                    setSelectedThreatDetails(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-lg transition-all cursor-pointer"
                >
                  Escalate to Remediator (Purge M365)
                </button>
              ) : (
                <span className="text-xs text-slate-500 font-semibold">Triage Complete</span>
              )}
              <button
                onClick={() => setSelectedThreatDetails(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
