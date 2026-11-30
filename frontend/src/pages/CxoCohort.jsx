import React, { useState, useEffect } from "react";
import {
  Award,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Users,
  Search,
  Filter,
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Sparkles,
  Bot,
  Zap,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Send,
  Building,
  UserCheck,
  Compass,
  FileText,
  X,
  Lock,
  Layers
} from "lucide-react";
import API from "../services/api";
import { useModal } from "../context/ModalContext";

export default function CxoCohort() {
  const { showAlert, showConfirm, showToast } = useModal();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Stats & Directory
  const [stats, setStats] = useState(null);
  const [targets, setTargets] = useState([]);
  const [totalTargets, setTotalTargets] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [tierFilter, setTierFilter] = useState("ALL");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Campaigns
  const [campaigns, setCampaigns] = useState([]);
  const [selectedDialogueCampaign, setSelectedDialogueCampaign] = useState(null);

  // Attack Simulator Modal
  const [isSimModalOpen, setIsSimModalOpen] = useState(false);
  const [simSelectedVipId, setSimSelectedVipId] = useState("");
  const [simSelectedCampaignId, setSimSelectedCampaignId] = useState("");
  const [simComplexity, setSimComplexity] = useState("ADAPTIVE_CONVERSATIONAL");
  const [isSimulating, setIsSimulating] = useState(false);
  const [simStep, setSimStep] = useState(0);
  const [simResult, setSimResult] = useState(null);

  // Fetch Stats
  const fetchStats = async () => {
    try {
      const res = await API.get("/cxo-cohort/stats");
      if (res.data) setStats(res.data);
    } catch (err) {
      console.error("Failed to fetch CXO cohort stats:", err);
    }
  };

  // Fetch Campaigns
  const fetchCampaigns = async () => {
    try {
      const res = await API.get("/cxo-cohort/campaigns");
      if (res.data?.campaigns) {
        setCampaigns(res.data.campaigns);
        if (res.data.campaigns.length > 0 && !simSelectedCampaignId) {
          setSimSelectedCampaignId(res.data.campaigns[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to fetch AI campaigns:", err);
    }
  };

  // Fetch Targets
  const fetchTargets = async (pageNum = 1) => {
    try {
      const params = {
        page: pageNum,
        page_size: pageSize
      };
      if (tierFilter !== "ALL") params.tier = tierFilter;
      if (riskFilter !== "ALL") params.risk_level = riskFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await API.get("/cxo-cohort/targets", { params });
      if (res.data) {
        setTargets(res.data.targets || []);
        setTotalTargets(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
        setPage(res.data.page || 1);
      }
    } catch (err) {
      console.error("Failed to fetch VIP targets:", err);
    }
  };

  // Initial Load
  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchCampaigns(), fetchTargets(1)]);
      setLoading(false);
    };
    loadAll();
  }, []);

  // Filter or search triggers
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTargets(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [tierFilter, riskFilter, searchQuery]);

  // Refresh All
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchCampaigns(), fetchTargets(page)]);
    setRefreshing(false);
    showToast("VIP Telemetry Refreshed", "success");
  };

  // Open Simulator for specific VIP
  const handleOpenSimForVip = (vip) => {
    setSimSelectedVipId(vip.id);
    setSimResult(null);
    setSimStep(0);
    setIsSimModalOpen(true);
  };

  // Execute Simulation
  const handleRunSimulation = async () => {
    if (!simSelectedVipId || !simSelectedCampaignId) {
      showAlert({
        title: "Selection Required",
        message: "Please select both a VIP cohort target and an AI spear-phishing scenario.",
        variant: "warning"
      });
      return;
    }

    setIsSimulating(true);
    setSimResult(null);
    setSimStep(1);

    setTimeout(() => {
      setSimStep(2);
      setTimeout(async () => {
        setSimStep(3);
        try {
          const res = await API.post("/cxo-cohort/simulate-attack", {
            vip_id: parseInt(simSelectedVipId),
            campaign_id: parseInt(simSelectedCampaignId),
            complexity_level: simComplexity
          });

          if (res.data) {
            setSimResult(res.data);
            showToast(
              res.data.compromised ? "VIP Fell for Phish - Debrief Scheduled" : "VIP Reported Phish Successfully",
              res.data.compromised ? "warning" : "success"
            );
            fetchStats();
            fetchTargets(page);
            fetchCampaigns();
          }
        } catch (err) {
          console.error("Simulation error:", err);
          showAlert({
            title: "Simulation Failed",
            message: "An error occurred while dispatching the AI spear attack simulation.",
            variant: "danger"
          });
        } finally {
          setIsSimulating(false);
        }
      }, 900);
    }, 800);
  };

  // Schedule / Complete Debrief
  const handleScheduleDebrief = async (vip) => {
    const confirmed = await showConfirm({
      title: "Executive CISO Debrief",
      message: `Complete 1-on-1 white-glove security debrief for ${vip.name} (${vip.role})? This will review conversational attack patterns and elevate their resilience score.`,
      confirmText: "Complete Debrief",
      cancelText: "Cancel"
    });

    if (!confirmed) return;

    try {
      const res = await API.post("/cxo-cohort/schedule-debrief", {
        vip_id: vip.id,
        ciso_notes: "Completed 1-on-1 executive review of conversational BEC indicators and out-of-band wire verification protocols."
      });

      if (res.data?.success) {
        showToast(res.data.message, "success");
        fetchStats();
        fetchTargets(page);
      }
    } catch (err) {
      console.error("Failed to clear debrief:", err);
      showAlert({
        title: "Operation Failed",
        message: "Could not record white-glove debrief completion.",
        variant: "danger"
      });
    }
  };

  // Export Executive Dossier
  const handleExportDossier = () => {
    const reportData = {
      executive_summary: "Enterprise - Executive Cohort (500 VIPs) Resilience Dossier",
      generated_at: new Date().toISOString(),
      scope: "500 High-Value Targets (HVT) Dedicated Quota",
      ciso_oversight: "Enterprise Information Security Division & RBI CSITE Board Governance",
      aggregate_metrics: stats,
      active_ai_campaigns: campaigns.map(c => ({
        code: c.campaign_code,
        title: c.title,
        tier: c.target_tier,
        ai_engine: c.ai_model,
        vector: c.attack_vector,
        compromise_rate: `${c.compromise_rate}%`
      })),
      vip_sample_defense_posture: targets.slice(0, 15)
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Enterprise_500_CXO_Cohort_Executive_Dossier_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast("Executive Dossier Downloaded", "success");
  };

  // Format Tier Name
  const formatTier = (tier) => {
    switch (tier) {
      case "CXO_BOARD":
        return "CXO & Board (60)";
      case "TREASURY_FOREX":
        return "Treasury & Forex (140)";
      case "WIRE_AUTHORIZER":
        return "Wire Signatories (180)";
      case "PRIVILEGED_IT":
        return "Privileged IT / CBS (120)";
      default:
        return tier;
    }
  };

  const getTierColor = (tier) => {
    switch (tier) {
      case "CXO_BOARD":
        return "text-purple-400 bg-purple-500/10 border-purple-500/30";
      case "TREASURY_FOREX":
        return "text-amber-400 bg-amber-500/10 border-amber-500/30";
      case "WIRE_AUTHORIZER":
        return "text-blue-400 bg-blue-500/10 border-blue-500/30";
      case "PRIVILEGED_IT":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";
      default:
        return "text-slate-400 bg-slate-500/10 border-slate-500/30";
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-purple-500/20 border-t-purple-500 animate-spin"></div>
          <Bot className="w-6 h-6 text-purple-500 dark:text-purple-400 absolute inset-0 m-auto" />
        </div>
        <p className="text-slate-600 dark:text-slate-400 font-mono text-sm tracking-wide">
          SYNCHRONIZING 500 CXO & TREASURY AI COHORT TELEMETRY...
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* 🟢 TOP EXECUTIVE HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-[#141B26] p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 rounded-lg text-purple-600 dark:text-purple-400">
              <Award size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Executive Cohort ({stats?.total_vips || 0} VIPs)
                </h1>
                <span className="px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/40 rounded-full">
                  VIP TARGETS
                </span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-full">
                  {stats?.total_vips || 0} SEATS
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Specialized security drills for senior leaders and finance teams.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              if (targets.length > 0) setSimSelectedVipId(targets[0].id);
              setSimResult(null);
              setSimStep(0);
              setIsSimModalOpen(true);
            }}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white rounded-lg shadow-lg shadow-purple-600/20 transition-all border border-purple-400/30 active:scale-95 cursor-pointer"
          >
            <Sparkles size={14} />
            <span>Run AI Test</span>
          </button>

          <button
            onClick={handleExportDossier}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg border border-slate-300 dark:border-slate-700 transition-all active:scale-95 cursor-pointer"
            title="Download Board Committee Executive Dossier"
          >
            <Download size={14} />
            <span>Export Dossier</span>
          </button>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-300 dark:border-slate-700 transition-all disabled:opacity-50 cursor-pointer"
            title="Refresh Cohort Data"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin text-purple-600 dark:text-purple-400" : ""} />
          </button>
        </div>
      </div>

      {/* 🟢 TOP METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: 500 Monitored VIP Seats */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-purple-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl group-hover:bg-purple-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Monitored VIP Seats</span>
            <Users size={16} className="text-purple-600 dark:text-purple-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {stats?.monitored_vip_seats ?? 0}
            </span>
            <span className="text-xs text-purple-600 dark:text-purple-400 font-medium">/ {stats?.monitored_vip_seats ?? 0} Seats Active</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>SOW Dedicated Quota</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{stats?.monitored_vip_seats ? "100% Enrolled" : "0% Enrolled"}</span>
          </div>
        </div>

        {/* Metric 2: Executive Resilience Score */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-emerald-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Executive Resilience</span>
            <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">
              {stats?.cohort_resilience_score ? `${stats.cohort_resilience_score}%` : "0.0%"}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Target ≥ 85%</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>Peer Banking Benchmark</span>
            <span className="text-slate-700 dark:text-slate-300">78.4% Avg</span>
          </div>
        </div>

        {/* Metric 3: Phish-Prone Vulnerability */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-amber-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl group-hover:bg-amber-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Phish-Prone Vulnerability</span>
            <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-400 tracking-tight">
              {stats?.cohort_phish_prone_percent ? `${stats.cohort_phish_prone_percent}%` : "0.0%"}
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">▼ Risk Trend</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>Status</span>
            <span className="text-slate-700 dark:text-slate-300">Live Posture</span>
          </div>
        </div>

        {/* Metric 4: White-Glove Debriefs */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-blue-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl group-hover:bg-blue-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">White-Glove Debriefs</span>
            <UserCheck size={16} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {stats?.white_glove_debriefs_cleared ?? 0}
            </span>
            <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
              ({stats?.white_glove_debriefs_scheduled ?? 0} Pending)
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>Format</span>
            <span className="text-slate-700 dark:text-slate-300">Confidential 1-on-1 CISO</span>
          </div>
        </div>
      </div>

      {/* 🟢 DEMOGRAPHIC TIER BLUEPRINT (ENTERPRISE 4-TIER BREAKDOWN) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-purple-600 dark:text-purple-400" />
            <h2 className="text-sm md:text-base font-bold text-slate-900 dark:text-white tracking-wide">
              500 Executive Demographics
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            Click tier card to filter member directory below
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Tier 1: CXO & Board */}
          <div
            onClick={() => setTierFilter(tierFilter === "CXO_BOARD" ? "ALL" : "CXO_BOARD")}
            className={`p-4 rounded-xl border transition-all cursor-pointer bg-white dark:bg-[#141B26] hover:bg-slate-50 dark:hover:bg-[#1a2332] shadow-sm ${
              tierFilter === "CXO_BOARD"
                ? "border-purple-500 ring-2 ring-purple-500/20 shadow-lg shadow-purple-500/10"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-500/30">
                CXO & Board
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-white">60 Seats</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mb-1">
              MD & CEO, Board of Directors, CFO, CRO, CISO, EAs
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 mt-2 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              <div className="flex justify-between">
                <span>Primary Attack Vector:</span>
                <span className="text-purple-600 dark:text-purple-300 font-mono">Executive BEC / M&A</span>
              </div>
              <div className="flex justify-between">
                <span>Resilience Level:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">92.4%</span>
              </div>
            </div>
          </div>

          {/* Tier 2: Treasury & Forex */}
          <div
            onClick={() => setTierFilter(tierFilter === "TREASURY_FOREX" ? "ALL" : "TREASURY_FOREX")}
            className={`p-4 rounded-xl border transition-all cursor-pointer bg-white dark:bg-[#141B26] hover:bg-slate-50 dark:hover:bg-[#1a2332] shadow-sm ${
              tierFilter === "TREASURY_FOREX"
                ? "border-amber-500 ring-2 ring-amber-500/20 shadow-lg shadow-amber-500/10"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30">
                Treasury & Forex
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-white">140 Seats</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mb-1">
              Chief FX Dealers, Money Market Traders, Nostro Ops
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 mt-2 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              <div className="flex justify-between">
                <span>Primary Attack Vector:</span>
                <span className="text-amber-600 dark:text-amber-300 font-mono">Nostro / SWIFT BIC</span>
              </div>
              <div className="flex justify-between">
                <span>Resilience Level:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">88.6%</span>
              </div>
            </div>
          </div>

          {/* Tier 3: Wholesale Wire Signatories */}
          <div
            onClick={() => setTierFilter(tierFilter === "WIRE_AUTHORIZER" ? "ALL" : "WIRE_AUTHORIZER")}
            className={`p-4 rounded-xl border transition-all cursor-pointer bg-white dark:bg-[#141B26] hover:bg-slate-50 dark:hover:bg-[#1a2332] shadow-sm ${
              tierFilter === "WIRE_AUTHORIZER"
                ? "border-blue-500 ring-2 ring-blue-500/20 shadow-lg shadow-blue-500/10"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30">
                Wire Signatories
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-white">180 Seats</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mb-1">
              RTGS Large-Value Signatories, Trade Finance Makers
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 mt-2 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              <div className="flex justify-between">
                <span>Primary Attack Vector:</span>
                <span className="text-blue-600 dark:text-blue-300 font-mono">Vendor Escrow Spoof</span>
              </div>
              <div className="flex justify-between">
                <span>Resilience Level:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">87.2%</span>
              </div>
            </div>
          </div>

          {/* Tier 4: Privileged IT / CBS Core */}
          <div
            onClick={() => setTierFilter(tierFilter === "PRIVILEGED_IT" ? "ALL" : "PRIVILEGED_IT")}
            className={`p-4 rounded-xl border transition-all cursor-pointer bg-white dark:bg-[#141B26] hover:bg-slate-50 dark:hover:bg-[#1a2332] shadow-sm ${
              tierFilter === "PRIVILEGED_IT"
                ? "border-emerald-500 ring-2 ring-emerald-500/20 shadow-lg shadow-emerald-500/10"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30">
                Privileged IT / CBS
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-white">120 Seats</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mb-1">
              Finacle Core Banking DBAs, Cloud DevOps Infrastructure
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 mt-2 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              <div className="flex justify-between">
                <span>Primary Attack Vector:</span>
                <span className="text-emerald-600 dark:text-emerald-300 font-mono">RBI CSITE Inspection</span>
              </div>
              <div className="flex justify-between">
                <span>Resilience Level:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">91.5%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 🟢 ACTIVE GENERATIVE AI SPEAR-PHISHING CAMPAIGNS */}
      <div className="bg-white dark:bg-[#141B26] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-xl">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div className="flex items-center gap-2.5">
            <Bot size={18} className="text-purple-600 dark:text-purple-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Active Generative AI Spear-Phishing Scenarios
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adaptive conversational dialogues powered by Gemini 1.5 Pro Cyber-Recon & DeepSeek-R1 red-team engines
              </p>
            </div>
          </div>
          <span className="text-xs px-2.5 py-1 bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/20 rounded-md font-mono">
            Orchestrator: Level 4/5 Multi-Stage
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
          {campaigns.map((camp) => (
            <div
              key={camp.id}
              className="p-4 rounded-xl bg-slate-50 dark:bg-[#0F141E] border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-[11px] font-bold text-purple-600 dark:text-purple-400">
                      {camp.campaign_code}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getTierColor(camp.target_tier)}`}>
                      {formatTier(camp.target_tier)}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                    {camp.title}
                  </h4>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded border border-slate-300 dark:border-slate-700 whitespace-nowrap">
                  {camp.attack_vector}
                </span>
              </div>

              {/* Campaign telemetry row */}
              <div className="grid grid-cols-3 gap-2 bg-white dark:bg-[#141B26] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800/80 text-[11px]">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Targets Enrolled</span>
                  <span className="font-bold text-slate-900 dark:text-white">{camp.targets_enrolled}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Reported Rate</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {camp.targets_enrolled > 0
                      ? Math.round((camp.reports_detected / camp.targets_enrolled) * 100)
                      : 0}%
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Compromise Rate</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">{camp.compromise_rate}%</span>
                </div>
              </div>

              {/* Model and Dialogue inspector */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sparkles size={12} className="text-purple-600 dark:text-purple-400" />
                  <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">{camp.ai_model}</span>
                </span>

                <button
                  onClick={() => setSelectedDialogueCampaign(camp)}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-purple-50 dark:bg-purple-500/10 hover:bg-purple-100 dark:hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded-md border border-purple-200 dark:border-purple-500/30 transition-all cursor-pointer"
                >
                  <Eye size={12} />
                  <span>Inspect Dialogue Tree</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 🟢 500 VIP COHORT DIRECTORY */}
      <div className="bg-white dark:bg-[#141B26] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-xl space-y-4">
        {/* Controls Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-purple-600 dark:text-purple-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              500 VIP Member Directory & CISO Oversight
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">({totalTargets} matching targets)</span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Search Input - Clean Icon clearance */}
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search name, code, role, dept..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-8 py-1.5 text-xs bg-slate-50 dark:bg-[#0F141E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-purple-500 w-full sm:w-64"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Risk Filter */}
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0F141E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="ALL">All Risk Levels</option>
              <option value="LOW">Low Risk (Resilience ≥80)</option>
              <option value="MEDIUM">Medium Risk (60-79)</option>
              <option value="HIGH">High Risk (&lt;60)</option>
            </select>
          </div>
        </div>

        {/* Directory Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0F141E] text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">VIP Member & Role</th>
                <th className="py-3 px-3">Tier Designation</th>
                <th className="py-3 px-3">Location / Region</th>
                <th className="py-3 px-3">Resilience Score</th>
                <th className="py-3 px-3">Campaign Track Record</th>
                <th className="py-3 px-3">White-Glove Status</th>
                <th className="py-3 px-4 text-right">CISO Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {targets.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500">
                    No VIP cohort members matched your search or filter criteria.
                  </td>
                </tr>
              ) : (
                targets.map((vip) => (
                  <tr key={vip.id} className="hover:bg-slate-50 dark:hover:bg-[#182130] transition-colors">
                    {/* VIP Member Details */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-white">{vip.name}</span>
                          <span className="text-[10px] font-mono text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 px-1 rounded">
                            {vip.vip_code}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{vip.role}</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{vip.email}</span>
                      </div>
                    </td>

                    {/* Tier */}
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getTierColor(vip.tier)}`}>
                        {formatTier(vip.tier)}
                      </span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {vip.department}
                      </span>
                    </td>

                    {/* Location */}
                    <td className="py-3 px-3">
                      <span className="text-slate-800 dark:text-slate-200 block">{vip.branch}</span>
                      <span className="text-[10px] text-slate-500 font-mono uppercase">{vip.region} Region</span>
                    </td>

                    {/* Resilience Score */}
                    <td className="py-3 px-3">
                      <div className="space-y-1 w-28">
                        <div className="flex justify-between items-center text-[11px]">
                          <span
                            className={`font-bold ${
                              vip.resilience_score >= 80
                                ? "text-emerald-600 dark:text-emerald-400"
                                : vip.resilience_score >= 65
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {vip.resilience_score}%
                          </span>
                          <span className="text-[9px] uppercase tracking-wider text-slate-500">
                            {vip.risk_level}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              vip.resilience_score >= 80
                                ? "bg-emerald-500"
                                : vip.resilience_score >= 65
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${vip.resilience_score}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>

                    {/* Track Record */}
                    <td className="py-3 px-3">
                      <div className="text-[11px] space-y-0.5 font-mono">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 text-[10px]">Tests:</span>
                          <span className="text-slate-800 dark:text-slate-300 font-bold">{vip.simulations_sent}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-rose-600 dark:text-rose-400 text-[10px]">Clicks:</span>
                          <span className={vip.simulations_clicked > 0 ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-500 dark:text-slate-400"}>
                            {vip.simulations_clicked}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 text-[10px] ml-1">Reports:</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">{vip.simulations_reported}</span>
                        </div>
                      </div>
                    </td>

                    {/* White-Glove Status */}
                    <td className="py-3 px-3">
                      {vip.white_glove_status === "CLEARED" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
                          <CheckCircle2 size={11} />
                          <span>CLEARED</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/40 animate-pulse">
                          <Clock size={11} />
                          <span>DEBRIEF DUE</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenSimForVip(vip)}
                          className="p-1.5 text-purple-600 dark:text-purple-400 hover:text-white bg-purple-50 dark:bg-purple-500/10 hover:bg-purple-600 rounded-md border border-purple-200 dark:border-purple-500/30 transition-all cursor-pointer"
                          title="Simulate Targeted AI Phishing Attack"
                        >
                          <Crosshair size={13} />
                        </button>

                        <button
                          onClick={() => handleScheduleDebrief(vip)}
                          className={`p-1.5 rounded-md border transition-all cursor-pointer ${
                            vip.white_glove_status === "DEBRIEF_SCHEDULED"
                              ? "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/20 hover:bg-amber-600 hover:text-white border-amber-300 dark:border-amber-500/40"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-700"
                          }`}
                          title="Conduct / Complete White-Glove CISO Debrief"
                        >
                          <UserCheck size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, totalTargets)} of {totalTargets} VIP Seats
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchTargets(Math.max(page - 1, 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-md bg-slate-100 dark:bg-[#0F141E] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:hover:text-slate-400 cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="font-mono text-slate-700 dark:text-slate-300 px-2">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => fetchTargets(Math.min(page + 1, totalPages))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-md bg-slate-100 dark:bg-[#0F141E] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:hover:text-slate-400 cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 MODAL 1: MULTI-STAGE DIALOGUE TREE INSPECTOR */}
      {selectedDialogueCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-700 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center sticky top-0 bg-white dark:bg-[#141B26] z-10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-lg">
                  <Bot size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-purple-600 dark:text-purple-400 font-bold">
                      {selectedDialogueCampaign.campaign_code}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getTierColor(selectedDialogueCampaign.target_tier)}`}>
                      {formatTier(selectedDialogueCampaign.target_tier)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedDialogueCampaign.title}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedDialogueCampaign(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-5 flex-1">
              {/* Campaign Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-[#0F141E] p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">AI Red Team Engine</span>
                  <span className="font-semibold text-purple-700 dark:text-purple-300">{selectedDialogueCampaign.ai_model}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Attack Vector</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{selectedDialogueCampaign.attack_vector}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Target Tier</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{formatTier(selectedDialogueCampaign.target_tier)}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Difficulty Level</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-300 font-mono">{selectedDialogueCampaign.difficulty_level}</span>
                </div>
              </div>

              {/* Dialogue Stages */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Layers size={14} className="text-purple-600 dark:text-purple-400" />
                  Multi-Stage Conversational Email Progression
                </h4>

                {selectedDialogueCampaign.dialogue_tree && selectedDialogueCampaign.dialogue_tree.length > 0 ? (
                  selectedDialogueCampaign.dialogue_tree.map((stageItem, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-[#0F141E] border border-slate-200 dark:border-slate-800 space-y-3 relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 rounded">
                            Stage {stageItem.stage || idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {stageItem.subject}
                          </span>
                        </div>
                      </div>

                      <div className="text-[11px] space-y-1.5 font-mono text-slate-700 dark:text-slate-300">
                        <div className="text-slate-500 dark:text-slate-400">
                          <span className="text-slate-400">From: </span>
                          <span className="text-rose-600 dark:text-rose-300 font-semibold">{stageItem.sender}</span>
                        </div>
                        <div className="bg-white dark:bg-[#141B26] p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-sans leading-relaxed text-xs">
                          {stageItem.body}
                        </div>
                      </div>

                      {stageItem.attacker_intent && (
                        <div className="flex items-start gap-2 bg-purple-50 dark:bg-purple-500/5 border border-purple-200 dark:border-purple-500/20 p-2.5 rounded-lg text-xs">
                          <Sparkles size={14} className="text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300 tracking-wider block">
                              Red Team AI Intent Analysis
                            </span>
                            <span className="text-slate-700 dark:text-slate-300 text-[11px]">
                              {stageItem.attacker_intent}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No dialogue tree available for this campaign.</p>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedDialogueCampaign(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 MODAL 2: AI SPEAR-PHISHING ATTACK SIMULATOR */}
      {isSimModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-700 rounded-xl max-w-2xl w-full shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-[#141B26]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-lg">
                  <Crosshair size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Generative AI Spear-Phishing Attack Simulator
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Execute an adaptive multi-stage test scenario against designated Enterprise VIP seats
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsSimModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 flex-1">
              {/* Target Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Designated VIP Target (500 Cohort)
                </label>
                <select
                  value={simSelectedVipId}
                  onChange={(e) => setSimSelectedVipId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0F141E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-purple-500 font-sans cursor-pointer"
                >
                  <option value="">Select a VIP Executive...</option>
                  {targets.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vip_code} — {v.name} ({v.role} • {formatTier(v.tier)}) — Resilience: {v.resilience_score}%
                    </option>
                  ))}
                </select>
              </div>

              {/* Scenario Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  AI Spear-Phishing Scenario
                </label>
                <select
                  value={simSelectedCampaignId}
                  onChange={(e) => setSimSelectedCampaignId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-[#0F141E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-purple-500 font-sans cursor-pointer"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.campaign_code} — {c.title} ({c.attack_vector})
                    </option>
                  ))}
                </select>
              </div>

              {/* Complexity Level */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  AI Adaptability & Complexity Level
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimComplexity("LEVEL_4_CONVERSATIONAL")}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                      simComplexity === "LEVEL_4_CONVERSATIONAL"
                        ? "bg-purple-50 dark:bg-purple-500/15 border-purple-500 text-purple-800 dark:text-purple-200 shadow-sm"
                        : "bg-slate-50 dark:bg-[#0F141E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    <span className="font-bold block">Level 4: Conversational</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Multi-stage trust building</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimComplexity("LEVEL_5_ZERO_DAY_ADAPTIVE")}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                      simComplexity === "LEVEL_5_ZERO_DAY_ADAPTIVE"
                        ? "bg-purple-50 dark:bg-purple-500/15 border-purple-500 text-purple-800 dark:text-purple-200 shadow-sm"
                        : "bg-slate-50 dark:bg-[#0F141E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    <span className="font-bold block">Level 5: Zero-Day Adaptive</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">DeepSeek-R1 real-time pivots</span>
                  </button>
                </div>
              </div>

              {/* Simulation In-Progress Animation */}
              {isSimulating && (
                <div className="bg-slate-50 dark:bg-[#0F141E] border border-purple-300 dark:border-purple-500/30 p-4 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 text-xs font-bold">
                    <Sparkles size={14} className="animate-spin" />
                    <span>AI SPEAR-PHISHING ENGINE ACTIVE</span>
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 font-mono">
                    <div className={`flex items-center gap-2 ${simStep >= 1 ? "text-purple-600 dark:text-purple-300 font-semibold" : "text-slate-400 dark:text-slate-600"}`}>
                      <span>{simStep >= 1 ? "✓" : "○"}</span>
                      <span>Phase 1: Synthesizing LinkedIn & executive committee digital footprint...</span>
                    </div>
                    <div className={`flex items-center gap-2 ${simStep >= 2 ? "text-purple-600 dark:text-purple-300 font-semibold" : "text-slate-400 dark:text-slate-600"}`}>
                      <span>{simStep >= 2 ? "✓" : "○"}</span>
                      <span>Phase 2: Generating conversational lure via Gemini Cyber-Recon...</span>
                    </div>
                    <div className={`flex items-center gap-2 ${simStep >= 3 ? "text-purple-600 dark:text-purple-300 font-semibold" : "text-slate-400 dark:text-slate-600"}`}>
                      <span>{simStep >= 3 ? "✓" : "○"}</span>
                      <span>Phase 3: Simulated delivery & evaluating executive response behavior...</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Simulation Result Box */}
              {simResult && (
                <div
                  className={`p-4 rounded-xl border space-y-2.5 ${
                    simResult.compromised
                      ? "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-200"
                      : "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {simResult.compromised ? (
                      <>
                        <XCircle size={18} className="text-rose-600 dark:text-rose-400" />
                        <span>VULNERABILITY DETECTED (STAGE 3 CLICK)</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
                        <span>ATTACK THWARTED & REPORTED</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-sans">
                    {simResult.message}
                  </p>
                  <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-slate-200 dark:border-slate-700/50 text-slate-600 dark:text-slate-300">
                    <span>New Resilience Score:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{simResult.resilience_score}%</span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-300">
                    <span>White-Glove Debrief:</span>
                    <span className="font-bold uppercase tracking-wider">{simResult.white_glove_status}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-white dark:bg-[#141B26]">
              <button
                onClick={() => setIsSimModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={handleRunSimulation}
                disabled={isSimulating}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white rounded-lg shadow-lg shadow-purple-600/20 border border-purple-400/30 disabled:opacity-50 transition-all cursor-pointer"
              >
                <Send size={13} />
                <span>{isSimulating ? "Simulating..." : "Execute Simulation"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
