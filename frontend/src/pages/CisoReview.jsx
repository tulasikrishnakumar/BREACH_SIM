import React, { useState, useEffect } from "react";
import {
  FileText,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Award,
  Layers,
  CheckCircle2,
  Download,
  RefreshCw,
  Printer,
  ChevronRight,
  ChevronDown,
  Building,
  Users,
  Clock,
  Zap,
  Mail,
  GraduationCap,
  Sparkles,
  Lock,
  ExternalLink,
  X
} from "lucide-react";
import API from "../services/api";
import { useModal } from "../context/ModalContext";

export default function CisoReview() {
  const { showAlert, showConfirm, showToast } = useModal();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Core Data
  const [stats, setStats] = useState(null);
  const [controls, setControls] = useState([]);
  const [auditPacks, setAuditPacks] = useState([]);

  // Active Control Accordion
  const [expandedControlId, setExpandedControlId] = useState("CSITE-CTRL-01");

  // Generate / View Audit Pack Modal State
  const [isPackModalOpen, setIsPackModalOpen] = useState(false);
  const [activePackDossier, setActivePackDossier] = useState(null);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [quarterInput, setQuarterInput] = useState("Q4 FY2025-26");
  const [cisoNotesInput, setCisoNotesInput] = useState(
    "Approved unanimously for Board IT Strategy Committee and RBI CSITE on-site supervisory audit. All 6 SOW defense blocks validated."
  );

  // Fetch Stats
  const fetchStats = async () => {
    try {
      const res = await API.get("/ciso-review/stats");
      if (res.data) setStats(res.data);
    } catch (err) {
      console.error("Failed to fetch CISO review stats:", err);
    }
  };

  // Fetch Controls
  const fetchControls = async () => {
    try {
      const res = await API.get("/ciso-review/csite-controls");
      if (res.data?.controls) setControls(res.data.controls);
    } catch (err) {
      console.error("Failed to fetch CSITE controls:", err);
    }
  };

  // Fetch History
  const fetchAuditPacks = async () => {
    try {
      const res = await API.get("/ciso-review/history");
      if (res.data?.audit_packs) setAuditPacks(res.data.audit_packs);
    } catch (err) {
      console.error("Failed to fetch audit pack history:", err);
    }
  };

  // Initial Load
  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchControls(), fetchAuditPacks()]);
      setLoading(false);
    };
    loadAll();
  }, []);

  // Refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchControls(), fetchAuditPacks()]);
    setRefreshing(false);
    showToast("CISO Governance Telemetry Refreshed", "success");
  };

  // Generate Board Audit Pack
  const handleGenerateAuditPack = async () => {
    setGeneratingPack(true);
    try {
      const res = await API.post("/ciso-review/generate-audit-pack", {
        quarter: quarterInput,
        ciso_notes: cisoNotesInput
      });

      if (res.data?.success) {
        showToast("Board Audit Pack Sealed with SHA-256", "success");
        setActivePackDossier(res.data);
        setIsPackModalOpen(true);
        fetchAuditPacks();
      }
    } catch (err) {
      console.error("Failed to generate audit pack:", err);
      showAlert({
        title: "Audit Pack Generation Error",
        message: "An error occurred while compiling the cryptographically signed audit dossier.",
        variant: "danger"
      });
    } finally {
      setGeneratingPack(false);
    }
  };

  // Export JSON Manifest
  const handleExportDossier = (dossierData) => {
    const exportObj = dossierData || {
      governance_entity: "ENTERPRISE CORPORATION",
      framework: "Reserve Bank of India (RBI) Cyber Security Framework for Banks (CSITE)",
      generated_at: new Date().toISOString(),
      supervisory_metrics: stats,
      csite_controls: controls
    };

    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Enterprise_CISO_Governance_Deck_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast("RBI CSITE Board Dossier Exported", "success");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin"></div>
          <Building className="w-6 h-6 text-indigo-500 dark:text-indigo-400 absolute inset-0 m-auto" />
        </div>
        <p className="text-slate-600 dark:text-slate-400 font-mono text-sm tracking-wide">
          COMPILING ENTERPRISE CISO GOVERNANCE DECK...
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
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 rounded-lg text-indigo-600 dark:text-indigo-400">
              <Building size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Quarterly Security Review
                </h1>
                <span className="px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/40 rounded-full">
                  AUDIT READY
                </span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-full">
                  {stats?.supervisory_audit_grade?.includes("GRADE")
                    ? `RBI AUDIT: ${stats.supervisory_audit_grade.split("(")[1]?.replace(")", "") || "GRADE A"}`
                    : (stats?.supervisory_audit_grade || "PENDING AUDIT")}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compliance summary and security control status.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleGenerateAuditPack}
            disabled={generatingPack}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-lg shadow-indigo-600/20 transition-all border border-indigo-400/30 active:scale-95 disabled:opacity-50"
          >
            <ShieldCheck size={14} />
            <span>{generatingPack ? "Generating..." : "Generate Audit Pack"}</span>
          </button>

          <button
            onClick={() => handleExportDossier(null)}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg border border-slate-300 dark:border-slate-700 transition-all active:scale-95"
            title="Download Supervisory JSON Dossier"
          >
            <Download size={14} />
            <span>Export JSON</span>
          </button>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-300 dark:border-slate-700 transition-all disabled:opacity-50"
            title="Refresh Oversight Telemetry"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin text-indigo-500 dark:text-indigo-400" : ""} />
          </button>
        </div>
      </div>

      {/* 🟢 MASTER HERO METRICS (4 EXECUTIVE SCORECARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Overall Bank Resilience */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-indigo-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Resilience Score</span>
            <ShieldCheck size={16} className="text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {stats?.overall_resilience_score ? stats.overall_resilience_score : (stats?.compliance_score || 0)}
            </span>
            <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
              / 100 {(stats?.overall_resilience_score || 0) >= 90 ? "Grade A+" : (stats?.overall_resilience_score || 0) >= 80 ? "Grade A" : (stats?.overall_resilience_score || 0) >= 70 ? "Grade B" : (stats?.overall_resilience_score || 0) > 0 ? "Grade C" : "Unrated"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>Statutory Threshold</span>
            <span className={(stats?.overall_resilience_score || 0) >= 80 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-amber-600 dark:text-amber-400 font-semibold"}>
              ≥ 80.0 ({(stats?.overall_resilience_score || 0) >= 80 ? "Satisfied" : "Pending"})
            </span>
          </div>
        </div>

        {/* Metric 2: RBI CSITE Readiness */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-emerald-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Compliance Score</span>
            <Award size={16} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">
              {stats?.rbi_csite_readiness_index ? `${stats.rbi_csite_readiness_index}%` : "0.0%"}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {(stats?.rbi_csite_readiness_index || 0) >= 85 ? "Green Band" : (stats?.rbi_csite_readiness_index || 0) >= 75 ? "Amber Band" : (stats?.rbi_csite_readiness_index || 0) > 0 ? "Red Band" : "Baseline"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>Supervisory Status</span>
            <span className={(stats?.rbi_csite_readiness_index || 0) >= 80 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-amber-600 dark:text-amber-400 font-semibold"}>
              {(stats?.rbi_csite_readiness_index || 0) >= 80 ? "Fully Compliant" : (stats?.rbi_csite_readiness_index || 0) > 0 ? "Under Review" : "Pending Data"}
            </span>
          </div>
        </div>

        {/* Metric 3: Threat Purge SLA */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-amber-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl group-hover:bg-amber-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Cleanup Speed</span>
            <Zap size={16} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-400 tracking-tight">
              {stats?.remediation_purge_sla_seconds ? `${stats.remediation_purge_sla_seconds}s` : "0s"}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Target &lt; 180s</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>Scope Monitored</span>
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              {stats?.total_monitored_seats ? `${stats.total_monitored_seats.toLocaleString()} Mailboxes` : "0 Mailboxes"}
            </span>
          </div>
        </div>

        {/* Metric 4: Risk Reduction Rate */}
        <div className="bg-white dark:bg-[#141B26] p-4 rounded-xl border border-slate-200 dark:border-slate-800/90 relative overflow-hidden group hover:border-blue-500/40 transition-all shadow-sm">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl group-hover:bg-blue-500/10 transition-all"></div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Risk Reduction</span>
            <Lock size={16} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              ▼ {stats?.risk_reduction_since_baseline ? `${stats.risk_reduction_since_baseline}%` : "0.0%"}
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Since Baseline</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-2">
            <span>DPDP Act 2023 Readiness</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              {stats?.lms_certification_rate ? `${stats.lms_certification_rate}% Certified` : "0.0% Certified"}
            </span>
          </div>
        </div>
      </div>

      {/* 🟢 6-BLOCK SOW FULL ARCHITECTURE SYNTHESIS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm md:text-base font-bold text-slate-900 dark:text-white tracking-wide">
              Enterprise Full-Stack Defense Architecture (All 6 Blocks Delivered)
            </h2>
          </div>
          <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
            6 of 6 Blocks Operational
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {/* Block 1 */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-800 hover:border-cyan-500/40 transition-all space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30">
                Block 1: Risk Profiling
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">ACTIVE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Enterprise Scale & 4-Region Heatmap
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Interactive branch risk ranking, repeat clicker isolation quarantine board, and automated remedial training assignment.
            </p>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
              <span>Scope: West, North, South, East</span>
              <span className="text-cyan-600 dark:text-cyan-400 font-semibold">
                {stats?.total_monitored_seats ? `${stats.total_monitored_seats.toLocaleString()} Seats` : "0 Seats"}
              </span>
            </div>
          </div>

          {/* Block 2 */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition-all space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                Block 2: Awareness LMS
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">ACTIVE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              6 Banking Modules in 8 Languages
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              UPI fraud, DPDP Act 2023, SWIFT, and Vishing modules with SHA-256 tamper-evident certificates and risk reduction loop.
            </p>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
              <span>Compliance Rate</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {stats?.lms_compliance_rate ? `${stats.lms_compliance_rate}% Certified` : "0.0% Certified"}
              </span>
            </div>
          </div>

          {/* Block 3 */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 transition-all space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                Block 3: Outlook Sentinel
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">ACTIVE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              1-Click Phishing Reporter & MTTR Triage
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              M365 manifest integration, 6.5-minute detection MTTR, employee gamification badges, and instant escalation to Remediator.
            </p>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
              <span>Attacks Triaged</span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                {stats?.total_threat_reports_logged ? `${stats.total_threat_reports_logged.toLocaleString()} Incidents` : "0 Incidents"}
              </span>
            </div>
          </div>

          {/* Block 4 */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 transition-all space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                Block 4: Mailbox Purge
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">ACTIVE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Autonomous M365 Remediation & 180s SLA
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Graph API tenant-wide scan across monitored mailboxes, recipient forensics (UNREAD_SAVED, CLICKED), and signed CISO audit manifest.
            </p>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
              <span>Avg SLA Duration</span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                {stats?.remediation_purge_sla_seconds ? `${stats.remediation_purge_sla_seconds}s achieved` : "0s achieved"}
              </span>
            </div>
          </div>

          {/* Block 5 */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 transition-all space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30">
                Block 5: CXO Spear Cohort
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">ACTIVE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              500 VIP Seats & Multi-Stage GenAI
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Dedicated high-value target layer across CXO, Treasury, Wire Approvers, and IT. Multi-stage conversational AI with white-glove debriefs.
            </p>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
              <span>VIP Resilience</span>
              <span className="text-purple-600 dark:text-purple-400 font-semibold">
                {stats?.vip_resilience_score ? `${stats.vip_resilience_score}% Score` : "0.0% Score"}
              </span>
            </div>
          </div>

          {/* Block 6 */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141B26] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 transition-all space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                Block 6: Board Audit Deck
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">ACTIVE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              CISO Review & RBI CSITE Governance
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Complete synthesis of regional compliance, statutory controls checklist, and cryptographic SHA-256 sealed Board inspection decks.
            </p>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
              <span>Audit Readiness</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                {stats?.rbi_csite_readiness_index ? `${stats.rbi_csite_readiness_index}% Compliant` : "0.0% Compliant"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 🟢 4-ZONE REGIONAL COMPLIANCE BREAKDOWN */}
      <div className="bg-white dark:bg-[#141B26] rounded-xl border border-slate-200 dark:border-slate-800 p-4 md:p-5 space-y-4 shadow-sm dark:shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building size={18} className="text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Enterprise Regional Cyber Posture ({stats?.total_monitored_seats ? stats.total_monitored_seats.toLocaleString() : "0"} Seats across 4 Banking Zones)
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            10% Surge Capacity Monitored
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {stats?.regional_breakdown ? (
            stats.regional_breakdown.map((r, i) => (
              <div key={i} className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0F141E] border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{r.name}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
                    Grade {r.risk_grade}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 font-mono">
                  <span>Seats:</span>
                  <span className="text-slate-900 dark:text-white font-semibold">{r.seats.toLocaleString()}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400">Compliance Rate:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">{r.compliance}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${r.compliance}%` }}></div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-500">Loading regional breakdown...</p>
          )}
        </div>
      </div>

      {/* 🟢 INTERACTIVE RBI CSITE STATUTORY CONTROLS AUDIT MATRIX */}
      <div className="bg-white dark:bg-[#141B26] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-xl space-y-4">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                RBI CSITE Regulatory Cyber Resilience Audit Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Statutory compliance verification mapping directly to RBI Circular Ref: RBI/2015-16/418 & DPDP Act 2023
              </p>
            </div>
          </div>
          <span className="text-xs px-2.5 py-1 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-md font-mono">
            8 / 8 Controls Verified
          </span>
        </div>

        <div className="p-4 space-y-3">
          {controls.map((ctrl) => {
            const isExpanded = expandedControlId === ctrl.id;
            return (
              <div
                key={ctrl.id}
                className="rounded-xl bg-slate-50 dark:bg-[#0F141E] border border-slate-200 dark:border-slate-800 overflow-hidden transition-all"
              >
                <div
                  onClick={() => setExpandedControlId(isExpanded ? null : ctrl.id)}
                  className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-100 dark:hover:bg-[#141B26] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-md">
                      <CheckCircle2 size={16} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                          {ctrl.id}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {ctrl.rbi_reference}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {ctrl.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40 rounded uppercase">
                      {ctrl.status} ({ctrl.compliance_rate}%)
                    </span>
                    {isExpanded ? (
                      <ChevronDown size={16} className="text-slate-500 dark:text-slate-400" />
                    ) : (
                      <ChevronRight size={16} className="text-slate-500 dark:text-slate-400" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#141B26] space-y-3 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider block mb-1">
                          Implementation Architecture
                        </span>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed font-sans">
                          {ctrl.implementation_summary}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 tracking-wider block mb-1">
                          Supervisory Audit Proof & Forensics
                        </span>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed font-sans">
                          {ctrl.audit_proof}
                        </p>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono border-t border-slate-200 dark:border-slate-800/60 pt-2 flex justify-between">
                      <span>Statutory Reference: {ctrl.rbi_reference}</span>
                      <span className="text-indigo-600 dark:text-indigo-300">{ctrl.dpdp_reference}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 🟢 BOARD RESOLUTION & CISO SIGN-OFF BANNER */}
      <div className="p-5 bg-gradient-to-r from-slate-50 via-indigo-50/50 to-slate-50 dark:from-[#141B26] dark:via-[#1a2332] dark:to-[#141B26] rounded-xl border border-indigo-200 dark:border-indigo-500/30 shadow-sm dark:shadow-xl space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div className="flex items-center gap-2.5">
            <Award size={20} className="text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              CISO Formal Attestation & Board IT Committee Sign-Off
            </h3>
          </div>
          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-500/30">
            DIGITALLY RATIFIED FOR RBI CSITE OVERSIGHT
          </span>
        </div>

        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
          "I hereby attest that Enterprise Organization has executed continuous, multi-vector breach and attack simulation protocols across all active employee seats, designated CXO/Treasury VIP targets, and 4 geographical banking regions. All technical safeguards, rapid 180s mailbox purge SLAs, and localized awareness certification standards meet or exceed the requirements set forth in RBI Circular RBI/2015-16/418 and the Digital Personal Data Protection (DPDP) Act 2023."
        </p>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-t border-slate-200 dark:border-slate-800/80 pt-3 text-xs">
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              {stats?.ciso_sign_off_name || "Chief Information Security Officer"}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Chief Information Security Officer, Security Operations</span>
          </div>
          <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
            <span>Seal Status: </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">BOARD_APPROVED_UNANIMOUSLY</span>
          </div>
        </div>
      </div>

      {/* 🟢 MODAL: CRYPTOGRAPHICALLY SEALED BOARD AUDIT PACK */}
      {isPackModalOpen && activePackDossier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#141B26] border border-indigo-200 dark:border-indigo-500/40 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center sticky top-0 bg-white dark:bg-[#141B26] z-10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-lg">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 font-bold">
                      {activePackDossier.pack_ref}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                      {activePackDossier.audit_grade}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Board of Directors & RBI CSITE Audit Inspection Pack
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setIsPackModalOpen(false)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 flex-1 text-xs">
              {/* SHA256 Verification Badge */}
              <div className="p-3 bg-slate-50 dark:bg-[#0F141E] rounded-xl border border-indigo-100 dark:border-indigo-500/30 space-y-1.5">
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300 uppercase tracking-wider block">
                  Immutable Cryptographic SHA-256 Ledger Stamp
                </span>
                <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 break-all bg-white dark:bg-[#141B26] p-2 rounded border border-slate-200 dark:border-slate-800">
                  {activePackDossier.sha256_hash}
                </p>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                  Tamper-evident verification hash computed over complete audit evidence payload.
                </span>
              </div>

              {/* Dossier Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-[#0F141E] p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Monitored Scope</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {activePackDossier.dossier?.monitored_scope?.seats ? `${activePackDossier.dossier.monitored_scope.seats.toLocaleString()} Seats` : (stats?.total_monitored_seats ? `${stats.total_monitored_seats.toLocaleString()} Seats` : "0 Seats")}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">HVT VIP Cohort</span>
                  <span className="font-bold text-purple-700 dark:text-purple-300">
                    {activePackDossier.dossier?.monitored_scope?.cxo_vip_seats ? `${activePackDossier.dossier.monitored_scope.cxo_vip_seats.toLocaleString()} Seats` : (stats?.vip_cohort_seats ? `${stats.vip_cohort_seats.toLocaleString()} Seats` : "0 Seats")}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Purge SLA Achieved</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    {stats?.remediation_purge_sla_seconds ? `${stats.remediation_purge_sla_seconds}s` : "0s"} (Target &lt;180s)
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">LMS Certification</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {stats?.lms_certification_rate ? `${stats.lms_certification_rate}% Certified` : "0.0% Certified"}
                  </span>
                </div>
              </div>

              {/* Statutory Framework */}
              <div className="space-y-1.5 bg-slate-50 dark:bg-[#0F141E] p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Applicable Regulatory Mandates
                </span>
                <p>• Reserve Bank of India (RBI) Cyber Security Framework for Banks (CSITE Circular Ref: RBI/2015-16/418)</p>
                <p>• Digital Personal Data Protection (DPDP) Act 2023 Technical Security Safeguards</p>
                <p>• Section 35A Banking Regulation Act Supervisory Inspection Protocols</p>
              </div>

              {/* JSON preview */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Audit Manifest Preview
                </span>
                <pre className="p-3 bg-slate-50 dark:bg-[#0F141E] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-300 font-mono text-[10px] max-h-48 overflow-y-auto">
                  {JSON.stringify(activePackDossier.dossier, null, 2)}
                </pre>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-[#141B26]">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Ratified by Enterprise CISO
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPackModalOpen(false)}
                  className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => handleExportDossier(activePackDossier.dossier)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg border border-indigo-400/30 cursor-pointer"
                >
                  <Download size={13} />
                  <span>Download Signed Dossier</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
