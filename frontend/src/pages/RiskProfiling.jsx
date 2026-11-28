import React, { useState, useEffect, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Building2,
  Users,
  Crosshair,
  TrendingUp,
  MapPin,
  RefreshCw,
  Download,
  Upload,
  Filter,
  Search,
  GraduationCap,
  ChevronRight,
  ChevronLeft,
  Flame,
  Radio,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Send,
  Zap,
  Copy,
  Terminal,
  Check,
  Play,
  X,
  Sparkles,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import API from "../services/api";
import { getWsBaseUrl } from "../config/apiConfig";
import { useModal } from "../context/ModalContext";

export default function RiskProfiling() {
  const { showAlert, showConfirm, showToast } = useModal();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState(null);

  // Live WebSocket Breach Stream & Attack Telemetry State
  const [wsConnected, setWsConnected] = useState(false);
  const [wsLogs, setWsLogs] = useState(() => {
    try {
      const s = sessionStorage.getItem("risk_ws_logs");
      return s ? JSON.parse(s) : [];
    } catch (_) {
      return [];
    }
  });
  const [lastGeneratedLink, setLastGeneratedLink] = useState(() => sessionStorage.getItem("risk_last_link") || "");
  const [copiedLink, setCopiedLink] = useState(false);
  const [isTerminalExpanded, setIsTerminalExpanded] = useState(false);

  // Phishing Attack Launchpad Modal State
  const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
  const [campaignName, setCampaignName] = useState("YES BANK Anti-Phishing Drill");
  const [subject, setSubject] = useState("[Action Required] RBI Mandatory KYC & Active Device Re-Verification");
  const [template, setTemplate] = useState("security");
  const [targetEmailsText, setTargetEmailsText] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Filter and Pagination State
  const [employees, setEmployees] = useState([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(12);

  const [selectedRegion, setSelectedRegion] = useState("ALL");
  const [selectedDepartment, setSelectedDepartment] = useState("ALL");
  const [selectedRiskLevel, setSelectedRiskLevel] = useState("ALL");
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState([]);
  const [isAssigning, setIsAssigning] = useState(false);

  // Sync logs and links to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem("risk_ws_logs", JSON.stringify(wsLogs.slice(0, 50)));
    } catch (_) {}
  }, [wsLogs]);

  useEffect(() => {
    try {
      sessionStorage.setItem("risk_last_link", lastGeneratedLink);
    } catch (_) {}
  }, [lastGeneratedLink]);

  // Fetch Summary Metrics (Standard)
  const fetchSummary = async () => {
    try {
      const res = await API.get("/risk-profile/summary");
      if (res.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error("Failed to load risk summary:", err);
      showToast({
        type: "error",
        message: "Failed to load risk summary telemetry."
      });
    }
  };

  // Fetch Summary Metrics (Silent Zero-Reload)
  const fetchSummarySilently = async () => {
    try {
      const res = await API.get("/risk-profile/summary");
      if (res.data) {
        setSummary(res.data);
      }
    } catch (_) {}
  };

  // Fetch Filtered Employees (Standard)
  const fetchEmployees = async () => {
    try {
      const params = {
        page,
        page_size: pageSize,
      };
      if (selectedRegion !== "ALL") params.region = selectedRegion;
      if (selectedDepartment !== "ALL") params.department = selectedDepartment;
      if (selectedRiskLevel !== "ALL") params.risk_level = selectedRiskLevel;
      if (repeatOnly) params.is_repeat_clicker = true;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await API.get("/risk-profile/employees", { params });
      if (res.data) {
        setEmployees(res.data.employees || []);
        setTotalEmployees(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
      }
    } catch (err) {
      console.error("Failed to load employee directory:", err);
    }
  };

  // Fetch Filtered Employees (Silent Zero-Reload)
  const fetchEmployeesSilently = async () => {
    try {
      const params = {
        page,
        page_size: pageSize,
      };
      if (selectedRegion !== "ALL") params.region = selectedRegion;
      if (selectedDepartment !== "ALL") params.department = selectedDepartment;
      if (selectedRiskLevel !== "ALL") params.risk_level = selectedRiskLevel;
      if (repeatOnly) params.is_repeat_clicker = true;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await API.get("/risk-profile/employees", { params });
      if (res.data) {
        setEmployees(res.data.employees || []);
        setTotalEmployees(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
      }
    } catch (_) {}
  };

  // Initial Load
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchSummary(), fetchEmployees()]);
      setLoading(false);
    };
    init();
  }, []);

  // Re-fetch employees when filters or page change
  useEffect(() => {
    fetchEmployees();
  }, [page, selectedRegion, selectedDepartment, selectedRiskLevel, repeatOnly, searchQuery]);

  // Live WebSocket Breach Stream & Auto-Sync
  useEffect(() => {
    let ws = null;
    let isCurrent = true;

    try {
      ws = new WebSocket(getWsBaseUrl());

      ws.onopen = () => {
        if (isCurrent) setWsConnected(true);
      };

      ws.onerror = () => {
        if (isCurrent) setWsConnected(false);
      };

      ws.onclose = () => {
        if (isCurrent) setWsConnected(false);
      };

      ws.onmessage = (event) => {
        if (!isCurrent) return;
        try {
          const message = JSON.parse(event.data);
          const time = new Date().toLocaleTimeString();

          if (message.type === "sent") {
            const entry = `[${time}] 📤 SENT → ${message.email || message.tracking_id}`;
            setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
            if (message.link) {
              setLastGeneratedLink(message.link);
              setWsLogs((prev) => [`[${time}] 🔗 PAYLOAD LINK → ${message.link}`, ...prev.slice(0, 49)]);
            }
            setEmployees((prev) =>
              prev.map((emp) =>
                emp.email.toLowerCase() === (message.email || "").toLowerCase()
                  ? { ...emp, simulations_sent: (emp.simulations_sent || 0) + 1 }
                  : emp
              )
            );
          } else if (message.type === "opened") {
            const entry = `[${time}] 👁️ OPENED → ${message.email || message.tracking_id}`;
            setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
          } else if (message.type === "clicked") {
            const entry = `[${time}] ⚠️ CLICK DETECTED → ${message.email || message.tracking_id}`;
            setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
            showToast({
              type: "warning",
              message: `[SIMULATION CLICK] ${message.email} clicked phishing payload! Risk score elevated.`
            });
            setEmployees((prev) =>
              prev.map((emp) => {
                if (emp.email.toLowerCase() === (message.email || "").toLowerCase()) {
                  const newClicks = (emp.simulations_clicked || 0) + 1;
                  const newScore = Math.min(100, Math.round(((emp.risk_score || 20) + 15) * 10) / 10);
                  const isRepeat = newClicks >= 2 || emp.is_repeat_clicker;
                  return {
                    ...emp,
                    simulations_clicked: newClicks,
                    risk_score: newScore,
                    is_repeat_clicker: isRepeat,
                    risk_level: newScore >= 75 ? "CRITICAL" : newScore >= 50 ? "HIGH" : "MEDIUM",
                    remediation_status: isRepeat ? "PENDING_ASSIGNMENT" : emp.remediation_status
                  };
                }
                return emp;
              })
            );
            fetchSummarySilently();
          } else if (message.type === "submitted") {
            const entry = `[${time}] 🚨 HARVESTED → ${message.email} (Password: ${message.password || '••••••••'})`;
            setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
            showToast({
              type: "error",
              message: `[CREDENTIAL HARVEST] ${message.email} submitted credentials! Quarantined.`
            });
            setEmployees((prev) =>
              prev.map((emp) => {
                if (emp.email.toLowerCase() === (message.email || "").toLowerCase()) {
                  const newSubs = (emp.simulations_submitted || 0) + 1;
                  const newScore = Math.min(100, Math.round(((emp.risk_score || 20) + 25) * 10) / 10);
                  return {
                    ...emp,
                    simulations_submitted: newSubs,
                    risk_score: newScore,
                    is_repeat_clicker: true,
                    risk_level: "CRITICAL",
                    remediation_status: "PENDING_ASSIGNMENT"
                  };
                }
                return emp;
              })
            );
            fetchSummarySilently();
          } else if (message.type === "campaign_update") {
            fetchSummarySilently();
            fetchEmployeesSilently();
          }
        } catch (e) {
          console.error("WS Packet parse error:", e);
        }
      };
    } catch (e) {
      console.warn("WebSocket init error:", e);
    }

    return () => {
      isCurrent = false;
      if (ws) {
        try { ws.close(); } catch (_) {}
      }
    };
  }, []);

  // Background Auto-Poll every 5 seconds (Guarantees zero manual reloads even if WebSocket stalls)
  useEffect(() => {
    const timer = setInterval(() => {
      fetchSummarySilently();
      fetchEmployeesSilently();
    }, 5000);
    return () => clearInterval(timer);
  }, [page, pageSize, selectedRegion, selectedDepartment, selectedRiskLevel, repeatOnly, searchQuery]);

  // Refresh handler
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchSummary(), fetchEmployees()]);
    setRefreshing(false);
    showToast({
      type: "success",
      message: "Risk profiling telemetry synchronized with YES BANK active directory."
    });
  };

  // Template switch handler
  const handleTemplateChange = (tpl) => {
    setTemplate(tpl);
    if (tpl === "security") {
      setSubject("[Action Required] RBI Mandatory KYC & Active Device Re-Verification");
    } else if (tpl === "reset") {
      setSubject("[YES BANK Security] Mandatory 90-Day CBS Password Reset Required");
    } else if (tpl === "suspension") {
      setSubject("[IT-Gov.in] Final Notice: Discrepancy in Corporate TDS Credit for FY 2025-26");
    }
  };

  // Open Attack Launchpad Modal
  const handleOpenLaunchModal = (prefilledEmail = null) => {
    if (prefilledEmail) {
      setTargetEmailsText(prefilledEmail);
    } else if (selectedIds.length > 0) {
      const selectedEmails = employees
        .filter((emp) => selectedIds.includes(emp.id))
        .map((emp) => emp.email);
      setTargetEmailsText(selectedEmails.join(", "));
    } else if (!targetEmailsText) {
      setTargetEmailsText("krishnatulasi.645@gmail.com");
    }
    setIsLaunchModalOpen(true);
  };

  // Deploy Social Engineering Attack Simulation
  const handleDeploySimulation = async () => {
    if (isSending) return;
    const rawAddrs = targetEmailsText
      .split(/[,\s\n\r]+/)
      .map((s) => s.trim())
      .filter((s) => s && s.includes("@"));

    if (rawAddrs.length === 0) {
      showToast({
        type: "error",
        message: "Please specify at least one valid candidate email address."
      });
      return;
    }

    setIsSending(true);
    try {
      const res = await API.post("/phishing/send", {
        emails: rawAddrs,
        subject: subject.trim() || "Urgent: Banking Security Notice",
        campaign_name: campaignName.trim() || "YES BANK Social Engineering Drill",
        template: template
      });

      showToast({
        type: "success",
        message: `Simulation attack deployed to ${rawAddrs.length} target(s)!`
      });

      const time = new Date().toLocaleTimeString();
      setWsLogs((prev) => [
        `[${time}] 🚀 CAMPAIGN DEPLOYED → ${campaignName} (${rawAddrs.length} recipients)`,
        ...prev.slice(0, 49)
      ]);

      // Silently sync summaries
      fetchSummarySilently();
      fetchEmployeesSilently();
    } catch (err) {
      console.error("Simulation dispatch failed:", err);
      const detail = err.response?.data?.detail;
      const msg = typeof detail === "string" ? detail : (err.response?.data?.message || err.message || "Failed to deploy simulation attack.");
      showToast({
        type: "error",
        message: msg
      });
    } finally {
      setIsSending(false);
    }
  };

  // Copy Test Link
  const handleCopyPayloadLink = () => {
    if (!lastGeneratedLink) return;
    navigator.clipboard.writeText(lastGeneratedLink);
    setCopiedLink(true);
    showToast({
      type: "success",
      message: "Simulation test link copied to clipboard!"
    });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Single Assign Remediation
  const handleAssignSingle = (emp) => {
    showConfirm({
      title: "MANDATORY REMEDIAL ENROLLMENT",
      message: `Enroll ${emp.name} (${emp.employee_id} - ${emp.branch}) into mandatory course: 'HumanFirewall Core: Banking Phishing & RBI Guidelines'?\n\nThis will trigger SCORM LMS enrollment and update CISO audit compliance logs.`,
      variant: "warning",
      confirmText: "Enroll in LMS",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          const res = await API.post("/risk-profile/assign-remediation", {
            employee_ids: [emp.id],
            training_module: "HumanFirewall Core: Banking Phishing & RBI Guidelines"
          });
          if (res.data && res.data.success) {
            showToast({
              type: "success",
              message: `Remedial training assigned to ${emp.name}. Status: In Progress.`
            });
            // Update local state immediately
            setEmployees((prev) =>
              prev.map((e) =>
                e.id === emp.id
                  ? { ...e, remediation_status: "TRAINING_IN_PROGRESS", trainings_assigned: e.trainings_assigned + 1 }
                  : e
              )
            );
            fetchSummary();
          }
        } catch (err) {
          showToast({
            type: "error",
            message: "Failed to assign remedial training."
          });
        }
      }
    });
  };

  // Bulk Assign Remediation
  const handleBulkAssign = () => {
    if (selectedIds.length === 0) return;

    showConfirm({
      title: "BULK REMEDIAL DISPATCH",
      message: `Dispatch mandatory HumanFirewall remediation courses to ${selectedIds.length} flagged banking employees?\n\nThis will push LMS enrollment notifications and tag employees as 'TRAINING_IN_PROGRESS'.`,
      variant: "danger",
      confirmText: `Enroll ${selectedIds.length} Employees`,
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          setIsAssigning(true);
          const res = await API.post("/risk-profile/assign-remediation", {
            employee_ids: selectedIds,
            training_module: "HumanFirewall Core: Banking Phishing & RBI Guidelines"
          });
          if (res.data && res.data.success) {
            showToast({
              type: "success",
              message: res.data.message
            });
            setSelectedIds([]);
            fetchEmployees();
            fetchSummary();
          }
        } catch (err) {
          showToast({
            type: "error",
            message: "Failed to process bulk remediation enrollment."
          });
        } finally {
          setIsAssigning(false);
        }
      }
    });
  };

  // Reseed baseline sample data
  const handleReseed = () => {
    showConfirm({
      title: "RESET & RESEED BASELINE TELEMETRY",
      message: "Are you sure you want to re-seed the YES BANK enterprise risk profiles? This will regenerate realistic baseline branch distributions across all 4 regions.",
      variant: "warning",
      confirmText: "Reseed Baseline",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          setLoading(true);
          await API.post("/risk-profile/seed-sample-data");
          await Promise.all([fetchSummary(), fetchEmployees()]);
          showToast({
            type: "success",
            message: "Enterprise risk profiling data successfully reseeded."
          });
        } catch (err) {
          showToast({
            type: "error",
            message: "Failed to reseed database."
          });
        } finally {
          setLoading(false);
        }
      }
    });
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!employees || employees.length === 0) {
      showToast({ type: "info", message: "No employee data available to export." });
      return;
    }

    const headers = [
      "Employee ID",
      "Name",
      "Email",
      "Region",
      "Branch",
      "Department",
      "Role",
      "Risk Score",
      "Risk Level",
      "Simulations Sent",
      "Simulations Clicked",
      "Credentials Submitted",
      "Phishing Reported",
      "Repeat Clicker",
      "Remediation Status"
    ];

    const rows = employees.map((e) => [
      `"${e.employee_id}"`,
      `"${e.name}"`,
      `"${e.email}"`,
      `"${e.region}"`,
      `"${e.branch}"`,
      `"${e.department}"`,
      `"${e.role}"`,
      e.risk_score,
      `"${e.risk_level}"`,
      e.simulations_sent,
      e.simulations_clicked,
      e.simulations_submitted,
      e.simulations_reported,
      e.is_repeat_clicker ? "YES" : "NO",
      `"${e.remediation_status}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `YES_BANK_Human_Risk_Register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast({
      type: "success",
      message: "Risk register CSV exported successfully."
    });
  };

  // File Upload Reference for Candidates Excel/CSV Import
  const importFileRef = useRef(null);

  // Download Sample Candidates Excel Template for Client
  const handleDownloadTemplate = () => {
    const templateData = [
      {
        "Employee ID": "YB-10001",
        "Full Name": "Aakash Verma",
        "Email Address": "aakash.verma@yesbank.in",
        "Department": "Retail Branch Operations",
        "Branch Office": "Mumbai Fort",
        "Region": "West",
        "Role / Designation": "Senior Cashier / Teller"
      },
      {
        "Employee ID": "YB-10002",
        "Full Name": "Pooja Hegde",
        "Email Address": "pooja.hegde@yesbank.in",
        "Department": "Treasury & Forex",
        "Branch Office": "Mumbai BKC Flagship",
        "Region": "West",
        "Role / Designation": "Treasury FX Desk Trader"
      },
      {
        "Employee ID": "YB-10003",
        "Full Name": "Rohan Mehra",
        "Email Address": "rohan.mehra@yesbank.in",
        "Department": "Retail Branch Operations",
        "Branch Office": "Delhi Connaught Place",
        "Region": "North",
        "Role / Designation": "Branch Relationship Officer"
      },
      {
        "Employee ID": "YB-10004",
        "Full Name": "Siddharth Rao",
        "Email Address": "siddharth.rao@yesbank.in",
        "Department": "Corporate & Wholesale Banking",
        "Branch Office": "Hyderabad HITEC City",
        "Region": "South",
        "Role / Designation": "Trade Finance Executive"
      },
      {
        "Employee ID": "YB-10005",
        "Full Name": "Debjani Sen",
        "Email Address": "debjani.sen@yesbank.in",
        "Department": "Wealth & Private Banking",
        "Branch Office": "Kolkata Salt Lake",
        "Region": "East",
        "Role / Designation": "Wealth Relationship Manager"
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Candidates_Template");
    XLSX.writeFile(wb, "YES_BANK_Candidates_Import_Template.xlsx");
    showToast("Sample Candidates Template Downloaded", "success");
  };

  // Import Candidates Excel / CSV file
  const handleImportExcel = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(sheet);

        if (!rawRows || rawRows.length === 0) {
          showAlert({
            title: "Empty File",
            message: "The uploaded file does not contain any candidate records.",
            variant: "warning"
          });
          return;
        }

        // Smart column header matching
        const parsedCandidates = rawRows.map((row) => {
          const keys = Object.keys(row);
          const getKey = (patterns) => {
            const foundKey = keys.find(k => patterns.some(p => k.toLowerCase().replace(/[\s_-]/g, "").includes(p)));
            return foundKey ? String(row[foundKey]).trim() : null;
          };

          const email = getKey(["mail", "email"]);
          const name = getKey(["name", "fullname", "candidate", "employee"]);
          const employee_id = getKey(["id", "empid", "code"]);
          const department = getKey(["dept", "department"]);
          const branch = getKey(["branch", "office", "location"]);
          const region = getKey(["region", "zone"]);
          const role = getKey(["role", "designation", "title", "job"]);

          return {
            email,
            name: name || (email ? email.split("@")[0].replace(".", " ") : "Banking Candidate"),
            employee_id: employee_id || `YB-${Math.floor(10000 + Math.random() * 90000)}`,
            department: department || "Retail Branch Operations",
            branch: branch || "Mumbai BKC Flagship",
            region: region || "West",
            role: role || "Banking Officer"
          };
        }).filter(c => c.email && c.email.includes("@"));

        if (parsedCandidates.length === 0) {
          showAlert({
            title: "Invalid Format",
            message: "Could not find valid candidate email addresses in the file. Please ensure there is an 'Email' column or download the sample template.",
            variant: "danger"
          });
          return;
        }

        const res = await API.post("/risk-profile/import-employees", {
          employees: parsedCandidates
        });

        if (res.data?.success) {
          showToast(res.data.message, "success");
          fetchSummary();
          fetchEmployees();
        }
      } catch (err) {
        console.error("Failed to parse candidate Excel file:", err);
        showAlert({
          title: "Import Error",
          message: "Failed to read candidate Excel file. Please ensure it is a valid .xlsx or .csv file.",
          variant: "danger"
        });
      } finally {
        if (importFileRef.current) importFileRef.current.value = "";
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Toggle selection
  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(employees.map((emp) => emp.id));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Helper colors
  const getRiskBadge = (level) => {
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

  const getRemediationBadge = (status) => {
    switch (status) {
      case "TRAINING_IN_PROGRESS":
        return "bg-cyan-500/15 border-cyan-500/30 text-cyan-300";
      case "PENDING_ASSIGNMENT":
        return "bg-rose-500/15 border-rose-500/30 text-rose-400 animate-pulse";
      case "OVERDUE":
        return "bg-purple-500/15 border-purple-500/30 text-purple-300";
      case "CLEARED":
      default:
        return "bg-emerald-500/15 border-emerald-500/30 text-emerald-400";
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="w-12 h-12 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin"></div>
        <div className="text-slate-400 font-mono text-sm tracking-wider animate-pulse">
          LOADING YES BANK HUMAN RISK INTELLIGENCE TELEMETRY...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      {/* 🟢 TOP IDENTITY & ACTION BANNER */}
      <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-cyan-500/10 via-transparent to-transparent pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-sm bg-blue-500/20 border border-blue-500/40 text-blue-300 font-mono text-[11px] font-bold tracking-wider">
                YES BANK LIMITED // SOW DEPLOYMENT
              </span>
              <span className="px-2.5 py-0.5 rounded-sm bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                RBI CSITE COMPLIANT
              </span>
              <span className="px-2.5 py-0.5 rounded-sm bg-purple-500/20 border border-purple-500/40 text-purple-300 font-mono text-[11px] font-bold tracking-wider">
                DPDP ACT 2023 READY
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-black text-slate-100 font-sans tracking-tight">
              Enterprise Risk Profiling &amp; Regional Branch Heatmap
            </h1>
            <p className="text-xs text-slate-400 font-mono mt-1">
              Contract Scope: 35,000 Employees + 10% Surge Buffer (38,500 Total Monitored Seats across West, North, South, East)
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Hidden Input for Excel File Import */}
            <input
              type="file"
              ref={importFileRef}
              accept=".xlsx, .xls, .csv"
              onChange={handleImportExcel}
              className="hidden"
            />

            <button
              onClick={() => handleOpenLaunchModal()}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 border border-blue-400 text-white text-xs font-mono font-bold tracking-wider shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-95"
              title="Configure and deploy live social engineering simulation attack"
            >
              <Crosshair size={14} className="text-cyan-200" />
              <span>Launch Simulation</span>
            </button>

            <button
              onClick={() => importFileRef.current?.click()}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 border border-cyan-500 text-white text-xs font-mono font-semibold transition-all cursor-pointer shadow-lg shadow-cyan-600/20 active:scale-95"
              title="Upload candidate Excel/CSV with columns: Employee ID, Name, Email, Department, Branch, Region, Role"
            >
              <Upload size={14} />
              <span>Import Candidates (.xlsx)</span>
            </button>

            <button
              onClick={handleDownloadTemplate}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
              title="Download pre-formatted sample Excel template for client"
            >
              <FileSpreadsheet size={14} className="text-cyan-400" />
              <span>Download Template</span>
            </button>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin text-cyan-400" : ""} />
              <span>{refreshing ? "Syncing..." : "Sync Telemetry"}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <Download size={14} className="text-emerald-400" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={handleReseed}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 text-rose-300 text-xs font-mono font-semibold transition-all cursor-pointer"
              title="Reseed sample data to baseline"
            >
              <RefreshCw size={14} />
              <span>Reseed Baseline</span>
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 LIVE BREACH STREAM & TELEMETRY CONSOLE */}
      <div className="bg-[#0b0f19] border border-slate-800 rounded-xl p-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${wsConnected ? "bg-emerald-400" : "bg-amber-400"}`}></span>
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${wsConnected ? "bg-emerald-500" : "bg-amber-500"}`}></span>
            </span>
            <span className="text-xs font-mono font-bold text-slate-200 flex items-center gap-2">
              LIVE BREACH TELEMETRY STREAM
              <span className="text-[10px] font-normal text-slate-500 hidden sm:inline">// WEBSOCKET ZERO-RELOAD SYNC</span>
            </span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${wsConnected ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-amber-500/10 text-amber-400 border border-amber-500/30"}`}>
              {wsConnected ? "STREAM CONNECTED" : "RECONNECTING"}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {lastGeneratedLink && (
              <div className="flex items-center gap-1.5 bg-slate-900 border border-cyan-500/40 rounded-lg px-2.5 py-1">
                <span className="text-[10px] font-mono text-cyan-300 font-bold">Latest Payload:</span>
                <button
                  onClick={handleCopyPayloadLink}
                  className="text-[10px] font-mono text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer bg-slate-800 px-2 py-0.5 rounded border border-slate-700"
                  title="Copy link to clipboard"
                >
                  {copiedLink ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                  <span>{copiedLink ? "Copied" : "Copy Link"}</span>
                </button>
                <a
                  href={lastGeneratedLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 bg-cyan-950/60 hover:bg-cyan-900 px-2 py-0.5 rounded border border-cyan-500/40 cursor-pointer font-bold"
                  title="Test clicking payload in a new tab"
                >
                  <ExternalLink size={11} />
                  <span>Test Link in New Tab</span>
                </a>
              </div>
            )}

            <button
              onClick={() => setIsTerminalExpanded(!isTerminalExpanded)}
              className="text-[11px] font-mono text-slate-400 hover:text-slate-200 flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-800 hover:border-slate-700 cursor-pointer"
            >
              <Terminal size={12} className="text-cyan-400" />
              <span>{isTerminalExpanded ? "Collapse Feed" : "Expand Stream"}</span>
              {isTerminalExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>
        </div>

        {/* Console / Terminal Body */}
        <div className={`mt-3 font-mono text-xs transition-all ${isTerminalExpanded ? "max-h-64" : "max-h-16"} overflow-y-auto space-y-1 bg-[#050811] p-3 rounded-lg border border-slate-900 scrollbar-thin`}>
          {wsLogs.length === 0 ? (
            <div className="text-slate-600 text-[11px] italic">
              Listening on secure WebSocket port for real-time breach telemetry (emails sent, link clicks, credential intercepts)...
            </div>
          ) : (
            wsLogs.map((log, idx) => {
              const isClick = log.includes("CLICK");
              const isHarvest = log.includes("HARVEST") || log.includes("SUBMIT");
              const isSent = log.includes("SENT");
              const isLink = log.includes("PAYLOAD LINK");
              return (
                <div
                  key={idx}
                  className={`text-[11px] tracking-tight leading-relaxed flex items-center gap-2 ${
                    isHarvest ? "text-rose-400 font-bold" : isClick ? "text-amber-300 font-semibold" : isLink ? "text-cyan-400" : isSent ? "text-emerald-400" : "text-slate-400"
                  }`}
                >
                  <span>{log}</span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 🟢 TOP EXECUTIVE METRICS (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Bank-wide Risk Score */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Bank Human Risk Score</span>
            <ShieldAlert size={16} className="text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100 font-sans tracking-tight">
              {summary?.bank_wide_risk_score ?? "38.1"}
            </span>
            <span className="text-xs text-slate-400 font-mono">/ 100</span>
            <span
              className={`ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm border ${getRiskBadge(
                summary?.bank_risk_rating || "MEDIUM"
              )}`}
            >
              {summary?.bank_risk_rating || "MODERATE"}
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500"
              style={{ width: `${summary?.bank_wide_risk_score || 38.1}%` }}
            ></div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-mono flex justify-between">
            <span>Target Benchmark: &lt; 20.0</span>
            <span>RBI Watchlist Tier</span>
          </div>
        </div>

        {/* Monitored Seats */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Monitored Seats</span>
            <Users size={16} className="text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100 font-sans tracking-tight">
              {summary?.monitored_headcount?.toLocaleString() || "38,500"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
              100% COVERAGE
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Base Contract:</span>
            <span className="text-slate-200 font-semibold">35,000 Employees</span>
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Surge Buffer (+10%):</span>
            <span className="text-emerald-400 font-semibold">+3,500 Seats</span>
          </div>
        </div>

        {/* Repeat Clickers */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Quarantine Repeat Clickers</span>
            <Flame size={16} className="text-rose-400 animate-pulse" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-rose-400 font-sans tracking-tight">
              {summary?.repeat_clickers_quarantine ?? "30"}
            </span>
            <span className="text-xs text-slate-400 font-mono">active</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-rose-500/15 border border-rose-500/30 text-rose-300">
              ACTION REQ.
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Projected Bank-Wide:</span>
            <span className="text-rose-300 font-semibold">
              ~{summary?.projected_bank_repeat_clickers?.toLocaleString() || "8,750"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Remediation Rate:</span>
            <span className="text-cyan-400 font-semibold">43.3% Enrolled</span>
          </div>
        </div>

        {/* High Risk Branches */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>High-Risk Branches</span>
            <Building2 size={16} className="text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-400 font-sans tracking-tight">
              {summary?.high_risk_branches_count ?? "2"}
            </span>
            <span className="text-xs text-slate-400 font-mono">branches</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/30 text-amber-300">
              ELEVATED RISK
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Top Vulnerable:</span>
            <span className="text-rose-400 font-semibold truncate max-w-[150px]">
              {summary?.top_vulnerable_branches?.[0]?.branch || "Mumbai Fort"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Branch Simulation Rate:</span>
            <span className="text-slate-200 font-semibold">
              {summary?.simulations?.click_rate ?? "19.0"}% Clicks
            </span>
          </div>
        </div>
      </div>

      {/* 🟢 REGIONAL HEATMAP CARDS (4 REGIONS) */}
      <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <MapPin size={18} className="text-cyan-400" />
              Regional Vulnerability Heatmap &amp; Banking Hubs
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Click a regional zone below to drill down into corresponding branch banking telemetry.
            </p>
          </div>
          {selectedRegion !== "ALL" && (
            <button
              onClick={() => setSelectedRegion("ALL")}
              className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
            >
              Reset to All Regions &times;
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {summary?.regional_breakdown?.map((reg) => {
            const isSelected = selectedRegion === reg.region;
            return (
              <div
                key={reg.region}
                onClick={() => setSelectedRegion(isSelected ? "ALL" : reg.region)}
                className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${
                  isSelected
                    ? "bg-cyan-950/30 border-cyan-500 shadow-lg shadow-cyan-900/20"
                    : "bg-[#0b0f19] border-slate-800 hover:border-slate-700 hover:bg-slate-900/40"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        reg.risk_level === "CRITICAL"
                          ? "bg-rose-500"
                          : reg.risk_level === "HIGH"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                    ></span>
                    {reg.region} Region
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-sm border ${getRiskBadge(
                      reg.risk_level
                    )}`}
                  >
                    {reg.risk_score} RISK
                  </span>
                </div>

                <div className="text-2xl font-black text-slate-100 font-sans">
                  {reg.headcount?.toLocaleString()}{" "}
                  <span className="text-xs font-mono text-slate-400 font-normal">seats</span>
                </div>

                <div className="mt-3 space-y-1.5 text-[11px] font-mono text-slate-400 border-t border-slate-800/80 pt-2.5">
                  <div className="flex justify-between">
                    <span>Click Rate:</span>
                    <span className="text-amber-400 font-semibold">{reg.click_rate}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Report Rate:</span>
                    <span className="text-emerald-400 font-semibold">{reg.report_rate}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Repeat Clickers:</span>
                    <span className="text-rose-400 font-semibold">
                      {reg.repeat_clickers_sample} ({reg.projected_repeat_clickers?.toLocaleString()} proj.)
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-800/40">
                    <span className="text-slate-500">Most Vulnerable:</span>
                    <span className="text-slate-300 font-semibold truncate max-w-[120px]" title={reg.top_vulnerable_branch}>
                      {reg.top_vulnerable_branch}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-cyan-400 group-hover:text-cyan-300">
                  <span>{isSelected ? "Active Filter" : "Click to Filter"}</span>
                  <ChevronRight size={12} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 🟢 TOP VULNERABLE BRANCHES & DEPARTMENT BREAKDOWN (2 COLUMNS) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Vulnerable Branches Ranking */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Building2 size={16} className="text-amber-400" />
                Top Vulnerable Branches (Intervention Queue)
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Branches requiring targeted branch-level phishing drills &amp; on-site briefings.
              </p>
            </div>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto">
            {summary?.top_vulnerable_branches?.map((b, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-[#0b0f19] border border-slate-800/80 hover:border-slate-700 transition-all flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-md bg-slate-800 flex items-center justify-center font-mono text-xs font-bold text-slate-300 shrink-0">
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      <span>{b.branch}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-800 text-slate-400 rounded-sm">
                        {b.region}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 flex items-center gap-3 mt-0.5">
                      <span>{b.repeat_clickers} Repeat Clickers</span>
                      <span>•</span>
                      <span>{b.click_rate}% Click Rate</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-block font-mono text-xs font-bold px-2 py-0.5 rounded-sm border ${getRiskBadge(
                      b.risk_level
                    )}`}
                  >
                    {b.risk_score} / 100
                  </span>
                  <div className="text-[10px] font-mono text-slate-500 mt-1">
                    {b.risk_level} RISK
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Departmental Risk Breakdown */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Users size={16} className="text-purple-400" />
                Department Vulnerability Ranking
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Department human risk exposure ranked by phishing failure frequency.
              </p>
            </div>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto">
            {summary?.department_breakdown?.map((dept, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-[#0b0f19] border border-slate-800/80 hover:border-slate-700 transition-all"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-200 font-sans">
                    {dept.department}
                  </span>
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="text-slate-400">{dept.click_rate}% Click</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-emerald-400">{dept.report_rate}% Report</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-sm border ${getRiskBadge(
                        dept.risk_level
                      )}`}
                    >
                      {dept.risk_score}
                    </span>
                  </div>
                </div>

                {/* Progress Meter */}
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      dept.risk_score >= 50
                        ? "bg-rose-500"
                        : dept.risk_score >= 35
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(dept.risk_score * 1.5, 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 🟢 REPEAT CLICKER QUARANTINE & EMPLOYEE DIRECTORY */}
      <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        {/* Directory Header & Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <ShieldAlert size={18} className="text-rose-400" />
              Repeat Clickers Quarantine &amp; Banking Risk Directory
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              Filter by banking region, branch, department, or quarantine status. Assign 1-click remediation.
            </p>
          </div>

          {/* Bulk Action Button */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-mono text-cyan-400">
                {selectedIds.length} employees selected
              </span>
              <button
                onClick={() => handleOpenLaunchModal()}
                className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-lg shadow-blue-900/30 transition-all cursor-pointer active:scale-95"
              >
                <Crosshair size={14} />
                <span>Simulate Attack ({selectedIds.length})</span>
              </button>
              <button
                onClick={handleBulkAssign}
                disabled={isAssigning}
                className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-lg shadow-rose-900/30 transition-all cursor-pointer active:scale-95"
              >
                <GraduationCap size={14} />
                <span>Bulk Remediation</span>
              </button>
            </div>
          )}
        </div>

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-1">
          {/* Search Input */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search name, ID, branch..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="w-full bg-[#0b0f19] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 font-mono focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {/* Region Filter */}
          <select
            value={selectedRegion}
            onChange={(e) => {
              setSelectedRegion(e.target.value);
              setPage(1);
            }}
            className="bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Regions</option>
            <option value="West">West (Mumbai HQ, Pune, Ahmedabad)</option>
            <option value="North">North (Delhi NCR, Punjab, UP)</option>
            <option value="South">South (Bengaluru, Hyderabad, Chennai)</option>
            <option value="East">East (Kolkata, Bhubaneswar, Guwahati)</option>
          </select>

          {/* Department Filter */}
          <select
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              setPage(1);
            }}
            className="bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Departments</option>
            <option value="Treasury & Forex">Treasury &amp; Forex</option>
            <option value="Retail Branch Operations">Retail Branch Operations</option>
            <option value="Wealth & Private Banking">Wealth &amp; Private Banking</option>
            <option value="Corporate & Wholesale Banking">Corporate &amp; Wholesale Banking</option>
            <option value="IT & Cloud Infrastructure">IT &amp; Cloud Infrastructure</option>
            <option value="Credit & Risk Underwriting">Credit &amp; Risk Underwriting</option>
            <option value="Senior Leadership & CXO">Senior Leadership &amp; CXO</option>
          </select>

          {/* Risk Level Filter */}
          <select
            value={selectedRiskLevel}
            onChange={(e) => {
              setSelectedRiskLevel(e.target.value);
              setPage(1);
            }}
            className="bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Risk Tiers</option>
            <option value="CRITICAL">CRITICAL (&gt; 70)</option>
            <option value="HIGH">HIGH (45 - 70)</option>
            <option value="MEDIUM">MEDIUM (25 - 45)</option>
            <option value="LOW">LOW (&lt; 25)</option>
          </select>

          {/* Repeat Clickers Toggle */}
          <button
            onClick={() => {
              setRepeatOnly(!repeatOnly);
              setPage(1);
            }}
            className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer ${
              repeatOnly
                ? "bg-rose-950/60 border-rose-500 text-rose-300"
                : "bg-[#0b0f19] border-slate-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Flame size={14} className={repeatOnly ? "text-rose-400 animate-pulse" : ""} />
            <span>Repeat Clickers Only</span>
          </button>
        </div>

        {/* Directory Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0b0f19] border-b border-slate-800 text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                <th className="p-3 w-8">
                  <input
                    type="checkbox"
                    onChange={toggleSelectAll}
                    checked={selectedIds.length > 0 && selectedIds.length === employees.length}
                    className="cursor-pointer rounded bg-slate-900 border-slate-700"
                  />
                </th>
                <th className="p-3">Employee</th>
                <th className="p-3">Branch &amp; Region</th>
                <th className="p-3">Department &amp; Role</th>
                <th className="p-3">Risk Score</th>
                <th className="p-3">Simulation History</th>
                <th className="p-3">Remediation Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-mono text-xs">
                    No employees matching the selected criteria.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr
                    key={emp.id}
                    className={`hover:bg-slate-900/40 transition-colors ${
                      emp.is_repeat_clicker ? "bg-rose-950/10" : ""
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(emp.id)}
                        onChange={() => toggleSelectOne(emp.id)}
                        className="cursor-pointer rounded bg-slate-900 border-slate-700"
                      />
                    </td>

                    {/* Employee Info */}
                    <td className="p-3">
                      <div className="font-bold text-slate-200 font-sans flex items-center gap-1.5">
                        <span>{emp.name}</span>
                        {emp.is_repeat_clicker && (
                          <span
                            title="Repeat Clicker (Quarantined)"
                            className="px-1.5 py-0.2 rounded-xs bg-rose-500/20 text-rose-400 text-[9px] font-mono font-bold"
                          >
                            REPEAT
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {emp.employee_id} • {emp.email}
                      </div>
                    </td>

                    {/* Branch & Region */}
                    <td className="p-3 font-mono">
                      <div className="text-slate-200 font-semibold">{emp.branch}</div>
                      <div className="text-[10px] text-slate-500">{emp.region} Region</div>
                    </td>

                    {/* Department & Role */}
                    <td className="p-3 font-mono">
                      <div className="text-slate-300">{emp.department}</div>
                      <div className="text-[10px] text-slate-500">{emp.role}</div>
                    </td>

                    {/* Risk Score */}
                    <td className="p-3 font-mono">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold text-xs px-2 py-0.5 rounded-sm border ${getRiskBadge(
                            emp.risk_level
                          )}`}
                        >
                          {emp.risk_score}
                        </span>
                        <span className="text-[10px] text-slate-500">{emp.risk_level}</span>
                      </div>
                    </td>

                    {/* Simulation History */}
                    <td className="p-3 font-mono text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400" title="Simulations Sent">
                          S:{emp.simulations_sent}
                        </span>
                        <span className="text-amber-400 font-bold" title="Simulations Clicked">
                          C:{emp.simulations_clicked}
                        </span>
                        <span className="text-rose-400 font-bold" title="Credentials Submitted">
                          Sub:{emp.simulations_submitted}
                        </span>
                        <span className="text-emerald-400 font-bold" title="Phishing Reported">
                          Rep:{emp.simulations_reported}
                        </span>
                      </div>
                    </td>

                    {/* Remediation Status */}
                    <td className="p-3 font-mono">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border inline-block ${getRemediationBadge(
                          emp.remediation_status
                        )}`}
                      >
                        {emp.remediation_status}
                      </span>
                      {emp.trainings_assigned > 0 && (
                        <div className="text-[9px] text-slate-500 mt-0.5">
                          Assigned: {emp.trainings_assigned} | Done: {emp.trainings_completed}
                        </div>
                      )}
                    </td>

                    {/* Action */}
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenLaunchModal(emp.email)}
                          className="px-2 py-1 rounded bg-blue-600/20 hover:bg-blue-600 border border-blue-500/40 text-blue-300 hover:text-white font-mono text-[10px] font-bold tracking-wider transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                          title={`Simulate phishing attack against ${emp.name}`}
                        >
                          <Crosshair size={11} />
                          <span>Simulate</span>
                        </button>

                        {emp.remediation_status === "CLEARED" ? (
                          <button
                            onClick={() => handleAssignSingle(emp)}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-mono text-[10px] font-semibold transition-all cursor-pointer border border-slate-700"
                          >
                            Assign Training
                          </button>
                        ) : emp.remediation_status === "PENDING_ASSIGNMENT" ? (
                          <button
                            onClick={() => handleAssignSingle(emp)}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-rose-900/30"
                          >
                            Enroll LMS
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono text-cyan-400 font-semibold flex items-center justify-end gap-1">
                            <CheckCircle2 size={12} />
                            Enrolled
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

        {/* Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800 text-xs font-mono text-slate-400">
          <div>
            Showing {(page - 1) * pageSize + 1} -{" "}
            {Math.min(page * pageSize, totalEmployees)} of {totalEmployees} banking profiles
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-slate-300 transition-all cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <span className="px-3 py-1 bg-[#0b0f19] border border-slate-800 rounded text-slate-200">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-slate-300 transition-all cursor-pointer flex items-center gap-1"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 PHISHING ATTACK LAUNCHPAD MODAL */}
      {isLaunchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121826] border border-slate-700 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-[#0f1420]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  <Crosshair size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100 font-sans">
                    Deploy Social Engineering Simulation
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    YES BANK Authorized Attack Vector // Zero-Day Phishing Engine
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsLaunchModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Campaign Name */}
              <div>
                <label className="block text-xs font-mono font-bold text-slate-300 mb-1.5 uppercase">
                  Campaign Title
                </label>
                <input
                  type="text"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
                  placeholder="e.g. Q4 YES BANK Social Engineering Drill"
                />
              </div>

              {/* Template Selection */}
              <div>
                <label className="block text-xs font-mono font-bold text-slate-300 mb-1.5 uppercase">
                  Attack Vector &amp; Email Template
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleTemplateChange("security")}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                      template === "security"
                        ? "bg-blue-950/60 border-blue-500 text-blue-300 shadow-md shadow-blue-950/50"
                        : "bg-[#0b0f19] border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold font-sans">RBI Mandatory KYC</span>
                      <ShieldAlert size={14} className={template === "security" ? "text-blue-400" : "text-slate-500"} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Security alert requesting active device and KYC re-verification.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTemplateChange("reset")}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                      template === "reset"
                        ? "bg-indigo-950/60 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-950/50"
                        : "bg-[#0b0f19] border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold font-sans">CBS Password Reset</span>
                      <Zap size={14} className={template === "reset" ? "text-indigo-400" : "text-slate-500"} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Mandatory password expiry notice harvesting credentials.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTemplateChange("suspension")}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                      template === "suspension"
                        ? "bg-rose-950/60 border-rose-500 text-rose-300 shadow-md shadow-rose-950/50"
                        : "bg-[#0b0f19] border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold font-sans">IT-Dept TDS Refund</span>
                      <Flame size={14} className={template === "suspension" ? "text-rose-400" : "text-slate-500"} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Urgent tax discrepancy notice with penalty deadline hook.
                    </div>
                  </button>
                </div>
              </div>

              {/* Subject Line */}
              <div>
                <label className="block text-xs font-mono font-bold text-slate-300 mb-1.5 uppercase">
                  Email Subject Header
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
                  placeholder="Subject line seen by recipient"
                />
              </div>

              {/* Target Candidate Emails */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-mono font-bold text-slate-300 uppercase">
                    Target Candidate Email(s)
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">
                    Separate multiple emails with commas or spaces
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={targetEmailsText}
                  onChange={(e) => setTargetEmailsText(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-slate-700 rounded-lg p-3 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
                  placeholder="e.g. krishnatulasi.645@gmail.com, aakash.verma@yesbank.in"
                />
              </div>

              {/* Generated Test Payload Alert (if available) */}
              {lastGeneratedLink && (
                <div className="bg-slate-900/90 border border-cyan-500/40 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-cyan-400 flex items-center gap-1.5">
                      <Sparkles size={13} />
                      ACTIVE SIMULATION PAYLOAD GENERATED
                    </span>
                    <span className="text-[9px] font-mono text-slate-500">READY FOR LIVE TESTING</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-300 truncate bg-black/40 p-2 rounded border border-slate-800">
                    {lastGeneratedLink}
                  </div>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={handleCopyPayloadLink}
                      className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-700"
                    >
                      {copiedLink ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      <span>{copiedLink ? "Link Copied!" : "Copy Payload Link"}</span>
                    </button>
                    <a
                      href={lastGeneratedLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md shadow-cyan-900/40"
                    >
                      <ExternalLink size={13} />
                      <span>Test Link in New Tab</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-800 bg-[#0f1420] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsLaunchModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-xs font-semibold transition-all cursor-pointer border border-slate-700"
              >
                Close
              </button>

              <button
                type="button"
                onClick={handleDeploySimulation}
                disabled={isSending}
                className="flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
              >
                {isSending ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Deploying Attack...</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>Deploy Simulation Attack</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
