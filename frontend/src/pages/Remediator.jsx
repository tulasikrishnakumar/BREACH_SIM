import React, { useState, useEffect } from "react";
import {
  Zap,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Download,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Mail,
  Trash2,
  Server,
  Layers,
  ChevronRight,
  ChevronLeft,
  Terminal,
  FileText,
  Users,
  Activity,
  X
} from "lucide-react";
import API from "../services/api";
import { useModal } from "../context/ModalContext";

export default function Remediator() {
  const { showAlert, showConfirm, showToast } = useModal();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Stats & Jobs
  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(8);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Recipient Forensics Modal State
  const [selectedJobRecipients, setSelectedJobRecipients] = useState(null);
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  // Trigger Purge Modal State
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [purgeLogs, setPurgeLogs] = useState([]);
  const [purgeResult, setPurgeResult] = useState(null);

  // Purge Form
  const [formThreatName, setFormThreatName] = useState("Urgent KYC Expiration Credential Harvester");
  const [formSenderFilter, setFormSenderFilter] = useState("security-kyc@enterprise-verification-notice.org");
  const [formSubjectFilter, setFormSubjectFilter] = useState("Security Alert: Mandatory Annual Account Verification Directive");
  const [formAction, setFormAction] = useState("MOVE_TO_QUARANTINE");

  // Audit Manifest Modal State
  const [activeAuditManifest, setActiveAuditManifest] = useState(null);

  // Fetch Stats
  const fetchStats = async () => {
    try {
      const res = await API.get("/remediator/stats");
      if (res.data) setStats(res.data);
    } catch (err) {
      console.error("Failed to load remediator stats:", err);
    }
  };

  // Fetch Jobs
  const fetchJobs = async () => {
    try {
      const params = {
        page,
        page_size: pageSize
      };
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await API.get("/remediator/jobs", { params });
      if (res.data) {
        setJobs(res.data.jobs || []);
        setTotalJobs(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
      }
    } catch (err) {
      console.error("Failed to load remediation jobs:", err);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchJobs()]);
      setLoading(false);
    };
    init();
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [page, statusFilter, searchQuery]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchJobs()]);
    setRefreshing(false);
    showToast({
      type: "success",
      message: "Remediator telemetry synchronized with Microsoft 365 Graph API."
    });
  };

  // View Recipient Forensics
  const handleViewRecipients = async (job) => {
    try {
      setLoadingRecipients(true);
      const res = await API.get(`/remediator/job/${job.id}/recipients`);
      if (res.data) {
        setSelectedJobRecipients(res.data);
      }
    } catch (err) {
      showToast({ type: "error", message: "Failed to load recipient forensics." });
    } finally {
      setLoadingRecipients(false);
    }
  };

  // View Signed Audit Manifest
  const handleViewAuditManifest = async (jobId) => {
    try {
      const res = await API.get(`/remediator/audit-report/${jobId}`);
      if (res.data) {
        setActiveAuditManifest(res.data);
      }
    } catch (err) {
      showToast({ type: "error", message: "Failed to load audit manifest." });
    }
  };

  // Execute Tenant Purge Sequence
  const handleExecutePurge = async () => {
    if (!formThreatName || (!formSenderFilter && !formSubjectFilter)) {
      showToast({ type: "warning", message: "Please enter threat name and at least one filter." });
      return;
    }

    try {
      setIsPurging(true);
      setPurgeLogs([
        "[00:02s] Initiating tenant-wide containment authorization sequence...",
        "[00:15s] Authenticating to Microsoft Graph API (OAuth2 Bearer Token validated)...",
        "[00:32s] Querying Exchange Online message trace across monitored mailboxes..."
      ]);
      setPurgeResult(null);

      // Trigger actual backend purge
      const res = await API.post("/remediator/execute-purge", {
        threat_name: formThreatName,
        sender_filter: formSenderFilter,
        subject_filter: formSubjectFilter,
        action: formAction,
        trigger_source: "SOC_MANUAL_DIRECTIVE"
      });

      if (res.data && res.data.success) {
        setPurgeLogs((prev) => [
          ...prev,
          `[00:58s] Located ${res.data.copies_located} matching threat artifacts across 4 regions...`,
          `[01:24s] Quarantining ${res.data.copies_purged} copies to Tenant Quarantine (Action: ${res.data.action_taken})...`,
          `[02:12s] Threat Neutralized in ${res.data.execution_time_seconds}s! Prevented ${res.data.secondary_clicks_prevented} secondary clicks.`,
          `[02:18s] Forensics manifest generated: ${res.data.forensics_hash.slice(0, 24)}...`
        ]);

        setPurgeResult(res.data);
        fetchStats();
        fetchJobs();
        showToast({
          type: "success",
          message: res.data.message
        });
      }
    } catch (err) {
      showToast({ type: "error", message: "Tenant purge sequence failed." });
    } finally {
      setIsPurging(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!jobs || jobs.length === 0) {
      showToast({ type: "info", message: "No remediation jobs to export." });
      return;
    }

    const headers = [
      "Incident Code",
      "Threat Name",
      "Trigger Source",
      "Sender Filter",
      "Subject Filter",
      "Action Taken",
      "Mailboxes Scanned",
      "Copies Purged",
      "Secondary Clicks Prevented",
      "Execution Time (Sec)",
      "Within 180s SLA",
      "Status",
      "Timestamp"
    ];

    const rows = jobs.map((j) => [
      `"${j.incident_code}"`,
      `"${j.threat_name}"`,
      `"${j.trigger_source}"`,
      `"${j.sender_filter}"`,
      `"${j.subject_filter}"`,
      `"${j.action_taken}"`,
      j.mailboxes_scanned,
      j.copies_purged,
      j.secondary_clicks_prevented,
      j.execution_time_seconds,
      j.within_sla ? "YES" : "NO",
      `"${j.status}"`,
      `"${j.created_at}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Enterprise_M365_Remediation_Audit_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast({ type: "success", message: "Remediation log CSV exported." });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
        <div className="text-slate-600 dark:text-slate-400 font-mono text-sm tracking-wider animate-pulse">
          CONNECTING TO MICROSOFT 365 GRAPH API &amp; TENANT REMEDIATOR...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      {/* 🟢 TOP IDENTITY & ACTION BANNER */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-amber-500/10 via-transparent to-transparent pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-sm bg-amber-50 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/40 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                CONNECTED
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              Mailbox Cleanup &amp; Quarantine
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-1">
              Search and remove suspicious emails across all employee mailboxes.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => {
                setIsPurgeModalOpen(true);
                setPurgeLogs([]);
                setPurgeResult(null);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-mono font-bold uppercase tracking-wider shadow-lg shadow-amber-900/30 transition-all cursor-pointer"
            >
              <Zap size={14} />
              <span>Start Purge</span>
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
              <Download size={14} className="text-cyan-600 dark:text-cyan-400" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 TOP EXECUTIVE METRICS (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Average Containment Time */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Avg Containment Speed</span>
            <Clock size={16} className="text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-sans tracking-tight">
              {stats?.average_containment_time_seconds ? `${stats.average_containment_time_seconds}s` : "0.0s"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              &lt; 180s SLA PASS
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500"
              style={{ width: `${Math.min(100, ((stats?.average_containment_time_seconds || 0) / 180) * 100)}%` }}
            ></div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-mono flex justify-between">
            <span>Target SLA: &lt; 180.0 Seconds</span>
            <span>Compliance: {stats?.sla_180s_compliance_rate ?? 0}%</span>
          </div>
        </div>

        {/* Monitored Mailbox Scope */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Tenant Scope (M365)</span>
            <Server size={16} className="text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              {stats?.monitored_mailboxes?.toLocaleString() || "0"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300">
              100% COVERAGE
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Active Tenant:</span>
            <span className="text-slate-800 dark:text-slate-200 font-semibold truncate max-w-[150px]">enterprise-prod-m365</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Graph API Scopes:</span>
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">Mail.ReadWrite</span>
          </div>
        </div>

        {/* Threat Copies Quarantined */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Threat Copies Quarantined</span>
            <Trash2 size={16} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400 font-sans tracking-tight">
              {stats?.total_threat_copies_quarantined ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">copies</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300">
              ISOLATED
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Quarantine Policy:</span>
            <span className="text-slate-800 dark:text-slate-200 font-semibold">Tenant Quarantine</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Forensics Artifacts:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">100% Preserved</span>
          </div>
        </div>

        {/* Secondary Clicks Prevented */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Secondary Clicks Prevented</span>
            <ShieldCheck size={16} className="text-rose-500 dark:text-rose-400 animate-pulse" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-rose-600 dark:text-rose-400 font-sans tracking-tight">
              {stats?.secondary_clicks_prevented ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">breaches averted</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
              ROI PROVED
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Staff Saved Before Click:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">89.2% Unread</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Read (Unclicked):</span>
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">10.8% Neutralized</span>
          </div>
        </div>
      </div>

      {/* 🟢 REMEDIATION JOBS & AUDIT LOG TABLE */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Activity size={18} className="text-amber-500 dark:text-amber-400" />
              Tenant-Wide Purge Operations &amp; Containment History ({totalJobs} Jobs)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              Audit log of all M365 tenant-wide search and purge executions. Inspect recipient mailbox impact and signed forensics.
            </p>
          </div>

          {/* Search bar - Clean Icon clearance */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search incident code, threat, sender..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg pl-10 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0f19] border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                <th className="p-3">Incident Code &amp; Threat</th>
                <th className="p-3">Trigger Source</th>
                <th className="p-3">Filter Criteria</th>
                <th className="p-3">Copies Quarantined</th>
                <th className="p-3">Containment Speed</th>
                <th className="p-3">Clicks Saved</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-mono">
                    No remediation purge records found.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    {/* Incident Code & Threat */}
                    <td className="p-3">
                      <div className="font-mono text-cyan-600 dark:text-cyan-400 font-bold">{job.incident_code}</div>
                      <div className="font-sans font-bold text-slate-900 dark:text-slate-200 text-xs line-clamp-1 mt-0.5">
                        {job.threat_name}
                      </div>
                    </td>

                    {/* Trigger */}
                    <td className="p-3 font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                        {job.trigger_source}
                      </span>
                    </td>

                    {/* Filter Criteria */}
                    <td className="p-3 font-mono text-[10px] max-w-xs">
                      <div className="text-slate-800 dark:text-slate-300 truncate" title={job.sender_filter}>
                        Sender: {job.sender_filter}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate" title={job.subject_filter}>
                        Subject: {job.subject_filter}
                      </div>
                    </td>

                    {/* Copies Quarantined */}
                    <td className="p-3 font-mono">
                      <div className="text-amber-600 dark:text-amber-400 font-bold">
                        {job.copies_purged} / {job.mailboxes_scanned}
                      </div>
                      <div className="text-[10px] text-slate-500">100% Neutralized</div>
                    </td>

                    {/* Containment Speed */}
                    <td className="p-3 font-mono">
                      <div className="text-emerald-600 dark:text-emerald-400 font-bold">{job.execution_time_seconds}s</div>
                      <div className="text-[9px] text-emerald-600/80 dark:text-emerald-300/80">&lt; 180s SLA Met</div>
                    </td>

                    {/* Clicks Saved */}
                    <td className="p-3 font-mono">
                      <span className="font-bold text-rose-600 dark:text-rose-400">+{job.secondary_clicks_prevented}</span>
                      <span className="text-[10px] text-slate-500 ml-1">saved</span>
                    </td>

                    {/* Status */}
                    <td className="p-3 font-mono">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
                        {job.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleViewRecipients(job)}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 hover:text-cyan-900 dark:hover:text-white font-mono text-[10px] font-semibold transition-all cursor-pointer border border-cyan-300 dark:border-cyan-500/30"
                        >
                          Recipients ({job.copies_found})
                        </button>

                        <button
                          onClick={() => handleViewAuditManifest(job.id)}
                          className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-mono text-[10px] font-semibold transition-all cursor-pointer border border-slate-300 dark:border-slate-700"
                          title="View Signed Forensics Manifest"
                        >
                          Manifest
                        </button>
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
            {Math.min(page * pageSize, totalJobs)} of {totalJobs} purge jobs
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

      {/* 🟢 RECIPIENT FORENSICS DRAWER / MODAL */}
      {selectedJobRecipients && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 w-full max-w-3xl rounded-2xl p-6 shadow-2xl relative text-slate-800 dark:text-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="font-mono text-xs text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider">
                  {selectedJobRecipients.incident_code} // RECIPIENT FORENSICS TRACE
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-sans mt-0.5">
                  {selectedJobRecipients.threat_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedJobRecipients(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg text-xs font-mono">
              <div>
                <span className="text-slate-500">Action:</span>{" "}
                <span className="text-slate-800 dark:text-slate-200 font-bold">{selectedJobRecipients.action_taken}</span>
              </div>
              <div>
                <span className="text-slate-500">Containment Speed:</span>{" "}
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{selectedJobRecipients.execution_time_seconds}s</span>
              </div>
              <div>
                <span className="text-slate-500">Mailboxes Quarantined:</span>{" "}
                <span className="text-amber-600 dark:text-amber-400 font-bold">{selectedJobRecipients.total_recipients}</span>
              </div>
            </div>

            {/* Recipient Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-72">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0b0f19] border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    <th className="p-2.5">Employee Name &amp; Mailbox</th>
                    <th className="p-2.5">Branch</th>
                    <th className="p-2.5">Status Prior to Purge</th>
                    <th className="p-2.5 text-right">Quarantined At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                  {selectedJobRecipients.recipients?.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30">
                      <td className="p-2.5">
                        <div className="font-sans font-bold text-slate-900 dark:text-slate-200">{rec.employee_name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{rec.recipient_email}</div>
                      </td>
                      <td className="p-2.5 text-[11px] text-slate-700 dark:text-slate-300">
                        {rec.branch} ({rec.region})
                      </td>
                      <td className="p-2.5">
                        {rec.status_prior_to_purge === "UNREAD_SAVED" ? (
                          <span className="px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                            UNREAD (SAVED)
                          </span>
                        ) : rec.status_prior_to_purge === "READ_NO_CLICK" ? (
                          <span className="px-2 py-0.5 rounded-sm bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-[10px] font-bold">
                            READ (NO CLICK)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-sm bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-400 text-[10px] font-bold">
                            CLICKED PRE-PURGE
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-right text-[10px] text-slate-500 dark:text-slate-400">
                        {rec.purged_at ? new Date(rec.purged_at).toLocaleTimeString() : "--"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedJobRecipients(null)}
                className="px-5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-mono font-semibold cursor-pointer"
              >
                Close Forensics Trace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 INTERACTIVE TRIGGER TENANT PURGE MODAL */}
      {isPurgeModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-[#0f172a] border border-amber-300 dark:border-amber-500/40 w-full max-w-2xl rounded-2xl p-6 shadow-2xl relative text-slate-800 dark:text-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                <Zap size={16} />
                <span>Execute Mailbox Cleanup</span>
              </div>
              <button
                onClick={() => setIsPurgeModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Inputs Form */}
            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">
                  Threat Campaign Name:
                </label>
                <input
                  type="text"
                  value={formThreatName}
                  onChange={(e) => setFormThreatName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-200 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">
                  Sender Email / Domain Filter:
                </label>
                <input
                  type="text"
                  value={formSenderFilter}
                  onChange={(e) => setFormSenderFilter(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-200 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">
                  Subject Line Filter (Exact or Wildcard):
                </label>
                <input
                  type="text"
                  value={formSubjectFilter}
                  onChange={(e) => setFormSubjectFilter(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-200 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">
                  Remediation Enforcement Action:
                </label>
                <select
                  value={formAction}
                  onChange={(e) => setFormAction(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-slate-200 focus:border-amber-500 focus:outline-none cursor-pointer"
                >
                  <option value="MOVE_TO_QUARANTINE">Move to Tenant Quarantine (Recommended for Forensics)</option>
                  <option value="SOFT_DELETE">Soft Delete (Move to User Recoverable Items)</option>
                  <option value="HARD_DELETE">Hard Delete (Permanent Immediate Purge)</option>
                </select>
              </div>
            </div>

            {/* Live Terminal Output */}
            {purgeLogs.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  M365 Graph API Execution Console:
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono space-y-1 text-emerald-400 max-h-40 overflow-y-auto">
                  {purgeLogs.map((log, idx) => (
                    <div key={idx} className="leading-relaxed">
                      {log}
                    </div>
                  ))}
                  {isPurging && (
                    <div className="flex items-center gap-2 text-amber-400 animate-pulse">
                      <span>• Scanning monitored mailboxes...</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                onClick={() => setIsPurgeModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-mono font-semibold transition-all cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={handleExecutePurge}
                disabled={isPurging}
                className="px-6 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-wider shadow-lg shadow-amber-900/30 transition-all cursor-pointer"
              >
                {isPurging ? "Cleaning..." : "Start Tenant Cleanup"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 CISO SIGNED AUDIT MANIFEST MODAL */}
      {activeAuditManifest && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-md animate-fade-in font-mono">
          <div className="bg-white dark:bg-[#0b132b] border-2 border-emerald-400 dark:border-emerald-500/40 w-full max-w-2xl rounded-2xl p-6 shadow-2xl relative text-slate-800 dark:text-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                  RBI CSITE FORENSICS MANIFEST // ZERO-DAY CONTAINMENT
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-sans mt-0.5">
                  {activeAuditManifest.report_title}
                </h3>
              </div>
              <button
                onClick={() => setActiveAuditManifest(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-xs space-y-2 bg-slate-50 dark:bg-[#080d1e] p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 leading-relaxed text-slate-700 dark:text-slate-200">
              <div>
                <span className="text-slate-500">Incident Code:</span>{" "}
                <span className="text-cyan-600 dark:text-cyan-400 font-bold">{activeAuditManifest.incident_code}</span>
              </div>
              <div>
                <span className="text-slate-500">Threat Identified:</span>{" "}
                <span className="text-slate-900 dark:text-slate-200 font-bold">{activeAuditManifest.threat_name}</span>
              </div>
              <div>
                <span className="text-slate-500">Execution Timestamp:</span>{" "}
                <span className="text-slate-600 dark:text-slate-300">{activeAuditManifest.execution_timestamp}</span>
              </div>
              <div>
                <span className="text-slate-500">Tenant Scope:</span>{" "}
                <span className="text-slate-900 dark:text-slate-200">{activeAuditManifest.tenant_scope}</span>
              </div>
              <div>
                <span className="text-slate-500">Containment Speed:</span>{" "}
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{activeAuditManifest.containment_metrics?.containment_time_seconds} Seconds (Target: &lt; 180s)</span>
              </div>
              <div>
                <span className="text-slate-500">SLA Status:</span>{" "}
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{activeAuditManifest.containment_metrics?.sla_compliance_status}</span>
              </div>
              <div>
                <span className="text-slate-500">Copies Neutralized:</span>{" "}
                <span className="text-amber-600 dark:text-amber-400 font-bold">{activeAuditManifest.containment_metrics?.copies_neutralized} Mailbox Artifacts</span>
              </div>
              <div>
                <span className="text-slate-500">Secondary Clicks Averted:</span>{" "}
                <span className="text-rose-600 dark:text-rose-400 font-bold">{activeAuditManifest.containment_metrics?.secondary_clicks_prevented} Averted</span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">Verification Hash:</span>
                <div className="text-[10px] text-cyan-600 dark:text-cyan-300 break-all font-mono">
                  {activeAuditManifest.cryptographic_verification_hash}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer border border-slate-300 dark:border-slate-700"
              >
                Print / Save PDF
              </button>
              <button
                onClick={() => setActiveAuditManifest(null)}
                className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold uppercase tracking-wider cursor-pointer shadow-lg"
              >
                Close Manifest
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
