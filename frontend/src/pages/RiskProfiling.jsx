import React, { useState, useEffect, useMemo, useRef, useContext } from "react";
import * as XLSX from "xlsx";
import { AuthContext } from "../context/AuthContext";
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
  ChevronDown,
  Trash2,
  Plus,
  Square,
  Layers,
  Gauge,
  Clock,
  FileText
} from "lucide-react";
import API from "../services/api";
import { getWsBaseUrl } from "../config/apiConfig";
import { useModal } from "../context/ModalContext";

export default function RiskProfiling() {
  const { showAlert, showConfirm, showToast } = useModal();
  const { isAdmin, userRole } = useContext(AuthContext) || {};

  // Helper for safe JSON localStorage retrieval
  const getStored = (key, fallback) => {
    try {
      const val = localStorage.getItem(key);
      if (val === null || val === undefined) return fallback;
      return JSON.parse(val);
    } catch (_) {
      return fallback;
    }
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "simulation" | "employees"
  const [summary, setSummary] = useState(null);

  // Live WebSocket Breach Stream & Attack Telemetry State
  const [wsConnected, setWsConnected] = useState(false);
  const [wsLogs, setWsLogs] = useState(() => getStored("risk_ws_logs", []));
  const [lastGeneratedLink, setLastGeneratedLink] = useState(() => {
    try {
      return localStorage.getItem("risk_last_link") || "";
    } catch (_) {
      return "";
    }
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const [isTerminalExpanded, setIsTerminalExpanded] = useState(() => getStored("risk_terminal_expanded", false));

  // Campaigns List and Active Campaign ID (Campaign Lifecycle)
  const [campaignsList, setCampaignsList] = useState([]);
  const [activeCampaignId, setActiveCampaignId] = useState(() => getStored("risk_active_campaign_id", null));
  const [isNewCampaignModalOpen, setIsNewCampaignModalOpen] = useState(false);
  const [newCampaignNameInput, setNewCampaignNameInput] = useState("");
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);

  // Phishing Attack Launchpad State (100% Persistent across dashboards)
  const [campaignName, setCampaignName] = useState(() => {
    try {
      return localStorage.getItem("risk_campaign_name") || "Enterprise Security Assessment";
    } catch (_) {
      return "Enterprise Security Assessment";
    }
  });
  const [subject, setSubject] = useState(() => {
    try {
      return localStorage.getItem("risk_subject") || "[Action Required] RBI Mandatory KYC & Active Device Re-Verification";
    } catch (_) {
      return "[Action Required] RBI Mandatory KYC & Active Device Re-Verification";
    }
  });
  const [template, setTemplate] = useState(() => {
    try {
      return localStorage.getItem("risk_template") || "security";
    } catch (_) {
      return "security";
    }
  });
  const [targetEmailsText, setTargetEmailsText] = useState(() => {
    try {
      return localStorage.getItem("risk_target_emails") || "";
    } catch (_) {
      return "";
    }
  });
  const [isSending, setIsSending] = useState(false);
  const [targetMode, setTargetMode] = useState(() => {
    try {
      return localStorage.getItem("risk_target_mode") || "upload";
    } catch (_) {
      return "upload";
    }
  });
  const [importedCohort, setImportedCohort] = useState(() => getStored("risk_imported_cohort", []));
  const [isDraggingExcel, setIsDraggingExcel] = useState(false);
  const [campaignStats, setCampaignStats] = useState(() => getStored("risk_campaign_stats", { sent: 0, opened: 0, clicked: 0, submitted: 0 }));

  // High-Scale Ingestion & Progress State (Supports 35,000+ candidates)
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const [totalCohortCount, setTotalCohortCount] = useState(() => getStored("risk_total_cohort_count", 0));

  // Manual Candidate Entry State (Full Employee Details)
  const [manualCandidates, setManualCandidates] = useState([]);
  const [manualForm, setManualForm] = useState({
    employee_id: "",
    name: "",
    email: "",
    department: "Retail Branch Operations",
    branch: "",
    region: "West",
    role: ""
  });

  // Simulation Bulk Management & Employee Delete State
  const [isManageSimulationsOpen, setIsManageSimulationsOpen] = useState(false);
  const [selectedCampaignIds, setSelectedCampaignIds] = useState([]);
  const [isDeletingEmployees, setIsDeletingEmployees] = useState(false);

  // Priority 2: Simulation Dispatch Speed & Pacing State
  const [dispatchMode, setDispatchMode] = useState(() => {
    try {
      return localStorage.getItem("risk_dispatch_mode") || "sprint";
    } catch (_) {
      return "sprint";
    }
  });

  // Filter and Pagination State (Persistent)
  const [employees, setEmployees] = useState([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(() => getStored("risk_page", 1));
  const [pageSize] = useState(12);

  const [selectedRegion, setSelectedRegion] = useState(() => {
    try { return localStorage.getItem("risk_selected_region") || "ALL"; } catch (_) { return "ALL"; }
  });
  const [selectedDepartment, setSelectedDepartment] = useState(() => {
    try { return localStorage.getItem("risk_selected_department") || "ALL"; } catch (_) { return "ALL"; }
  });
  const [selectedRiskLevel, setSelectedRiskLevel] = useState(() => {
    try { return localStorage.getItem("risk_selected_risk_level") || "ALL"; } catch (_) { return "ALL"; }
  });
  const [repeatOnly, setRepeatOnly] = useState(() => getStored("risk_repeat_only", false));
  const [searchQuery, setSearchQuery] = useState(() => {
    try { return localStorage.getItem("risk_search_query") || ""; } catch (_) { return ""; }
  });

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState(() => getStored("risk_selected_ids", []));
  const [isAssigning, setIsAssigning] = useState(false);

  // 🟢 PERSISTENCE SYNC: Store every state change to localStorage & sessionStorage
  useEffect(() => {
    try {
      localStorage.setItem("risk_ws_logs", JSON.stringify(wsLogs.slice(0, 50)));
      sessionStorage.setItem("risk_ws_logs", JSON.stringify(wsLogs.slice(0, 50)));
    } catch (_) { }
  }, [wsLogs]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_last_link", lastGeneratedLink);
      sessionStorage.setItem("risk_last_link", lastGeneratedLink);
    } catch (_) { }
  }, [lastGeneratedLink]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_terminal_expanded", JSON.stringify(isTerminalExpanded));
    } catch (_) { }
  }, [isTerminalExpanded]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_campaign_name", campaignName);
    } catch (_) { }
  }, [campaignName]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_subject", subject);
    } catch (_) { }
  }, [subject]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_template", template);
    } catch (_) { }
  }, [template]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_target_emails", targetEmailsText);
    } catch (_) { }
  }, [targetEmailsText]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_target_mode", targetMode);
    } catch (_) { }
  }, [targetMode]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_imported_cohort", JSON.stringify(importedCohort));
    } catch (_) { }
  }, [importedCohort]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_campaign_stats", JSON.stringify(campaignStats));
    } catch (_) { }
  }, [campaignStats]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_total_cohort_count", JSON.stringify(totalCohortCount));
    } catch (_) { }
  }, [totalCohortCount]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_dispatch_mode", dispatchMode);
    } catch (_) { }
  }, [dispatchMode]);

  // Dynamic Target Count calculation
  const currentTargetCount = useMemo(() => {
    if (targetMode === "upload" && (totalCohortCount > 0 || importedCohort.length > 0)) {
      return totalCohortCount || importedCohort.length;
    }
    if (targetMode === "manual") {
      const formHasEmail = manualForm.email.trim().includes("@") &&
        !manualCandidates.some((c) => c.email.toLowerCase() === manualForm.email.trim().toLowerCase());
      return manualCandidates.length + (formHasEmail ? 1 : 0);
    }
    if (!targetEmailsText) return 0;
    return targetEmailsText.split(/[,\s\n\r]+/).filter((e) => e && e.includes("@")).length;
  }, [targetMode, totalCohortCount, importedCohort, targetEmailsText, manualCandidates, manualForm.email]);

  // Smart Volume & Speed Compatibility Advisor (Priority 2)
  const speedAdvisor = useMemo(() => {
    const count = currentTargetCount;
    // Condition 1: High Volume with Turbo Mode
    if (count >= 500 && dispatchMode === "turbo") {
      const suggested = count >= 10000 ? "balanced" : "sprint";
      const suggestedLabel = count >= 10000 ? "Balanced Window (1-2 Hours)" : "Fast Sprint (15-30 Mins)";
      return {
        isOptimal: false,
        severity: "warning",
        title: "Speed Incompatibility Warning",
        message: `Turbo Mode (Instant) does not suit this large amount of data (${count.toLocaleString()} candidates). Blasting thousands of emails simultaneously triggers enterprise spam filter blacklisting and risks mail server throttling.`,
        suggestedMode: suggested,
        suggestedLabel: suggestedLabel
      };
    }

    // Condition 2: Small Cohort with Stealth or Balanced Mode
    if (count <= 10 && (dispatchMode === "stealth" || dispatchMode === "balanced")) {
      return {
        isOptimal: false,
        severity: "info",
        title: "Sub-Optimal Speed Notice",
        message: `For a small test cohort of only ${count} recipient(s), ${dispatchMode === "stealth" ? "Stealth" : "Balanced"} mode introduces unnecessary waiting delays.`,
        suggestedMode: "turbo",
        suggestedLabel: "Turbo Mode (Instant Delivery)"
      };
    }

    // Condition 3: Very High Volume (>= 25,000) with Turbo
    if (count >= 25000 && dispatchMode === "turbo") {
      return {
        isOptimal: false,
        severity: "danger",
        title: "Critical Volume Incompatibility",
        message: `Turbo Mode cannot handle ${count.toLocaleString()} candidates safely. Enterprise SMTP and Office 365 will reject instant mass-blasts.`,
        suggestedMode: "sprint",
        suggestedLabel: "Fast Sprint (15-30 Mins)"
      };
    }

    // Optimal Match
    let est = "Instant (< 10 sec)";
    if (dispatchMode === "sprint") est = count > 1000 ? "~15 to 25 mins" : "< 2 mins";
    if (dispatchMode === "balanced") est = count > 1000 ? "~1 to 2 hours" : "< 10 mins";
    if (dispatchMode === "stealth") est = count > 1000 ? "~4 to 6 hours" : "< 30 mins";

    return {
      isOptimal: true,
      severity: "success",
      title: "Optimal Delivery Profile",
      message: `Selected speed is calibrated for ${count.toLocaleString()} candidate(s). Estimated delivery duration: ${est}.`,
      suggestedMode: null,
      suggestedLabel: null
    };
  }, [currentTargetCount, dispatchMode]);

  useEffect(() => {
    try {
      if (activeCampaignId !== null && activeCampaignId !== undefined) {
        localStorage.setItem("risk_active_campaign_id", JSON.stringify(activeCampaignId));
      } else {
        localStorage.removeItem("risk_active_campaign_id");
      }
    } catch (_) { }
  }, [activeCampaignId]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_selected_ids", JSON.stringify(selectedIds));
    } catch (_) { }
  }, [selectedIds]);

  useEffect(() => {
    try {
      localStorage.setItem("risk_selected_region", selectedRegion);
      localStorage.setItem("risk_selected_department", selectedDepartment);
      localStorage.setItem("risk_selected_risk_level", selectedRiskLevel);
      localStorage.setItem("risk_repeat_only", JSON.stringify(repeatOnly));
      localStorage.setItem("risk_search_query", searchQuery);
      localStorage.setItem("risk_page", JSON.stringify(page));
    } catch (_) { }
  }, [selectedRegion, selectedDepartment, selectedRiskLevel, repeatOnly, searchQuery, page]);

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
    } catch (_) { }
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
    } catch (_) { }
  };

  // 🟢 Fetch All Campaigns (Campaign Lifecycle)
  const fetchCampaigns = async () => {
    try {
      const res = await API.get("/phishing/campaigns");
      if (res.data && Array.isArray(res.data)) {
        setCampaignsList(res.data);
        if (res.data.length > 0) {
          // Check if active campaign still exists in loaded list
          const existing = res.data.find((c) => String(c.id) === String(activeCampaignId));
          if (existing) {
            setCampaignName(existing.name);
            setCampaignStats(existing.stats || { sent: 0, opened: 0, clicked: 0, submitted: 0 });
          } else {
            // Auto-select first valid campaign if none selected or stored ID is stale
            const first = res.data[0];
            setActiveCampaignId(first.id);
            setCampaignName(first.name);
            if (first.subject) setSubject(first.subject);
            if (first.template) setTemplate(first.template);
            setCampaignStats(first.stats || { sent: 0, opened: 0, clicked: 0, submitted: 0 });
          }
        } else {
          setActiveCampaignId(null);
          setCampaignName("Enterprise Social Engineering Simulation");
          setCampaignStats({ sent: 0, opened: 0, clicked: 0, submitted: 0 });
          setLastGeneratedLink("");
          setWsLogs([]);
          try {
            localStorage.removeItem("risk_active_campaign_id");
            localStorage.removeItem("risk_last_link");
            localStorage.removeItem("risk_ws_logs");
          } catch (_) { }
        }
      }
    } catch (err) {
      console.error("Failed to load campaigns list:", err);
    }
  };

  // Switch Active Campaign
  const handleSelectCampaign = (campId) => {
    const cid = parseInt(campId, 10);
    setActiveCampaignId(cid);
    const camp = campaignsList.find((c) => c.id === cid);
    if (camp) {
      setCampaignName(camp.name);
      if (camp.subject) setSubject(camp.subject);
      if (camp.template) setTemplate(camp.template);
      setCampaignStats(camp.stats || { sent: 0, opened: 0, clicked: 0, submitted: 0 });
      showToast({
        type: "info",
        message: `Switched active campaign to "${camp.name}".`
      });
    }
  };

  // Provision New Campaign
  const handleCreateCampaign = async (name) => {
    if (!name || !name.trim()) return;
    setIsCreatingCampaign(true);
    try {
      const res = await API.post("/phishing/campaign/create", {
        name: name.trim(),
        subject,
        template
      });
      if (res.data?.success && res.data.campaign) {
        const newCamp = res.data.campaign;
        showToast({
          type: "success",
          message: res.data.message
        });
        setCampaignsList((prev) => [newCamp, ...prev]);
        setActiveCampaignId(newCamp.id);
        setCampaignName(newCamp.name);
        setCampaignStats({ sent: 0, opened: 0, clicked: 0, submitted: 0 });
        setIsNewCampaignModalOpen(false);
        setNewCampaignNameInput("");
      }
    } catch (err) {
      console.error("Failed to create campaign:", err);
      showAlert({
        title: "Creation Failed",
        message: err.response?.data?.detail || "Could not provision new simulation campaign.",
        variant: "danger"
      });
    } finally {
      setIsCreatingCampaign(false);
    }
  };

  // Delete Campaign
  const handleDeleteCampaign = (targetId) => {
    const cid = targetId || activeCampaignId || campaignsList[0]?.id;
    if (!cid) return;
    const targetCamp = campaignsList.find((c) => String(c.id) === String(cid));
    const targetName = targetCamp?.name || campaignName || "Selected Campaign";

    showConfirm({
      title: "Delete Simulation Campaign",
      message: `Are you sure you want to permanently delete campaign "${targetName}"? All tracking events, link logs, and compromise metrics will be permanently erased.`,
      variant: "danger",
      confirmText: "Delete Campaign",
      onConfirm: async () => {
        try {
          const res = await API.delete(`/phishing/${cid}`);
          if (res.data) {
            showToast({
              type: "success",
              message: `Campaign "${targetName}" deleted successfully.`
            });
            const updated = campaignsList.filter((c) => String(c.id) !== String(cid));
            setCampaignsList(updated);
            if (updated.length > 0) {
              const nextCamp = updated[0];
              setActiveCampaignId(nextCamp.id);
              setCampaignName(nextCamp.name);
              if (nextCamp.subject) setSubject(nextCamp.subject);
              if (nextCamp.template) setTemplate(nextCamp.template);
              setCampaignStats(nextCamp.stats || { sent: 0, opened: 0, clicked: 0, submitted: 0 });
            } else {
              setActiveCampaignId(null);
              setCampaignName("Enterprise Social Engineering Simulation");
              setCampaignStats({ sent: 0, opened: 0, clicked: 0, submitted: 0 });
            }
            fetchSummarySilently();
            fetchEmployeesSilently();
            fetchCampaigns();
          }
        } catch (err) {
          console.error("Failed to delete campaign:", err);
          if (err.response?.status === 404) {
            fetchCampaigns();
            showToast({ type: "info", message: "Campaign list synced with server." });
            return;
          }
          showAlert({
            title: "Delete Failed",
            message: err.response?.data?.detail || "Could not delete campaign.",
            variant: "danger"
          });
        }
      }
    });
  };

  // Bulk Delete Selected Launched Simulations
  const handleBulkDeleteCampaigns = () => {
    if (selectedCampaignIds.length === 0) return;
    showConfirm({
      title: `DELETE ${selectedCampaignIds.length} SIMULATION(S)?`,
      message: `Are you sure you want to permanently delete ${selectedCampaignIds.length} selected simulation campaign(s) and all their telemetry?`,
      variant: "danger",
      confirmText: `Delete ${selectedCampaignIds.length} Simulation(s)`,
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          await API.post("/phishing/delete/bulk", { campaign_ids: selectedCampaignIds });
          showToast({ type: "success", message: `Deleted ${selectedCampaignIds.length} simulation campaign(s).` });
          setSelectedCampaignIds([]);
          setIsManageSimulationsOpen(false);
          fetchSummarySilently();
          fetchEmployeesSilently();
          fetchCampaigns();
        } catch (err) {
          showAlert({
            title: "Bulk Delete Failed",
            message: err.response?.data?.detail || "Could not delete selected simulations.",
            variant: "danger"
          });
        }
      }
    });
  };

  // Delete All Launched Simulations
  const handleDeleteAllCampaigns = () => {
    if (campaignsList.length === 0) return;
    showConfirm({
      title: "DELETE ALL LAUNCHED SIMULATIONS?",
      message: `This will permanently delete all ${campaignsList.length} simulation campaign(s), events, and captured credentials. This action cannot be undone.`,
      variant: "danger",
      confirmText: "Delete All Simulations",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          await API.delete("/phishing/delete/all");
          showToast({ type: "success", message: "All launched simulations deleted." });
          setCampaignsList([]);
          setSelectedCampaignIds([]);
          setIsManageSimulationsOpen(false);
          setActiveCampaignId(null);
          setCampaignName("Enterprise Social Engineering Simulation");
          setCampaignStats({ sent: 0, opened: 0, clicked: 0, submitted: 0 });
          fetchSummarySilently();
          fetchEmployeesSilently();
        } catch (err) {
          showAlert({
            title: "Delete All Failed",
            message: err.response?.data?.detail || "Could not delete all simulations.",
            variant: "danger"
          });
        }
      }
    });
  };

  // Delete Single Employee
  const handleDeleteSingleEmployee = (emp) => {
    showConfirm({
      title: "DELETE EMPLOYEE RECORD?",
      message: `Permanently remove ${emp.name} (${emp.employee_id}) from the Employee Directory and clear their training/telemetry records?`,
      variant: "danger",
      confirmText: "Delete Employee",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          setIsDeletingEmployees(true);
          await API.delete(`/risk-profile/employees/${emp.id}`);
          setSelectedIds((prev) => prev.filter((id) => id !== emp.id));
          showToast({ type: "success", message: `Deleted ${emp.name} (${emp.employee_id}).` });
          fetchSummarySilently();
          fetchEmployeesSilently();
        } catch (err) {
          showAlert({
            title: "Delete Failed",
            message: err.response?.data?.detail || "Could not delete employee.",
            variant: "danger"
          });
        } finally {
          setIsDeletingEmployees(false);
        }
      }
    });
  };

  // Bulk Delete Selected Employees
  const handleBulkDeleteEmployees = () => {
    if (selectedIds.length === 0) return;
    showConfirm({
      title: `DELETE ${selectedIds.length} SELECTED EMPLOYEE(S)?`,
      message: `Are you sure you want to permanently remove ${selectedIds.length} selected employee(s) from the directory?`,
      variant: "danger",
      confirmText: `Delete ${selectedIds.length} Employee(s)`,
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          setIsDeletingEmployees(true);
          const res = await API.post("/risk-profile/employees/bulk-delete", { employee_ids: selectedIds });
          setSelectedIds([]);
          showToast({ type: "success", message: res.data?.message || `Deleted ${selectedIds.length} employee(s).` });
          fetchSummarySilently();
          fetchEmployeesSilently();
        } catch (err) {
          showAlert({
            title: "Bulk Delete Failed",
            message: err.response?.data?.detail || "Could not delete selected employees.",
            variant: "danger"
          });
        } finally {
          setIsDeletingEmployees(false);
        }
      }
    });
  };

  // Delete All Employees
  const handleDeleteAllEmployees = () => {
    if (totalEmployees === 0) return;
    showConfirm({
      title: "DELETE ALL EMPLOYEES?",
      message: `This will permanently remove all ${totalEmployees.toLocaleString()} employee record(s) and their associated training/telemetry data. This action cannot be undone.`,
      variant: "danger",
      confirmText: "Delete All Employees",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          setIsDeletingEmployees(true);
          const res = await API.post("/risk-profile/employees/bulk-delete", { delete_all: true });
          setSelectedIds([]);
          setPage(1);
          showToast({ type: "success", message: res.data?.message || "All employee records deleted." });
          fetchSummarySilently();
          fetchEmployeesSilently();
        } catch (err) {
          showAlert({
            title: "Delete All Failed",
            message: err.response?.data?.detail || "Could not delete all employees.",
            variant: "danger"
          });
        } finally {
          setIsDeletingEmployees(false);
        }
      }
    });
  };

  // Manual Candidate Add / Remove
  const handleAddManualCandidate = () => {
    const cleanEmail = manualForm.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      showToast({ type: "error", message: "Please enter a valid candidate email address." });
      return;
    }
    if (!manualForm.name.trim()) {
      showToast({ type: "error", message: "Please enter the candidate's full name." });
      return;
    }
    if (!manualForm.branch.trim() || !manualForm.role.trim()) {
      showToast({ type: "error", message: "Please enter both Branch and Role so no placeholder data is used." });
      return;
    }
    if (manualCandidates.some((c) => c.email.toLowerCase() === cleanEmail)) {
      showToast({ type: "info", message: `${cleanEmail} is already in your manual candidate list.` });
      return;
    }
    const newEntry = {
      employee_id: manualForm.employee_id.trim(),
      name: manualForm.name.trim(),
      email: cleanEmail,
      department: manualForm.department.trim(),
      branch: manualForm.branch.trim(),
      region: manualForm.region.trim(),
      role: manualForm.role.trim()
    };
    const nextList = [...manualCandidates, newEntry];
    setManualCandidates(nextList);
    setTargetEmailsText(nextList.map((c) => c.email).join(", "));
    setManualForm({
      employee_id: "",
      name: "",
      email: "",
      department: manualForm.department,
      branch: "",
      region: manualForm.region,
      role: ""
    });
  };

  const handleRemoveManualCandidate = (emailToRemove) => {
    const nextList = manualCandidates.filter((c) => c.email !== emailToRemove);
    setManualCandidates(nextList);
    setTargetEmailsText(nextList.map((c) => c.email).join(", "));
  };

  // Pause / Stop Active Campaign
  const handleStopCampaign = async (targetId) => {
    const cid = targetId || activeCampaignId;
    if (!cid) return;
    try {
      await API.post(`/phishing/${cid}/stop`);
      showToast({ type: "info", message: "Campaign paused. Active simulation links deactivated." });
      setCampaignsList((prev) =>
        prev.map((c) => (String(c.id) === String(cid) ? { ...c, status: "stopped" } : c))
      );
    } catch (err) {
      console.error("Failed to stop campaign:", err);
    }
  };

  // Resume Interrupted or Paused Campaign (Priority 3)
  const handleResumeCampaign = async (targetId) => {
    const cid = targetId || activeCampaignId;
    if (!cid) return;
    try {
      const res = await API.post(`/phishing/${cid}/resume`);
      if (res.data?.success) {
        showToast({
          type: "success",
          message: res.data.message
        });
        setCampaignsList((prev) =>
          prev.map((c) => (String(c.id) === String(cid) ? { ...c, status: "active" } : c))
        );
        fetchCampaigns();
      } else {
        showToast({
          type: "info",
          message: res.data?.message || "No pending targets remaining in queue."
        });
      }
    } catch (err) {
      console.error("Failed to resume campaign:", err);
      showAlert({
        title: "Resume Failed",
        message: err.response?.data?.detail || "Could not resume simulation campaign.",
        variant: "danger"
      });
    }
  };

  // Initial Load
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchSummary(), fetchEmployees(), fetchCampaigns()]);
      setLoading(false);
    };
    init();
  }, []);

  // Re-fetch employees when filters or page change
  useEffect(() => {
    fetchEmployees();
  }, [page, selectedRegion, selectedDepartment, selectedRiskLevel, repeatOnly, searchQuery]);

  // Real-time DB Synchronization (5s background poll + window focus sync)
  useEffect(() => {
    const syncNow = () => {
      fetchSummarySilently();
      fetchEmployeesSilently();
      fetchCampaigns();
    };
    const intervalId = setInterval(syncNow, 5000);
    window.addEventListener("focus", syncNow);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", syncNow);
    };
  }, [page, selectedRegion, selectedDepartment, selectedRiskLevel, repeatOnly, searchQuery]);

  // Live WebSocket Breach Stream & Auto-Sync (Self-Healing Auto-Reconnect)
  useEffect(() => {
    let ws = null;
    let isCurrent = true;
    let reconnectTimer = null;

    const connect = () => {
      if (!isCurrent) return;
      try {
        ws = new WebSocket(getWsBaseUrl());

        ws.onopen = () => {
          if (isCurrent) setWsConnected(true);
        };

        ws.onerror = () => {
          if (isCurrent) setWsConnected(false);
        };

        ws.onclose = () => {
          if (isCurrent) {
            setWsConnected(false);
            reconnectTimer = setTimeout(connect, 2500);
          }
        };

        ws.onmessage = (event) => {
          if (!isCurrent) return;
          try {
            const message = JSON.parse(event.data);
            const time = new Date().toLocaleTimeString();

            if (message.type === "sent") {
              const prog = message.dispatch_progress;
              const entry = prog
                ? `[${time}] 📤 SENT → ${message.email || message.tracking_id} (${prog.sent.toLocaleString()}/${prog.total.toLocaleString()} - ${prog.percent}%)`
                : `[${time}] 📤 SENT → ${message.email || message.tracking_id}`;
              setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
              setCampaignStats((prev) => ({ ...prev, sent: prev.sent + 1 }));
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
            } else if (message.type === "dispatch_resumed") {
              const entry = `[${time}] 🔄 AUTO-RESUMED → Crash recovery active for Campaign #${message.campaign_id} (${message.pending_count} targets remaining).`;
              setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
              showToast({
                type: "warning",
                message: `[AUTO-RESUMED] Campaign #${message.campaign_id} recovered from server restart (${message.pending_count} targets remaining).`
              });
              fetchSummarySilently();
              fetchCampaigns();
            } else if (message.type === "dispatch_complete") {
              const entry = `[${time}] 🏁 PACED DISPATCH COMPLETE → ${message.total_sent?.toLocaleString()} targets delivered via ${message.dispatch_mode?.toUpperCase()} mode.`;
              setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
              showToast({
                type: "success",
                message: `Simulation dispatch complete (${message.total_sent?.toLocaleString()} targets).`
              });
              fetchSummarySilently();
              fetchCampaigns();
            } else if (message.type === "dispatch_paused") {
              const entry = `[${time}] ⏸️ DISPATCH PAUSED → Halted at ${message.sent?.toLocaleString()}/${message.total?.toLocaleString()} targets.`;
              setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
              showToast({
                type: "warning",
                message: `Simulation paused at ${message.sent} targets.`
              });
            } else if (message.type === "opened") {
              const entry = `[${time}] 👁️ OPENED → ${message.email || message.tracking_id}`;
              setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
              setCampaignStats((prev) => ({ ...prev, opened: prev.opened + 1 }));
            } else if (message.type === "clicked") {
              const entry = `[${time}] ⚠️ CLICK DETECTED → ${message.email || message.tracking_id}`;
              setWsLogs((prev) => [entry, ...prev.slice(0, 49)]);
              setCampaignStats((prev) => ({ ...prev, clicked: prev.clicked + 1 }));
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
              setCampaignStats((prev) => ({ ...prev, submitted: prev.submitted + 1 }));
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
              fetchCampaigns();
            } else if (message.type === "employees_updated") {
              fetchSummarySilently();
              fetchEmployeesSilently();
            } else if (message.type === "import_progress") {
              setIsUploadingFile(true);
              setUploadProgress(message.percent || 0);
              setUploadStatusText(`Ingesting ${message.processed?.toLocaleString()} / ${message.total?.toLocaleString()} candidates... (${message.percent}%)`);
            } else if (message.type === "import_complete") {
              setUploadProgress(100);
              setUploadStatusText(`Sync Complete (${message.total?.toLocaleString()} candidates)`);
              fetchSummarySilently();
              fetchEmployeesSilently();
              setTimeout(() => {
                setIsUploadingFile(false);
              }, 2500);
            }
          } catch (e) {
            console.error("WS Packet parse error:", e);
          }
        };
      } catch (e) {
        console.warn("WebSocket init error:", e);
      }
    };

    connect();

    return () => {
      isCurrent = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onopen = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.onmessage = null;
        if (ws.readyState === WebSocket.OPEN) {
          try { ws.close(); } catch (_) { }
        }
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
      message: "Risk profiling telemetry synchronized with active directory."
    });
  };

  // Template switch handler
  const handleTemplateChange = (tpl) => {
    setTemplate(tpl);
    if (tpl === "security") {
      setSubject("[Action Required] RBI Mandatory KYC & Active Device Re-Verification");
    } else if (tpl === "reset") {
      setSubject("[Security Notice] Mandatory 90-Day Password Reset Required");
    } else if (tpl === "suspension") {
      setSubject("[IT-Gov.in] Final Notice: Discrepancy in Corporate TDS Credit for FY 2025-26");
    }
  };

  // Switch to simulation tab and focus launchpad cockpit
  const scrollToCockpit = () => {
    setActiveTab("simulation");
    setTimeout(() => {
      const cockpit = document.getElementById("attack-launchpad-cockpit");
      if (cockpit) {
        cockpit.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 50);
  };

  // Sync checked rows from directory table to launchpad target
  const handleSyncCheckedRows = () => {
    const checked = employees.filter((e) => selectedIds.includes(e.id)).map((e) => e.email);
    if (checked.length > 0) {
      setTargetEmailsText(checked.join(", "));
      setTargetMode("selected");
      showToast({
        type: "success",
        message: `Synced ${checked.length} candidates from table into attack roster!`
      });
    } else {
      showToast({
        type: "warning",
        message: "No candidates currently selected in table below. Check boxes to select."
      });
    }
  };

  // Quick target vulnerable target cohorts
  const handleSelectCohort = (type) => {
    if (type === "repeat_clickers") {
      const targets = employees.filter((e) => e.is_repeat_clicker).map((e) => e.email);
      if (targets.length > 0) {
        setTargetEmailsText(targets.join(", "));
        showToast({
          type: "info",
          message: `Loaded ${targets.length} quarantined repeat clickers into target roster.`
        });
      } else {
        showToast({
          type: "warning",
          message: "No quarantined repeat clickers currently flagged."
        });
      }
    } else if (type === "high_risk") {
      const targets = employees.filter((e) => e.risk_score >= 60).map((e) => e.email);
      if (targets.length > 0) {
        setTargetEmailsText(targets.join(", "));
        showToast({
          type: "info",
          message: `Loaded ${targets.length} high-risk tier employees into target roster.`
        });
      } else {
        showToast({
          type: "warning",
          message: "No high-risk employees currently flagged."
        });
      }
    } else if (type === "treasury") {
      const targets = employees.filter((e) => (e.department || "").toLowerCase().includes("treasury")).map((e) => e.email);
      if (targets.length > 0) {
        setTargetEmailsText(targets.join(", "));
        handleTemplateChange("reset");
        showToast({
          type: "info",
          message: `Loaded ${targets.length} Treasury & Forex operations staff.`
        });
      } else {
        showToast({
          type: "warning",
          message: "No Treasury & Forex staff currently found in employee directory."
        });
      }
    }
  };

  // Quick action from any table row to simulate that employee
  const handleSimulateRow = (emp) => {
    setTargetEmailsText(emp.email);
    setTargetMode("manual");
    if (emp.department.toLowerCase().includes("treasury")) {
      handleTemplateChange("reset");
    } else {
      handleTemplateChange("security");
    }
    showToast({
      type: "info",
      message: `Target set to: ${emp.name} (${emp.email})`
    });
    scrollToCockpit();
  };

  // Drag & drop handlers for candidate Excel dropzone
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDraggingExcel(true);
  };

  const handleDragLeave = () => {
    setIsDraggingExcel(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingExcel(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processExcelFile(file);
    }
  };

  // Core high-scale candidate file processor (Supports up to 100,000+ candidates via streaming)
  const processExcelFile = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    setIsUploadingFile(true);
    setUploadProgress(10);
    setUploadStatusText(`Streaming ${file.name} to ingestion engine...`);

    try {
      const res = await API.post("/risk-profile/upload-file", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 90) / progressEvent.total);
            setUploadProgress(Math.max(10, pct));
          }
        }
      });

      if (res.data?.success) {
        setUploadProgress(100);
        setUploadStatusText("Sync Complete!");
        showToast({
          type: "success",
          message: res.data.message
        });

        fetchSummarySilently();
        fetchEmployeesSilently();

        const totalTargets = res.data.total_targets_count || res.data.total || 0;
        setTotalCohortCount(totalTargets);
        setImportedCohort(res.data.sample_candidates || []);

        if (res.data.all_target_emails && res.data.all_target_emails.length > 0) {
          setTargetEmailsText(res.data.all_target_emails.join(", "));
        }
        setTargetMode("upload");

        const time = new Date().toLocaleTimeString();
        setWsLogs((prev) => [
          `[${time}] 📁 DIRECTORY INGESTED → ${res.data.total?.toLocaleString()} candidates processed from ${file.name} (${res.data.imported?.toLocaleString()} added, ${res.data.updated?.toLocaleString()} updated).`,
          ...prev.slice(0, 49)
        ]);
      }
    } catch (apiErr) {
      console.error("Backend error during employee file upload:", apiErr);
      const detail = apiErr.response?.data?.detail;
      const msg = typeof detail === "string" ? detail : (apiErr.response?.data?.message || apiErr.message || "Failed to process candidate file.");
      showAlert({
        title: "Ingestion Failed",
        message: msg,
        variant: "danger"
      });
    } finally {
      setTimeout(() => {
        setIsUploadingFile(false);
        setUploadProgress(0);
        setUploadStatusText("");
      }, 2000);
      if (importFileRef.current) importFileRef.current.value = "";
    }
  };

  // Deploy Social Engineering Attack Simulation
  const handleDeploySimulation = async () => {
    if (isSending) return;

    let manualCandidatesToSend = [...manualCandidates];
    if (targetMode === "manual" && manualForm.email.trim()) {
      const cleanFormEmail = manualForm.email.trim().toLowerCase();
      if (!manualForm.name.trim() || !manualForm.branch.trim() || !manualForm.role.trim()) {
        showToast({
          type: "error",
          message: "Please fill Name, Email, Branch, and Role for the manual candidate."
        });
        return;
      }
      if (!manualCandidatesToSend.some((c) => c.email.toLowerCase() === cleanFormEmail)) {
        manualCandidatesToSend.push({
          employee_id: manualForm.employee_id.trim(),
          name: manualForm.name.trim(),
          email: cleanFormEmail,
          department: manualForm.department.trim(),
          branch: manualForm.branch.trim(),
          region: manualForm.region.trim(),
          role: manualForm.role.trim()
        });
      }
    }

    const rawAddrs = targetMode === "manual"
      ? manualCandidatesToSend.map((c) => c.email).filter((s) => s && s.includes("@"))
      : targetEmailsText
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
      const payload = {
        emails: rawAddrs,
        subject: subject.trim() || "Urgent: Security Notice",
        campaign_name: campaignName.trim() || "Enterprise Social Engineering Simulation",
        template: template,
        dispatch_mode: dispatchMode
      };
      if (targetMode === "manual" && manualCandidatesToSend.length > 0) {
        payload.candidates = manualCandidatesToSend;
      }
      if (activeCampaignId) {
        payload.campaign_id = activeCampaignId;
      }

      const res = await API.post("/phishing/send", payload);

      if (res.data?.test_link) {
        setLastGeneratedLink(res.data.test_link);
      }

      if (res.data?.status === "queued") {
        showToast({
          type: "info",
          message: `Attack queued for ${rawAddrs.length.toLocaleString()} targets (${dispatchMode.toUpperCase()} mode). Telemetry streaming live.`
        });
      } else {
        showToast({
          type: "success",
          message: `Simulation attack deployed to ${rawAddrs.length} target(s)!`
        });
      }

      if (res.data?.campaign_id) {
        setActiveCampaignId(res.data.campaign_id);
      }

      setCampaignStats((prev) => ({ ...prev, sent: prev.sent + (res.data?.count || rawAddrs.length) }));

      const time = new Date().toLocaleTimeString();
      setWsLogs((prev) => [
        `[${time}] 🚀 SIMULATION DISPATCHED → ${campaignName} (${rawAddrs.length} recipients)`,
        ...prev.slice(0, 49)
      ]);

      // Silently sync summaries and campaigns
      fetchSummarySilently();
      fetchEmployeesSilently();
      fetchCampaigns();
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
      title: "ENROLL IN LMS & SEND TRAINING LINK",
      message: `Enroll ${emp.name} (${emp.employee_id}) into mandatory training: 'Credential Harvesting & Malicious Link Detection'?\n\nA direct, personalized training link will be dispatched immediately to their email address: ${emp.email}.`,
      variant: "warning",
      confirmText: "Enroll & Email Training Link",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          const res = await API.post("/risk-profile/assign-remediation", {
            employee_ids: [emp.id],
            training_module: "Credential Harvesting & Malicious Link Detection"
          });
          if (res.data && res.data.success) {
            showToast({
              type: "success",
              message: `Enrollment active! Direct training link emailed to ${emp.email}.`
            });
            // Update local state immediately
            setEmployees((prev) =>
              prev.map((e) =>
                e.id === emp.id
                  ? { ...e, remediation_status: "TRAINING_IN_PROGRESS", trainings_assigned: (e.trainings_assigned || 0) + 1 }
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
      title: "BULK LMS ENROLLMENT & DISPATCH",
      message: `Dispatch mandatory security remediation training to ${selectedIds.length} flagged employees?\n\nDirect training access links will be emailed directly to each employee's inbox.`,
      variant: "danger",
      confirmText: `Enroll & Email ${selectedIds.length} Staff`,
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          setIsAssigning(true);
          const res = await API.post("/risk-profile/assign-remediation", {
            employee_ids: selectedIds,
            training_module: "Credential Harvesting & Malicious Link Detection"
          });
          if (res.data && res.data.success) {
            showToast({
              type: "success",
              message: res.data.message || `Successfully enrolled ${selectedIds.length} employees and emailed training links.`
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

  // Export Executive Board-Ready CISO Audit PDF Report
  const handleExportPDF = async () => {
    setDownloadingPdf(true);
    try {
      showToast({
        type: "info",
        message: "Compiling 35,000-seat CISO Audit PDF report...",
      });
      const response = await API.get("/risk-profile/export-pdf", {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const timestamp = new Date().toISOString().slice(0, 10);
      link.setAttribute("download", `Enterprise_CISO_Audit_Report_${timestamp}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showToast({
        type: "success",
        message: "CISO Audit PDF downloaded successfully.",
      });
    } catch (err) {
      console.error("Failed to generate CISO Audit PDF:", err);
      showToast({
        type: "error",
        message: "Failed to generate CISO Audit PDF report.",
      });
    } finally {
      setDownloadingPdf(false);
    }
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
    link.setAttribute("download", `Enterprise_Human_Risk_Register_${new Date().toISOString().slice(0, 10)}.csv`);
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
        "Employee ID": "EMP-10001",
        "Full Name": "Jane Doe",
        "Email Address": "jane.doe@enterprise.com",
        "Department": "Retail Branch Operations",
        "Branch Office": "Mumbai Fort",
        "Region": "West",
        "Role / Designation": "Senior Cashier / Teller"
      },
      {
        "Employee ID": "EMP-10002",
        "Full Name": "John Smith",
        "Email Address": "john.smith@enterprise.com",
        "Department": "Treasury & Forex",
        "Branch Office": "Mumbai BKC Flagship",
        "Region": "West",
        "Role / Designation": "Treasury FX Desk Trader"
      },
      {
        "Employee ID": "EMP-10003",
        "Full Name": "Alice Johnson",
        "Email Address": "alice.johnson@enterprise.com",
        "Department": "Retail Branch Operations",
        "Branch Office": "Delhi Connaught Place",
        "Region": "North",
        "Role / Designation": "Branch Relationship Officer"
      },
      {
        "Employee ID": "EMP-10004",
        "Full Name": "Robert Lee",
        "Email Address": "robert.lee@enterprise.com",
        "Department": "Corporate & Wholesale Banking",
        "Branch Office": "Hyderabad HITEC City",
        "Region": "South",
        "Role / Designation": "Trade Finance Executive"
      },
      {
        "Employee ID": "EMP-10005",
        "Full Name": "Emily Davis",
        "Email Address": "emily.davis@enterprise.com",
        "Department": "Wealth & Private Banking",
        "Branch Office": "Kolkata Salt Lake",
        "Region": "East",
        "Role / Designation": "Wealth Relationship Manager"
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Candidates_Template");
    XLSX.writeFile(wb, "Enterprise_Candidates_Import_Template.xlsx");
    showToast("Sample Candidates Template Downloaded", "success");
  };

  // Import Candidates Excel / CSV file
  const handleImportExcel = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processExcelFile(file);
    }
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
          LOADING ENTERPRISE HUMAN RISK INTELLIGENCE TELEMETRY...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      {/* 🟢 TOP IDENTITY & ACTION BANNER */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-600"></div>
        <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-cyan-500/10 via-transparent to-transparent pointer-events-none"></div>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 relative z-10 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                LIVE MONITORING
              </span>
              {summary?.query_latency_ms !== undefined && (
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5" title="SQL aggregate query execution speed across all regional cohorts">
                  <Zap size={11} className="text-cyan-600 dark:text-cyan-400" />
                  LATENCY: {summary.query_latency_ms}MS
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              Risk Profiling &amp; Heatmap
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">
              {summary?.monitored_headcount ? `${summary.monitored_headcount.toLocaleString()} Monitored Seats across 4 Regions` : "0 Monitored Seats • Import candidates or simulate to start tracking"}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Hidden Input for Excel File Import */}
            <input
              type="file"
              ref={importFileRef}
              accept=".xlsx, .xls, .csv"
              onChange={handleImportExcel}
              className="hidden"
            />

            {isAdmin && (
              <>
                <button
                  onClick={scrollToCockpit}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 border border-blue-500 text-white text-xs font-mono font-bold tracking-wider shadow-md shadow-blue-600/25 transition-all cursor-pointer active:scale-95"
                  title="Configure and deploy live social engineering simulation attack"
                >
                  <Crosshair size={14} className="text-cyan-200" />
                  <span>Launch Simulation</span>
                </button>

                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#0b0f19] p-1 rounded-xl border border-slate-200 dark:border-slate-800 flex-wrap">
                  <button
                    onClick={() => importFileRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
                    title="Upload candidate Excel/CSV with columns: Employee ID, Name, Email, Department, Branch, Region, Role"
                  >
                    <Upload size={13} />
                    <span>Import Excel</span>
                  </button>

                  <button
                    onClick={handleDownloadTemplate}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
                    title="Download pre-formatted sample Excel template for client"
                  >
                    <FileSpreadsheet size={13} className="text-cyan-600 dark:text-cyan-400" />
                    <span>Template</span>
                  </button>

                  <button
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
                  >
                    <RefreshCw size={13} className={refreshing ? "animate-spin text-cyan-600 dark:text-cyan-400" : ""} />
                    <span>{refreshing ? "Updating..." : "Refresh"}</span>
                  </button>
                </div>
              </>
            )}
            {!isAdmin && (
              <span className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-mono font-bold uppercase">
                Read-Only ({userRole || "viewer"})
              </span>
            )}

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleExportPDF}
                disabled={downloadingPdf}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 border border-blue-500/40 text-white text-xs font-mono font-semibold transition-all cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
                title="Generate and download executive board-ready CISO Audit Report (PDF)"
              >
                <FileText size={13} className={downloadingPdf ? "animate-pulse text-cyan-300" : "text-cyan-300"} />
                <span>{downloadingPdf ? "Generating..." : "Export PDF"}</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
              >
                <Download size={13} className="text-emerald-600 dark:text-emerald-400" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 🟢 3-TAB EXECUTIVE NAVIGATION */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer ${activeTab === "overview"
            ? "bg-blue-600 text-white border border-blue-600 shadow-sm"
            : "bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
        >
          <TrendingUp size={15} className={activeTab === "overview" ? "text-white" : "text-slate-500 dark:text-slate-400"} />
          <span>Overview</span>
        </button>

        <button
          onClick={() => setActiveTab("simulation")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer relative ${activeTab === "simulation"
            ? "bg-blue-600 text-white border border-blue-600 shadow-sm"
            : "bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
        >
          <Crosshair size={15} className={activeTab === "simulation" ? "text-white" : "text-slate-500 dark:text-slate-400"} />
          <span>Simulation</span>
          {isSending && (
            <span className="w-2 h-2 rounded-full bg-cyan-300 animate-ping ml-1" />
          )}
        </button>

        <button
          onClick={() => setActiveTab("directory")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all cursor-pointer ${activeTab === "directory" || activeTab === "employees"
            ? "bg-blue-600 text-white border border-blue-600 shadow-sm"
            : "bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
        >
          <Users size={15} className={activeTab === "directory" || activeTab === "employees" ? "text-white" : "text-slate-500 dark:text-slate-400"} />
          <span>Employees</span>
          {(summary?.repeat_clickers_quarantine > 0) && (
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none ${activeTab === "directory" || activeTab === "employees"
              ? "bg-white/20 text-white"
              : "bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300"
              }`}>
              {summary.repeat_clickers_quarantine}
            </span>
          )}
        </button>
      </div>

      {/* 🟢 TAB 1: OVERVIEW & REGIONAL HEATMAPS */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* 🟢 TOP EXECUTIVE METRICS (4 CARDS) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Bank-wide Risk Score */}
            <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm dark:shadow-lg hover:shadow-md transition-all relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-mono uppercase tracking-wider mb-3">
                <span className="font-semibold">Enterprise Risk Score</span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 flex items-center justify-center">
                  <ShieldAlert size={16} className="text-amber-500 dark:text-amber-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
                  {summary?.bank_wide_risk_score ?? 0}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">/ 100</span>
                <span
                  className={`ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-md border ${getRiskBadge(
                    summary?.bank_risk_rating || "MEDIUM"
                  )}`}
                >
                  {summary?.bank_risk_rating || "MODERATE"}
                </span>
              </div>
              <div className="mt-3.5 w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 rounded-full transition-all"
                  style={{ width: `${summary?.bank_wide_risk_score || 0}%` }}
                ></div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[10px] text-slate-500 font-mono flex justify-between">
                <span>Target Benchmark: &lt; 20.0</span>
                <span>Compliance Benchmark</span>
              </div>
            </div>

            {/* Monitored Seats */}
            <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm dark:shadow-lg hover:shadow-md transition-all relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-mono uppercase tracking-wider mb-3">
                <span className="font-semibold">Monitored Seats</span>
                <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200/70 dark:border-cyan-500/20 flex items-center justify-center">
                  <Users size={16} className="text-cyan-600 dark:text-cyan-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
                  {summary?.monitored_headcount?.toLocaleString() || "0"}
                </span>
                <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300">
                  100% COVERAGE
                </span>
              </div>
              <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                <div className="flex items-center justify-between">
                  <span>Scope:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">{summary?.monitored_headcount ? `${summary.monitored_headcount.toLocaleString()} Seats` : "0 Seats"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Status:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{summary?.monitored_headcount ? "100% Monitored" : "Awaiting Import"}</span>
                </div>
              </div>
            </div>

            {/* Repeat Clickers */}
            <div
              onClick={() => setActiveTab("directory")}
              className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-500/40 cursor-pointer rounded-2xl p-5 shadow-sm dark:shadow-lg hover:shadow-md relative overflow-hidden transition-all group"
              title="Click to view Human Register & Quarantine"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-mono uppercase tracking-wider mb-3">
                <span className="font-semibold">Quarantine Repeat Clickers</span>
                <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20 flex items-center justify-center">
                  <Flame size={16} className="text-rose-500 dark:text-rose-400 animate-pulse" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-rose-600 dark:text-rose-400 font-sans tracking-tight">
                  {summary?.repeat_clickers_quarantine ?? 0}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">active</span>
                <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
                  ACTION REQ.
                </span>
              </div>
              <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                <div className="flex items-center justify-between">
                  <span>Projected Total:</span>
                  <span className="text-rose-600 dark:text-rose-300 font-semibold">
                    {summary?.projected_bank_repeat_clickers ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Remediation Rate:</span>
                  <span className="text-cyan-600 dark:text-cyan-400 font-semibold">{summary?.repeat_clickers_quarantine ? "Action Needed" : "Clean"}</span>
                </div>
              </div>
            </div>

            {/* High Risk Branches */}
            <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm dark:shadow-lg hover:shadow-md transition-all relative overflow-hidden">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-mono uppercase tracking-wider mb-3">
                <span className="font-semibold">High-Risk Branches</span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 flex items-center justify-center">
                  <Building2 size={16} className="text-amber-500 dark:text-amber-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-amber-600 dark:text-amber-400 font-sans tracking-tight">
                  {summary?.high_risk_branches_count ?? 0}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">branches</span>
                <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300">
                  ELEVATED RISK
                </span>
              </div>
              <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                <div className="flex items-center justify-between">
                  <span>Top Vulnerable:</span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold truncate max-w-[150px]">
                    {summary?.top_vulnerable_branches?.[0]?.branch || "None"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Location Simulation Rate:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">
                    {summary?.simulations?.click_rate ?? 0}% Clicks
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 🟢 REGIONAL HEATMAP CARDS (4 REGIONS) */}
          <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100 dark:border-slate-800/80 flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200/70 dark:border-cyan-500/20 flex items-center justify-center">
                    <MapPin size={17} className="text-cyan-600 dark:text-cyan-400" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Regional Risk Heatmap
                  </h2>
                  {summary?.query_latency_ms !== undefined && (
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800/60 text-cyan-800 dark:text-cyan-300 font-mono text-[10px] font-semibold flex items-center gap-1.5" title="Database aggregate grouping query response time">
                      <Zap size={10} className="text-cyan-600 dark:text-cyan-400" />
                      Query: {summary.query_latency_ms}ms {summary.cache_hit ? "(Cache)" : "(SQL Indexed)"}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-1">
                  Select a region to filter location details.
                </p>
              </div>
              {selectedRegion !== "ALL" && (
                <button
                  onClick={() => setSelectedRegion("ALL")}
                  className="px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 text-xs font-mono font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-300 dark:hover:text-cyan-200 flex items-center gap-1 cursor-pointer transition-colors"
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
                    className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${isSelected
                      ? "bg-cyan-50/80 dark:bg-cyan-950/30 border-cyan-500 ring-2 ring-cyan-500/20 shadow-md"
                      : "bg-slate-50/80 dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900/50 hover:shadow-sm"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${reg.risk_level === "CRITICAL"
                            ? "bg-rose-500"
                            : reg.risk_level === "HIGH"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                            }`}
                        ></span>
                        {reg.region} Region
                      </span>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${getRiskBadge(
                          reg.risk_level
                        )}`}
                      >
                        {reg.risk_score} RISK
                      </span>
                    </div>

                    <div className="text-2xl font-black text-slate-900 dark:text-slate-100 font-sans">
                      {reg.headcount?.toLocaleString()}{" "}
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 font-normal">seats</span>
                    </div>

                    <div className="mt-3.5 space-y-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800/80 pt-3">
                      <div className="flex justify-between">
                        <span>Click Rate:</span>
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">{reg.click_rate}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Report Rate:</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{reg.report_rate}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Repeat Clickers:</span>
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">
                          {reg.repeat_clickers_sample || 0}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1.5 border-t border-slate-200/60 dark:border-slate-800/40">
                        <span className="text-slate-400 dark:text-slate-500">Most Vulnerable:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-semibold truncate max-w-[120px]" title={reg.top_vulnerable_branch}>
                          {reg.top_vulnerable_branch}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-200/50 dark:border-slate-800/50 flex items-center justify-between text-[10px] font-mono font-semibold text-cyan-600 dark:text-cyan-400 group-hover:text-cyan-700 dark:group-hover:text-cyan-300">
                      <span>{isSelected ? "Active Filter" : "Click to Filter"}</span>
                      <ChevronRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 🟢 TOP VULNERABLE BRANCHES & DEPARTMENT BREAKDOWN (2 COLUMNS) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Vulnerable Branches Ranking */}
            <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-xl flex flex-col">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 flex items-center justify-center shrink-0">
                    <Building2 size={16} className="text-amber-500 dark:text-amber-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      High-Risk Locations
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      Offices with elevated click rates.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto">
                {(!summary?.top_vulnerable_branches || summary.top_vulnerable_branches.length === 0) ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500 font-mono text-xs bg-slate-50 dark:bg-[#0b0f19] rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    No high-risk locations identified yet. Real-time data will populate as simulations run.
                  </div>
                ) : (
                  summary.top_vulnerable_branches.map((b, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900/40 transition-all flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${idx === 0
                          ? "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                          : idx === 1
                            ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                            : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          }`}>
                          #{idx + 1}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-200 flex items-center gap-2 flex-wrap">
                            <span>{b.branch}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded">
                              {b.region}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-2.5 mt-0.5">
                            <span>{b.repeat_clickers} Repeat Clickers</span>
                            <span>•</span>
                            <span>{b.click_rate}% Click Rate</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-md border ${getRiskBadge(
                            b.risk_level
                          )}`}
                        >
                          {b.risk_score} / 100
                        </span>
                        <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-1">
                          {b.risk_level} RISK
                        </div>
                      </div>
                    </div>
                  )))}
              </div>
            </div>

            {/* Departmental Risk Breakdown */}
            <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-xl flex flex-col">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200/70 dark:border-purple-500/20 flex items-center justify-center shrink-0">
                    <Users size={16} className="text-purple-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Risk by Department
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      Departments ranked by failure rate.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto">
                {(!summary?.department_breakdown || summary.department_breakdown.length === 0) ? (
                  <div className="p-8 text-center text-slate-400 dark:text-slate-500 font-mono text-xs bg-slate-50 dark:bg-[#0b0f19] rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    No departmental risk logged yet.
                  </div>
                ) : (
                  summary.department_breakdown.map((dept, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900/40 transition-all"
                    >
                      <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-200 font-sans">
                          {dept.department}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span className="text-slate-500 dark:text-slate-400">{dept.click_rate}% Click</span>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <span className="text-emerald-600 dark:text-emerald-400">{dept.report_rate}% Report</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getRiskBadge(
                              dept.risk_level
                            )}`}
                          >
                            {dept.risk_score}
                          </span>
                        </div>
                      </div>

                      {/* Progress Meter */}
                      <div className="w-full bg-slate-200/80 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${dept.risk_score >= 50
                            ? "bg-rose-500"
                            : dept.risk_score >= 35
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                            }`}
                          style={{ width: `${Math.min(dept.risk_score * 1.5, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  )))}
              </div>
            </div>
          </div>

        </div>
      )}

      {/* 🟢 TAB 2: AUTONOMOUS PHISHING SIMULATION & CAMPAIGN COCKPIT */}
      {activeTab === "simulation" && (
        <div id="attack-launchpad-cockpit" className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-2xl relative overflow-hidden space-y-5">
          {/* Subtle accent glow */}
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500"></div>
          <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-blue-600/10 via-indigo-600/5 to-transparent pointer-events-none"></div>

          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800 relative z-10 pt-1">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/20 border border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300 font-mono text-[10px] font-bold tracking-wider flex items-center gap-1.5">
                  <Crosshair size={12} className="text-blue-600 dark:text-blue-400" />
                  ATTACK LAUNCHPAD
                </span>
                {(() => {
                  const hasActiveSim = campaignsList.some((c) => c.status === "active");
                  if (!wsConnected) {
                    return (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 bg-amber-50 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/40 text-amber-700 dark:text-amber-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                        CONNECTING
                      </span>
                    );
                  }
                  if (hasActiveSim) {
                    return (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                        LIVE SIMULATION
                      </span>
                    );
                  }
                  return (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-500"></span>
                      IDLE — READY
                    </span>
                  );
                })()}
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
                Attack Simulation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Send simulation drills to employees and track results in real time.
              </p>
            </div>

            {/* Session Breach Stats Ring/Gauges */}
            <div className="flex items-center gap-2 sm:gap-4 bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 px-4 py-2.5 rounded-xl font-mono shadow-xs">
              <div className="text-center px-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">Dispatched</div>
                <div className="text-base font-black text-blue-600 dark:text-blue-400">{campaignStats.sent}</div>
              </div>
              <div className="w-px h-7 bg-slate-200 dark:bg-slate-800"></div>
              <div className="text-center px-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">Clicked</div>
                <div className="text-base font-black text-amber-600 dark:text-amber-400">{campaignStats.clicked}</div>
              </div>
              <div className="w-px h-7 bg-slate-200 dark:bg-slate-800"></div>
              <div className="text-center px-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">Harvested</div>
                <div className="text-base font-black text-rose-600 dark:text-rose-400">{campaignStats.submitted}</div>
              </div>
            </div>
          </div>

          {/* 🟢 CAMPAIGN LIFECYCLE & SELECTOR BAR */}
          <div className="p-3.5 bg-slate-50/80 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3 relative z-10">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200/70 dark:border-cyan-500/20 flex items-center justify-center">
                  <Layers size={14} className="text-cyan-600 dark:text-cyan-400" />
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 uppercase">Active Campaign:</span>
              </div>

              {/* Campaign Selector Dropdown */}
              <div className="relative min-w-[260px]">
                <select
                  value={activeCampaignId || ""}
                  onChange={(e) => handleSelectCampaign(e.target.value)}
                  className="w-full bg-white dark:bg-[#121826] border border-slate-300 dark:border-slate-700 hover:border-cyan-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-200 focus:outline-none focus:border-cyan-400 cursor-pointer transition-colors"
                >
                  {campaignsList.length === 0 && (
                    <option value="">(No Saved Campaigns)</option>
                  )}
                  {campaignsList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.status?.toUpperCase() || "ACTIVE"}) — Sent: {c.stats?.sent || 0}
                    </option>
                  ))}
                </select>
              </div>

              {/* Campaign Status Badge with Auto-Resume Pending count */}
              {activeCampaignId && (() => {
                const cur = campaignsList.find((c) => String(c.id) === String(activeCampaignId));
                const isStopped = cur?.status === "stopped";
                const isCompleted = cur?.status === "completed";
                const pendingCount = cur?.pending_targets || 0;
                const hasPending = pendingCount > 0;
                return (
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 ${isStopped
                    ? "bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    : isCompleted
                      ? "bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                      : hasPending
                        ? "bg-cyan-50 dark:bg-cyan-500/20 border border-cyan-200 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300"
                        : "bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                    }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isStopped
                      ? "bg-slate-500"
                      : "bg-cyan-500 animate-pulse"
                      }`}></span>
                    {isStopped
                      ? "PAUSED"
                      : hasPending
                        ? `DELIVERING (${pendingCount.toLocaleString()} QUEUED)`
                        : cur?.status?.toUpperCase() || "ACTIVE"}
                  </span>
                );
              })()}
            </div>

            {/* Action Buttons: New Campaign, Resume, Stop, Delete */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setIsNewCampaignModalOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-600/20 hover:bg-blue-100 dark:hover:bg-blue-600/30 border border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300 text-xs font-mono font-semibold transition-all cursor-pointer"
                title="Provision a new simulation campaign"
              >
                <Plus size={13} />
                <span>{isNewCampaignModalOpen ? "Close Form" : "New Campaign"}</span>
              </button>

              {/* Resume button if campaign is paused or has pending targets */}
              {activeCampaignId && (campaignsList.find((c) => String(c.id) === String(activeCampaignId))?.status === "stopped" || (campaignsList.find((c) => String(c.id) === String(activeCampaignId))?.pending_targets > 0 && campaignsList.find((c) => String(c.id) === String(activeCampaignId))?.status !== "active")) && (
                <button
                  onClick={() => handleResumeCampaign(activeCampaignId)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-semibold transition-all cursor-pointer"
                  title="Resume simulation campaign dispatch"
                >
                  <Play size={12} />
                  <span>Resume</span>
                </button>
              )}

              {activeCampaignId && campaignsList.find((c) => String(c.id) === String(activeCampaignId))?.status !== "stopped" && (
                <button
                  onClick={() => handleStopCampaign(activeCampaignId)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-mono font-semibold transition-all cursor-pointer"
                  title="Pause simulation campaign"
                >
                  <Square size={12} />
                  <span>Pause</span>
                </button>
              )}

              {activeCampaignId && (
                <button
                  onClick={() => handleDeleteCampaign(activeCampaignId)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-mono font-semibold transition-all cursor-pointer"
                  title="Permanently delete campaign and associated data"
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              )}

              {campaignsList.length > 1 && (
                <button
                  onClick={() => setIsManageSimulationsOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-mono font-semibold transition-all cursor-pointer"
                  title="Select multiple launched simulations to delete"
                >
                  <Filter size={13} />
                  <span>{isManageSimulationsOpen ? "Close Manager" : "Manage / Bulk Delete"}</span>
                </button>
              )}

              {campaignsList.length > 0 && (
                <button
                  onClick={handleDeleteAllCampaigns}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-semibold transition-all cursor-pointer shadow-xs"
                  title="Delete all launched simulations"
                >
                  <Trash2 size={13} />
                  <span>Delete All</span>
                </button>
              )}
            </div>
          </div>

          {/* 🟢 INLINE MANAGE / BULK DELETE LAUNCHED SIMULATIONS PANEL */}
          {isManageSimulationsOpen && campaignsList.length > 0 && (
            <div className="p-4 bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 rounded-xl relative z-10 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 uppercase">
                  Select Launched Simulations to Delete ({selectedCampaignIds.length} selected)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedCampaignIds.length === campaignsList.length) {
                        setSelectedCampaignIds([]);
                      } else {
                        setSelectedCampaignIds(campaignsList.map((c) => c.id));
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {selectedCampaignIds.length === campaignsList.length ? "Deselect All" : "Select All"}
                  </button>
                  <button
                    type="button"
                    disabled={selectedCampaignIds.length === 0}
                    onClick={handleBulkDeleteCampaigns}
                    className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-mono font-bold cursor-pointer"
                  >
                    Delete Selected ({selectedCampaignIds.length})
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                {campaignsList.map((c) => {
                  const isChecked = selectedCampaignIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs font-mono transition-all ${
                        isChecked
                          ? "bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-900 dark:text-rose-200"
                          : "bg-white dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() =>
                          setSelectedCampaignIds((prev) =>
                            prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className="cursor-pointer"
                      />
                      <div className="truncate">
                        <div className="font-bold truncate">{c.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {c.status?.toUpperCase() || "ACTIVE"} • Sent: {c.stats?.sent || 0}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* 🟢 INLINE NEW CAMPAIGN PROVISIONING PANEL */}
          {isNewCampaignModalOpen && (
            <div className="p-4 bg-blue-50/40 dark:bg-[#0e1626] border border-blue-200 dark:border-blue-500/40 rounded-xl relative z-10 animate-fadeIn">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={15} className="text-cyan-600 dark:text-cyan-400" />
                  <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                    Provision New Simulation Campaign
                  </span>
                </div>
                <button
                  onClick={() => setIsNewCampaignModalOpen(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-mono font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    New Campaign Title
                  </label>
                  <input
                    type="text"
                    value={newCampaignNameInput}
                    onChange={(e) => setNewCampaignNameInput(e.target.value)}
                    placeholder={`e.g. Enterprise Q${Math.ceil((new Date().getMonth() + 1) / 3)} Security Drill`}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateCampaign(newCampaignNameInput);
                    }}
                  />
                </div>

                <div className="flex items-end gap-2">
                  <button
                    disabled={isCreatingCampaign || !newCampaignNameInput.trim()}
                    onClick={() => handleCreateCampaign(newCampaignNameInput)}
                    className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-mono font-bold transition-all disabled:opacity-50 cursor-pointer shadow-md"
                  >
                    <Plus size={13} />
                    <span>{isCreatingCampaign ? "Provisioning..." : "Create Campaign"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2-Column Cockpit Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
            {/* LEFT: Configuration & Target Selector (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Campaign Name & Subject */}
              <div className="bg-slate-50/70 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <div className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px]">1</span>
                  Campaign Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                      Campaign Title
                    </label>
                    <input
                      type="text"
                      value={campaignName}
                      onChange={(e) => setCampaignName(e.target.value)}
                      className="w-full bg-white dark:bg-[#121826] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
                      placeholder="e.g. Q4 Enterprise Security Drill"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                      Email Subject Line
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full bg-white dark:bg-[#121826] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
                      placeholder="Subject line seen by recipient"
                    />
                  </div>
                </div>
              </div>

              {/* Attack Vector & Templates */}
              <div className="bg-slate-50/70 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <label className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px]">2</span>
                  Attack Vector &amp; Scenario Template
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleTemplateChange("security")}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${template === "security"
                      ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/15 text-blue-900 dark:text-blue-300 shadow-sm"
                      : "bg-white dark:bg-[#121826] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold font-sans">RBI Mandatory KYC</span>
                      <ShieldAlert size={14} className={template === "security" ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                      Security alert requesting active device and KYC trust re-verification.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTemplateChange("reset")}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${template === "reset"
                      ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/15 text-indigo-900 dark:text-indigo-300 shadow-sm"
                      : "bg-white dark:bg-[#121826] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold font-sans">CBS Password Reset</span>
                      <Zap size={14} className={template === "reset" ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 dark:text-slate-500"} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                      Mandatory 90-day password expiry notice harvesting credentials.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTemplateChange("suspension")}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${template === "suspension"
                      ? "bg-rose-50 dark:bg-rose-950/60 border-rose-500 ring-2 ring-rose-500/15 text-rose-900 dark:text-rose-300 shadow-sm"
                      : "bg-white dark:bg-[#121826] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold font-sans">IT-Dept TDS Refund</span>
                      <Flame size={14} className={template === "suspension" ? "text-rose-600 dark:text-rose-400" : "text-slate-400 dark:text-slate-500"} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                      Urgent corporate tax discrepancy notice with penalty deadline hook.
                    </div>
                  </button>
                </div>
              </div>

              {/* Target Cohort Selector (Suggestion A) */}
              <div className="bg-slate-50/70 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] font-mono font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px]">3</span>
                    Target Candidate Cohort
                  </span>

                  {/* Target Source Tabs */}
                  <div className="flex items-center gap-1 bg-white dark:bg-[#121826] p-1 rounded-lg border border-slate-200 dark:border-slate-800 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setTargetMode("upload")}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 ${targetMode === "upload"
                        ? "bg-cyan-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <Upload size={12} />
                      <span>Upload Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTargetMode("selected");
                        handleSyncCheckedRows();
                      }}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 ${targetMode === "selected"
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <Crosshair size={12} />
                      <span>Selected ({selectedIds.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetMode("cohort")}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 ${targetMode === "cohort"
                        ? "bg-purple-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <Flame size={12} />
                      <span>Vulnerable Cohorts</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetMode("manual")}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 ${targetMode === "manual"
                        ? "bg-slate-700 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <Send size={12} />
                      <span>Manual Input</span>
                    </button>
                  </div>
                </div>

                {/* Tab 1: Upload Excel Drag & Drop Zone */}
                {targetMode === "upload" && (
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${isDraggingExcel
                      ? "border-cyan-400 bg-cyan-50 dark:bg-cyan-950/40"
                      : "border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-white dark:bg-slate-900/40"
                      }`}
                  >
                    <div className="flex flex-col items-center justify-center gap-2.5">
                      <div className="p-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-500/30">
                        <FileSpreadsheet size={24} />
                      </div>
                      <div>
                        <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                          Drag &amp; Drop Client Candidate Excel (.xlsx / .csv)
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          Expected 7 columns: Employee ID, Name, Email, Department, Branch, Region, Role
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-1 flex-wrap justify-center">
                        <button
                          type="button"
                          onClick={() => importFileRef.current?.click()}
                          className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-semibold transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
                        >
                          <Upload size={13} />
                          <span>Browse File</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadTemplate}
                          className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Download size={13} />
                          <span>Template</span>
                        </button>
                      </div>

                      {/* Animated Progress Bar during File Ingestion */}
                      {isUploadingFile && (
                        <div className="w-full mt-3 p-3 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800/60 space-y-2">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300 font-semibold">
                              <RefreshCw size={13} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                              {uploadStatusText || "Streaming & Chunking Records..."}
                            </span>
                            <span className="text-cyan-600 dark:text-cyan-400 font-bold">{uploadProgress}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 dark:bg-slate-900 rounded-full overflow-hidden border border-cyan-300 dark:border-cyan-900/50">
                            <div
                              className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 rounded-full transition-all duration-300 shadow-sm shadow-cyan-400/50"
                              style={{ width: `${Math.max(5, uploadProgress)}%` }}
                            />
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 text-left">
                            High-volume O(1) in-memory deduplication &amp; database chunk batching active.
                          </div>
                        </div>
                      )}

                      {/* Loaded Targets Display (Sample pills or Enterprise Cohort Badge) */}
                      {(totalCohortCount > 0 || importedCohort.length > 0) && !isUploadingFile && (
                        <div className="w-full mt-2 pt-2.5 border-t border-slate-200 dark:border-slate-800 text-left">
                          <div className="flex items-center justify-between text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold mb-1.5">
                            <span className="flex items-center gap-1">
                              <CheckCircle2 size={13} />
                              {(totalCohortCount || importedCohort.length).toLocaleString()} Candidates Loaded &amp; Synced
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Active Simulation Targets</span>
                          </div>
                          {(totalCohortCount || importedCohort.length) > 200 ? (
                            <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span>Enterprise Cohort Indexed: <strong>{(totalCohortCount || importedCohort.length).toLocaleString()} employees</strong> active in target roster.</span>
                              </span>
                              <span className="text-[10px] text-cyan-700 dark:text-cyan-400 font-semibold bg-cyan-50 dark:bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800/50">
                                O(1) Indexed
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 flex-wrap max-h-16 overflow-y-auto">
                              {importedCohort.slice(0, 6).map((c, i) => (
                                <span key={i} className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                  {c.name} ({c.email})
                                </span>
                              ))}
                              {importedCohort.length > 6 && (
                                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                  +{importedCohort.length - 6} more
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab 2: Selected from Directory */}
                {targetMode === "selected" && (
                  <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-700 dark:text-slate-300 font-semibold">
                        {selectedIds.length > 0
                          ? `${selectedIds.length} employees currently selected in directory table below`
                          : "No employees selected in table below"}
                      </span>
                      <button
                        type="button"
                        onClick={handleSyncCheckedRows}
                        className="text-xs font-mono text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        Sync Checked Rows
                      </button>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      Use checkboxes in the Employee Directory below to select specific branch staff, cashiers, or managers.
                    </div>
                    {targetEmailsText && (
                      <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-black/40 p-2 rounded-lg border border-slate-200 dark:border-slate-800 max-h-16 overflow-y-auto break-all">
                        {targetEmailsText}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Vulnerable Cohorts */}
                {targetMode === "cohort" && (
                  <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
                    <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-300">
                      Select Pre-Configured High-Risk Cohort:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectCohort("repeat_clickers")}
                        className="px-3 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/50 text-rose-800 dark:text-rose-300 text-left cursor-pointer transition-all"
                      >
                        <div className="font-bold text-xs font-mono flex items-center gap-1.5">
                          <Flame size={13} className="text-rose-600 dark:text-rose-400" />
                          <span>Repeat Clickers</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Quarantine list ({summary?.repeat_clickers_quarantine || 0} staff)
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectCohort("treasury")}
                        className="px-3 py-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/50 text-indigo-800 dark:text-indigo-300 text-left cursor-pointer transition-all"
                      >
                        <div className="font-bold text-xs font-mono flex items-center gap-1.5">
                          <Zap size={13} className="text-indigo-600 dark:text-indigo-400" />
                          <span>Treasury &amp; Forex</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          High-value wire handlers
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectCohort("high_risk")}
                        className="px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-left cursor-pointer transition-all"
                      >
                        <div className="font-bold text-xs font-mono flex items-center gap-1.5">
                          <AlertTriangle size={13} className="text-amber-600 dark:text-amber-400" />
                          <span>Critical Risk Tiers</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Score &gt; 60 ({summary?.high_risk_headcount || 0} staff)
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Tab 4: Manual Input (Full Employee Details) */}
                {targetMode === "manual" && (
                  <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                        Enter Candidate Details (Synced to Employee Directory &amp; All Dashboards)
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {manualCandidates.length} added
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Employee ID (Optional)
                        </label>
                        <input
                          type="text"
                          value={manualForm.employee_id}
                          onChange={(e) => setManualForm((p) => ({ ...p, employee_id: e.target.value }))}
                          placeholder="e.g. EMP-1042"
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={manualForm.name}
                          onChange={(e) => setManualForm((p) => ({ ...p, name: e.target.value }))}
                          placeholder="e.g. Priya Sharma"
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={manualForm.email}
                          onChange={(e) => setManualForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="e.g. priya.sharma@company.com"
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Department *
                        </label>
                        <select
                          value={manualForm.department}
                          onChange={(e) => setManualForm((p) => ({ ...p, department: e.target.value }))}
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200 cursor-pointer"
                        >
                          <option value="Retail Branch Operations">Retail Branch Operations</option>
                          <option value="Treasury & Forex">Treasury &amp; Forex</option>
                          <option value="Wealth & Private Banking">Wealth &amp; Private Banking</option>
                          <option value="Corporate & Wholesale Banking">Corporate &amp; Wholesale Banking</option>
                          <option value="IT & Cloud Infrastructure">IT &amp; Cloud Infrastructure</option>
                          <option value="Credit & Risk Underwriting">Credit &amp; Risk Underwriting</option>
                          <option value="Senior Leadership & CXO">Senior Leadership &amp; CXO</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Branch *
                        </label>
                        <input
                          type="text"
                          value={manualForm.branch}
                          onChange={(e) => setManualForm((p) => ({ ...p, branch: e.target.value }))}
                          placeholder="e.g. Bengaluru MG Road"
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Region *
                        </label>
                        <select
                          value={manualForm.region}
                          onChange={(e) => setManualForm((p) => ({ ...p, region: e.target.value }))}
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200 cursor-pointer"
                        >
                          <option value="West">West</option>
                          <option value="North">North</option>
                          <option value="South">South</option>
                          <option value="East">East</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Role *
                        </label>
                        <input
                          type="text"
                          value={manualForm.role}
                          onChange={(e) => setManualForm((p) => ({ ...p, role: e.target.value }))}
                          placeholder="e.g. Branch Manager"
                          className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-200"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={handleAddManualCandidate}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold transition-all cursor-pointer shadow-xs"
                      >
                        <Plus size={13} />
                        <span>Add Candidate to Queue</span>
                      </button>
                    </div>

                    {manualCandidates.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 max-h-36 overflow-y-auto">
                        {manualCandidates.map((c) => (
                          <div
                            key={c.email}
                            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 text-[11px] font-mono"
                          >
                            <div className="truncate text-slate-800 dark:text-slate-200">
                              <strong>{c.name}</strong> ({c.email}) • {c.department} • {c.branch} ({c.region}) • {c.role}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveManualCandidate(c.email)}
                              className="text-rose-600 hover:text-rose-500 cursor-pointer shrink-0 p-0.5"
                              title="Remove candidate"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Simulation Dispatch Speed & Pacing Control (Priority 2) */}
                <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-800 dark:text-slate-200 uppercase flex items-center gap-1.5">
                      <Gauge size={13} className="text-cyan-600 dark:text-cyan-400" />
                      DISPATCH SPEED
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      Target: <strong className="text-cyan-700 dark:text-cyan-300">{currentTargetCount.toLocaleString()} candidates</strong>
                    </span>
                  </div>

                  {/* 4 Speed Presets */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => setDispatchMode("turbo")}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${dispatchMode === "turbo"
                        ? "bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-900 dark:text-amber-200 shadow-sm"
                        : "bg-slate-50 dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-mono font-bold flex items-center gap-1">
                          <Zap size={13} className={dispatchMode === "turbo" ? "text-amber-500 dark:text-amber-400" : "text-slate-400 dark:text-slate-500"} />
                          Turbo
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">&lt; 1 min</span>
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                        Instant 0-delay blast. Best for 1–20 test targets.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDispatchMode("sprint")}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${dispatchMode === "sprint"
                        ? "bg-cyan-50 dark:bg-cyan-950/60 border-cyan-500 text-cyan-900 dark:text-cyan-200 shadow-sm"
                        : "bg-slate-50 dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-mono font-bold flex items-center gap-1">
                          <Gauge size={13} className={dispatchMode === "sprint" ? "text-cyan-600 dark:text-cyan-400" : "text-slate-400 dark:text-slate-500"} />
                          Fast Sprint
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-400 font-semibold">15–30m</span>
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                        Smooth micro-batches. Safe for full enterprise.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDispatchMode("balanced")}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${dispatchMode === "balanced"
                        ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-900 dark:text-blue-200 shadow-sm"
                        : "bg-slate-50 dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-mono font-bold flex items-center gap-1">
                          <Clock size={13} className={dispatchMode === "balanced" ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"} />
                          Balanced
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">1–2 hrs</span>
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                        Gentle flow. Prevents IT helpdesk flood.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDispatchMode("stealth")}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${dispatchMode === "stealth"
                        ? "bg-purple-50 dark:bg-purple-950/60 border-purple-500 text-purple-900 dark:text-purple-200 shadow-sm"
                        : "bg-slate-50 dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-mono font-bold flex items-center gap-1">
                          <ShieldAlert size={13} className={dispatchMode === "stealth" ? "text-purple-600 dark:text-purple-400" : "text-slate-400 dark:text-slate-500"} />
                          Stealth
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">4–8 hrs</span>
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                        Full business shift. Defeats behavioral heuristics.
                      </div>
                    </button>
                  </div>

                  {/* 🟢 Smart Volume & Speed Compatibility Advisor */}
                  {!speedAdvisor.isOptimal ? (
                    <div className={`p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all ${speedAdvisor.severity === "danger"
                      ? "bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-600/70 text-rose-800 dark:text-rose-200"
                      : speedAdvisor.severity === "warning"
                        ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-600/70 text-amber-800 dark:text-amber-200"
                        : "bg-cyan-50 dark:bg-cyan-950/40 border-cyan-300 dark:border-cyan-700/60 text-cyan-800 dark:text-cyan-200"
                      }`}>
                      <div className="space-y-0.5 text-left">
                        <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
                          <AlertTriangle size={13} className={speedAdvisor.severity === "danger" ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"} />
                          <span>{speedAdvisor.title}</span>
                        </div>
                        <div className="text-[10px] font-mono opacity-90 leading-relaxed">
                          {speedAdvisor.message}
                        </div>
                      </div>

                      {speedAdvisor.suggestedMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setDispatchMode(speedAdvisor.suggestedMode);
                            showToast({
                              type: "info",
                              message: `Switched dispatch mode to ${speedAdvisor.suggestedLabel}.`
                            });
                          }}
                          className="shrink-0 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-md flex items-center justify-center gap-1"
                        >
                          <span>Apply Suggested: {speedAdvisor.suggestedLabel}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={12} />
                        <span>{speedAdvisor.message}</span>
                      </span>
                      <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-bold">Rate Guard Active</span>
                    </div>
                  )}
                </div>

                {/* Action Button */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800 flex-wrap gap-3">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Target Count:{" "}
                    <span className="font-bold text-cyan-700 dark:text-cyan-400">
                      {targetMode === "upload" && (totalCohortCount > 0 || importedCohort.length > 0)
                        ? `${(totalCohortCount || importedCohort.length).toLocaleString()} candidates (Cohort File)`
                        : targetEmailsText
                          ? `${targetEmailsText.split(/[,\s\n\r]+/).filter(e => e && e.includes("@")).length.toLocaleString()} recipients`
                          : "0 recipients"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleDeploySimulation}
                    disabled={isSending}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-lg shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
                  >
                    {isSending ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        <span>Start Simulation</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT: Live Telemetry Console & Active Payload (5 cols) */}
            <div className="lg:col-span-5 space-y-4 flex flex-col">
              {/* Active Payload URL Box (Suggestion B) */}
              <div className="bg-slate-50/70 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-cyan-600 dark:text-cyan-400" />
                    SIMULATION LINK
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-[9px] font-mono font-bold text-cyan-700 dark:text-cyan-400">LIVE TEST LINK</span>
                </div>

                {lastGeneratedLink ? (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-mono text-slate-800 dark:text-slate-300 truncate bg-white dark:bg-black/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                      {lastGeneratedLink}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleCopyPayloadLink}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-mono text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-300 dark:border-slate-700"
                      >
                        {copiedLink ? <Check size={12} className="text-emerald-500 dark:text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedLink ? "Copied!" : "Copy Link"}</span>
                      </button>
                      <a
                        href={lastGeneratedLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <ExternalLink size={12} />
                        <span>Test Link in New Tab</span>
                      </a>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 leading-tight">
                      Open link in new tab to simulate victim click. Watch the terminal and table below update in real time with zero reloads!
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 italic p-3.5 text-center bg-white dark:bg-black/20 rounded-lg border border-dashed border-slate-200 dark:border-slate-800/70">
                    Deploy a simulation or click &quot;Simulate&quot; on any employee row to generate a live payload link here.
                  </div>
                )}
              </div>

              {/* Live Terminal & Breach Event Stream (Suggestion B) */}
              <div className="bg-slate-50/70 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2.5 mb-3">
                  <span className="text-[11px] font-mono font-bold text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
                    <Terminal size={13} className="text-cyan-600 dark:text-cyan-400" />
                    REAL-TIME BREACH TELEMETRY
                  </span>
                  <button
                    type="button"
                    onClick={() => setWsLogs([])}
                    className="text-[10px] font-mono text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-slate-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-500/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-[11px] font-mono font-semibold transition-all cursor-pointer shadow-xs active:scale-95"
                    title="Clear live telemetry logs"
                  >
                    Clear Logs
                    <Trash2 size={12} />
                    <span>Clear Logs</span>
                  </button>
                </div>

                <div className="font-mono text-xs flex-1 min-h-[220px] max-h-72 overflow-y-auto space-y-1 bg-[#050811] p-3 rounded-lg border border-slate-800 scrollbar-thin">
                  {wsLogs.length === 0 ? (
                    <div className="text-slate-500 text-[11px] italic">
                      Connected to WebSocket stream. Awaiting breach events (email dispatches, link clicks, credential intercepts)...
                    </div>
                  ) : (
                    wsLogs.map((log, idx) => {
                      const isClick = log.includes("CLICK");
                      const isHarvest = log.includes("HARVEST") || log.includes("SUBMIT");
                      const isSent = log.includes("SENT") || log.includes("DISPATCHED");
                      const isLink = log.includes("PAYLOAD LINK");
                      const isImport = log.includes("EXCEL IMPORTED");
                      return (
                        <div
                          key={idx}
                          className={`text-[11px] tracking-tight leading-relaxed ${isHarvest
                            ? "text-rose-400 font-bold"
                            : isClick
                              ? "text-amber-300 font-semibold"
                              : isLink
                                ? "text-cyan-400"
                                : isSent
                                  ? "text-emerald-400"
                                  : isImport
                                    ? "text-purple-400 font-semibold"
                                    : "text-slate-400"
                            }`}
                        >
                          {log}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

      )}

      {/* 🟢 TAB 3: HUMAN REGISTER & REPEAT CLICKER QUARANTINE */}
      {(activeTab === "directory" || activeTab === "employees") && (
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm dark:shadow-xl space-y-5 relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-rose-500 via-purple-500 to-blue-500"></div>
          {/* Directory Header & Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20 flex items-center justify-center shrink-0">
                <ShieldAlert size={18} className="text-rose-500 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Employee Directory &amp; Quarantine
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Search employees and assign security training.
                </p>
              </div>
            </div>

            {/* Bulk & Directory Actions */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {selectedIds.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap bg-slate-50 dark:bg-[#0b0f19] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                    {selectedIds.length} selected
                  </span>
                  <button
                    onClick={() => {
                      handleSyncCheckedRows();
                      scrollToCockpit();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <Crosshair size={13} />
                    <span>Target ({selectedIds.length})</span>
                  </button>
                  <button
                    onClick={handleBulkAssign}
                    disabled={isAssigning}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <GraduationCap size={13} />
                    <span>Bulk Remediation</span>
                  </button>
                  <button
                    onClick={handleBulkDeleteEmployees}
                    disabled={isDeletingEmployees}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <Trash2 size={13} />
                    <span>Delete Selected ({selectedIds.length})</span>
                  </button>
                </div>
              )}

              {isAdmin && totalEmployees > 0 && (
                <button
                  onClick={handleDeleteAllEmployees}
                  disabled={isDeletingEmployees}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-600 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                  title="Delete all employees from the directory"
                >
                  <Trash2 size={13} />
                  <span>Delete All</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Controls Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 bg-slate-50/70 dark:bg-[#0b0f19] p-3 rounded-xl border border-slate-200 dark:border-slate-800">
            {/* Search Input */}
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Search name, ID, branch..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-700 rounded-lg pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {/* Region Filter */}
            <select
              value={selectedRegion}
              onChange={(e) => {
                setSelectedRegion(e.target.value);
                setPage(1);
              }}
              className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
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
              className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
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
              className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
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
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer ${repeatOnly
                ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-500 text-rose-800 dark:text-rose-300 shadow-xs"
                : "bg-white dark:bg-[#121826] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
            >
              <Flame size={14} className={repeatOnly ? "text-rose-500 dark:text-rose-400 animate-pulse" : ""} />
              <span>Repeat Clickers Only</span>
            </button>
          </div>

          {/* Directory Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-[#0b0f19] border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  <th className="p-3.5 w-8">
                    <input
                      type="checkbox"
                      onChange={toggleSelectAll}
                      checked={selectedIds.length > 0 && selectedIds.length === employees.length}
                      className="cursor-pointer rounded bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                    />
                  </th>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Branch &amp; Region</th>
                  <th className="p-3.5">Department &amp; Role</th>
                  <th className="p-3.5">Risk Score</th>
                  <th className="p-3.5">Simulation History</th>
                  <th className="p-3.5">Remediation Status</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 text-xs">
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-slate-500 font-mono text-xs">
                      {totalEmployees === 0
                        ? "No employee records found. Click 'Import Excel' to upload candidates, or launch a simulation above to start tracking real-time events."
                        : "No employees matching the selected criteria."}
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr
                      key={emp.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors ${emp.is_repeat_clicker ? "bg-rose-50/40 dark:bg-rose-950/10" : ""
                        }`}
                    >
                      {/* Checkbox */}
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(emp.id)}
                          onChange={() => toggleSelectOne(emp.id)}
                          className="cursor-pointer rounded bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                        />
                      </td>

                      {/* Employee Info */}
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900 dark:text-slate-200 font-sans flex items-center gap-1.5">
                          <span>{emp.name}</span>
                          {emp.is_repeat_clicker && (
                            <span
                              title="Repeat Clicker (Quarantined)"
                              className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[9px] font-mono font-bold"
                            >
                              REPEAT
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {emp.employee_id} • {emp.email}
                        </div>
                      </td>

                      {/* Branch & Region */}
                      <td className="p-3.5 font-mono">
                        <div className="text-slate-800 dark:text-slate-200 font-semibold">{emp.branch}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{emp.region} Region</div>
                      </td>

                      {/* Department & Role */}
                      <td className="p-3.5 font-mono">
                        <div className="text-slate-700 dark:text-slate-300">{emp.department}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{emp.role}</div>
                      </td>

                      {/* Risk Score */}
                      <td className="p-3.5 font-mono">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-bold text-xs px-2 py-0.5 rounded-md border ${getRiskBadge(
                              emp.risk_level
                            )}`}
                          >
                            {emp.risk_score}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">{emp.risk_level}</span>
                        </div>
                      </td>

                      {/* Simulation History */}
                      <td className="p-3.5 font-mono text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 dark:text-slate-400" title="Simulations Sent">
                            S:{emp.simulations_sent}
                          </span>
                          <span className="text-amber-600 dark:text-amber-400 font-bold" title="Simulations Clicked">
                            C:{emp.simulations_clicked}
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-bold" title="Credentials Submitted">
                            Sub:{emp.simulations_submitted}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold" title="Phishing Reported">
                            Rep:{emp.simulations_reported}
                          </span>
                        </div>
                      </td>

                      {/* Remediation Status */}
                      <td className="p-3.5 font-mono">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border inline-block ${getRemediationBadge(
                            emp.remediation_status
                          )}`}
                        >
                          {emp.remediation_status}
                        </span>
                        {emp.trainings_assigned > 0 && (
                          <div className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Assigned: {emp.trainings_assigned} | Done: {emp.trainings_completed}
                          </div>
                        )}
                      </td>

                      {/* Action */}
                      <td className="p-3.5 text-right">
                        {isAdmin ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleSimulateRow(emp)}
                              className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-600/20 hover:bg-blue-600 border border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300 hover:text-white font-mono text-[10px] font-bold tracking-wider transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                              title={`Simulate phishing attack against ${emp.name}`}
                            >
                              <Crosshair size={11} />
                              <span>Simulate</span>
                            </button>

                            {emp.remediation_status === "CLEARED" ? (
                              <button
                                onClick={() => handleAssignSingle(emp)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-mono text-[10px] font-semibold transition-all cursor-pointer border border-slate-300 dark:border-slate-700"
                              >
                                Assign Training
                              </button>
                            ) : emp.remediation_status === "PENDING_ASSIGNMENT" ? (
                              <button
                                onClick={() => handleAssignSingle(emp)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                              >
                                Enroll LMS
                              </button>
                            ) : (
                              <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 font-semibold flex items-center justify-end gap-1">
                                <CheckCircle2 size={12} />
                                Enrolled
                              </span>
                            )}

                            <button
                              onClick={() => handleDeleteSingleEmployee(emp)}
                              disabled={isDeletingEmployees}
                              className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-600 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                              title={`Delete ${emp.name}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-mono text-slate-400">Read-Only</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-600 dark:text-slate-400">
            <div>
              {totalEmployees === 0
                ? "0 employee profiles"
                : `Showing ${(page - 1) * pageSize + 1} - ${Math.min(page * pageSize, totalEmployees)} of ${totalEmployees} employee profiles`}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1"
              >
                <ChevronLeft size={14} />
                Previous
              </button>
              <span className="px-3 py-1.5 bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
