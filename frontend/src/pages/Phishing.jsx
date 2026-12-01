import * as XLSX from "xlsx";
import { useEffect, useState, useContext } from "react";
import API from "../services/api";
import { getWsBaseUrl } from "../config/apiConfig";
import { Chart as ArcChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { Crosshair, ShieldAlert, FileSpreadsheet, Send, TerminalSquare, LayoutGrid, Download, History, Trash2, Sliders, Eye, Plus, Copy, ExternalLink, AlertCircle, CheckCircle2 } from "lucide-react";

import CustomSelect from '../components/CustomSelect';
import ConfirmModal from '../components/ConfirmModal';
import ReportPreviewModal from '../components/ReportPreviewModal';
import { AuthContext } from "../context/AuthContext";
ArcChartJS.register(ArcElement, Tooltip, Legend);

// 🟢 Strict RFC 5322 & Typo Checker
export const validateEmailTarget = (addr) => {
  if (!addr || typeof addr !== "string") return { valid: false, reason: "Email address is empty" };
  const clean = addr.trim();
  if (!clean) return { valid: false, reason: "Email address is empty" };

  const atCount = (clean.match(/@/g) || []).length;
  if (atCount === 0) return { valid: false, reason: "Missing '@' symbol" };
  if (atCount > 1) return { valid: false, reason: "Multiple '@' symbols (e.g. '@@')" };

  const [localPart, domain] = clean.split("@");
  if (!localPart) return { valid: false, reason: "Missing username before '@'" };
  if (!domain) return { valid: false, reason: "Missing domain after '@'" };

  if (domain.startsWith(".")) return { valid: false, reason: "Domain cannot start with dot (e.g. '@.ccom')" };
  if (domain.endsWith(".")) return { valid: false, reason: "Domain cannot end with dot" };
  if (domain.includes("..")) return { valid: false, reason: "Consecutive dots in domain" };
  if (!domain.includes(".")) return { valid: false, reason: "Missing domain extension (e.g. '.com', '.org')" };

  const parts = domain.split(".");
  const tld = parts[parts.length - 1].toLowerCase();
  if (tld.length < 2 || !/^[a-z]+$/i.test(tld)) {
    return { valid: false, reason: `Invalid top-level domain '.${tld}'` };
  }

  // Common typo detections
  const domainLower = domain.toLowerCase();
  const commonTypos = {
    "ggmail.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gmial.com": "gmail.com",
    "gmai.com": "gmail.com",
    "outlok.com": "outlook.com",
    "outluk.com": "outlook.com",
    "yaho.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "hotmial.com": "hotmail.com",
    "hotmaill.com": "hotmail.com",
  };
  if (commonTypos[domainLower]) {
    return { valid: false, reason: `Typo in domain '${domain}'. Did you mean '@${commonTypos[domainLower]}' ?` };
  }
  if (domainLower.endsWith(".ccom") || domainLower.endsWith(".coom") || domainLower.endsWith(".comm")) {
    return { valid: false, reason: `Misspelled extension in '${domain}'. Did you mean '.com'?` };
  }

  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(clean)) {
    return { valid: false, reason: "Invalid characters in email format" };
  }

  return { valid: true, clean };
};

export default function Phishing() {
  const { user } = useContext(AuthContext);
  const [campaigns, setCampaigns] = useState([]);
  const [users, setUsers] = useState([]);
  const [emails, setEmails] = useState(() => {
    const saved = sessionStorage.getItem("phish_emails");
    return saved ? JSON.parse(saved) : [];
  });
  const [subject, setSubject] = useState(() => sessionStorage.getItem("phish_subject") || "");
  const [campaignName, setCampaignName] = useState(() => sessionStorage.getItem("phish_campaignName") || "");
  const [template, setTemplate] = useState(() => sessionStorage.getItem("phish_template") || "security");
  const [isSending, setIsSending] = useState(false);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [selectedCampaignIds, setSelectedCampaignIds] = useState([]);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: null,
  });

  // Sync draft form data to session storage to persist across tabs
  useEffect(() => {
    sessionStorage.setItem("phish_emails", JSON.stringify(emails));
    sessionStorage.setItem("phish_subject", subject);
    sessionStorage.setItem("phish_campaignName", campaignName);
    sessionStorage.setItem("phish_template", template);
  }, [emails, subject, campaignName, template]);

  const [logs, setLogs] = useState(() => {
    try {
      const saved = sessionStorage.getItem("phish_logs");
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  // Persist Phishing terminal logs across reloads
  useEffect(() => {
    try {
      sessionStorage.setItem("phish_logs", JSON.stringify(logs.slice(0, 100)));
    } catch (_) {}
  }, [logs]);
  const [campaignId, setCampaignId] = useState("");
  const [notification, setNotification] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [summaryStats, setSummaryStats] = useState(null);
  const [dispatchModal, setDispatchModal] = useState(null);

  // 🟢 Parse targets into structured list with real-time validation status
  const parsedTargetItems = (Array.isArray(emails) ? emails : [])
    .flatMap(e => (typeof e === "string" ? e.split(/[,\s\n\r]+/) : []))
    .map(e => e.trim())
    .filter(Boolean);

  const validationResults = parsedTargetItems.map(item => ({
    raw: item,
    ...validateEmailTarget(item)
  }));

  const invalidTargetItems = validationResults.filter(r => !r.valid);
  const validTargetItems = validationResults.filter(r => r.valid);
  const [reportSelectModal, setReportSelectModal] = useState({
    isOpen: false,
    actionType: "", // "preview" | "download"
    selectionType: "all", // "all" | "selected"
    tempSelectedIds: [], // list of campaign IDs
  });

  // Fetch summary stats for security score mapping
  useEffect(() => {
    API.get("/dashboard/summary")
      .then((res) => setSummaryStats(res.data))
      .catch((err) => console.error("Summary Sync Error:", err));
  }, [campaignId, isPreviewOpen]);

  // Load & real-time sync campaigns with DB
  const syncCampaignsFromDb = () => {
    API.get("/dashboard/campaigns")
      .then((res) => {
        const list = res.data || [];
        setCampaigns(list);
        if (list.length === 0) {
          setCampaignId("");
          setUsers([]);
        } else if (!campaignId || !list.some((c) => String(c.id) === String(campaignId))) {
          const active = list.find((c) => c.status === "active");
          setCampaignId(active ? active.id : list[0].id);
        }
      })
      .catch((err) => console.error("Campaigns load error:", err));
  };

  useEffect(() => {
    syncCampaignsFromDb();
    const intervalId = setInterval(syncCampaignsFromDb, 5000);
    window.addEventListener("focus", syncCampaignsFromDb);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", syncCampaignsFromDb);
    };
  }, [campaignId]);

  // Sync campaign user details whenever campaignId changes
  useEffect(() => {
    if (campaignId) {
      API.get(`/dashboard/phishing/${campaignId}/details`)
        .then((res) => {
          setUsers(res.data || []);
          // Set target emails list based on the targets from this campaign
          if (res.data && res.data.length > 0) {
            setEmails(res.data.map(u => u.email));
          }
        })
        .catch((err) => console.error("Sync Error:", err));
    }
  }, [campaignId]);

  // Live WebSocket Breach Stream (Self-Healing Auto-Reconnect)
  useEffect(() => {
    let ws = null;
    let isCurrent = true;
    let reconnectTimer = null;

    const connect = () => {
      if (!isCurrent) return;
      try {
        ws = new WebSocket(getWsBaseUrl());

        ws.onopen = () => {
          if (isCurrent) console.log("📡 Breach Stream Connected");
        };

        ws.onerror = () => {
          // Handle socket error gracefully
        };

        ws.onclose = () => {
          if (isCurrent) {
            reconnectTimer = setTimeout(connect, 3000);
          }
        };

        ws.onmessage = (event) => {
          if (!isCurrent) return;
          try {
            const message = JSON.parse(event.data);
            const time = new Date().toLocaleTimeString();

            if (message.type === "campaign_update" || message.type === "dispatch_complete" || message.type === "dispatch_paused" || message.type === "dispatch_resumed") {
              syncCampaignsFromDb();
              return;
            }
            if (message.type === "employees_updated" || message.type === "import_progress" || message.type === "import_complete") {
              return;
            }

            const logEntry = `[${time}] ${message.type.toUpperCase()} → ${message.email || message.tracking_id}`;
            if (message.type === "sent" && message.link) {
              setLogs((prev) => [`[${time}] LINK → ${message.link}`, logEntry, ...prev]);
            } else {
              setLogs((prev) => [logEntry, ...prev]);
            }

            setUsers((prev) => {
              let updated = [...prev];
              let userIndex = updated.findIndex((u) => u.tracking_id === message.tracking_id || u.email === message.email);

              if (userIndex !== -1) {
                if (message.type === "sent") {
                  updated[userIndex].sent = true;
                  if (message.link) updated[userIndex].link = message.link;
                }
                if (message.type === "opened") updated[userIndex].opened = true;
                if (message.type === "clicked") updated[userIndex].clicked = true;
                if (message.type === "submitted") {
                  updated[userIndex].submitted = true;
                  updated[userIndex].capturedUsername = message.email; 
                  updated[userIndex].password = message.password;
                  updated[userIndex].opened = true;
                  updated[userIndex].clicked = true;
                }
              } else {
                updated.push({
                  email: message.email || "unknown",
                  sent: message.type === "sent",
                  opened: message.type === "opened",
                  clicked: message.type === "clicked",
                  submitted: message.type === "submitted",
                  capturedUsername: message.type === "submitted" ? message.email : "",
                  password: message.password || "",
                  tracking_id: message.tracking_id
                });
              }
              return [...updated];
            });
          } catch (e) {
            console.error("WS Packet Error:", e);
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
        ws.onmessage = null;
        ws.onclose = null;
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

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = new Uint8Array(evt.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      const extracted = json.flat().filter(val => val && typeof val === "string" && val.includes("@"));
      setEmails(extracted);
    };
    reader.readAsArrayBuffer(file);
  };

  const startNewCampaign = () => {
    setCampaignId("");
    setCampaignName("");
    setEmails([]);
    setSubject("");
    setTemplate("security");
    setUsers([]);
    sessionStorage.removeItem("phish_emails");
    sessionStorage.removeItem("phish_subject");
    sessionStorage.removeItem("phish_campaignName");
    sessionStorage.removeItem("phish_template");
    setNotification({
      type: "info",
      title: "New Campaign Draft",
      message: "Form unlocked. You can now configure and launch a new campaign."
    });
  };

  const cloneIntoNewCampaign = () => {
    setCampaignId(""); // Disconnect from old campaign ID so backend creates a brand new one
    setCampaignName(prev => prev ? `${prev} (Copy)` : "New Phishing Campaign");
    setNotification({
      type: "info",
      title: "Draft Created",
      message: "Target emails and subject copied. Edit fields and click Launch to deploy."
    });
  };

  const sendEmails = async () => {
    if (isSending) return;
    if (!campaignName.trim()) {
      setNotification({
        type: "error",
        title: "Missing Campaign Name",
        message: "Please enter a Campaign Name before launching."
      });
      return;
    }
    if (parsedTargetItems.length === 0) {
      setNotification({
        type: "error",
        title: "Missing Target Emails",
        message: "Please provide at least one recipient email address."
      });
      return;
    }

    if (invalidTargetItems.length > 0) {
      const issues = invalidTargetItems.map(i => `• ${i.raw}: ${i.reason}`).slice(0, 3).join("\n");
      setNotification({
        type: "error",
        title: "Invalid Email Address Format",
        message: `Please correct the following malformed email(s):\n${issues}`
      });
      return;
    }

    const validEmails = validTargetItems.map(r => r.clean);
    setIsSending(true);
    try {
      const res = await API.post("/phishing/send", {
        emails: validEmails,
        subject: subject.trim() || "Urgent: Security Notice",
        campaign_name: campaignName.trim(),
        template,
        campaign_id: campaignId ? parseInt(campaignId) : null,
      });
      setCampaignId(res.data.campaign_id);

      // Refresh campaign list
      const campsRes = await API.get("/dashboard/campaigns");
      setCampaigns(campsRes.data);

      if (res.data) {
        setDispatchModal({
          campaignId: res.data.campaign_id,
          count: validEmails.length,
          targets: validEmails,
          testLink: res.data.test_link,
          mode: res.data.dispatch_mode || "sprint",
          campaignName: campaignName.trim(),
          subject: subject.trim() || "Urgent: Security Notice"
        });
      }

      setNotification({
        type: "success",
        title: "Simulation Deployed",
        message: "Breach social engineering simulation launched successfully."
      });
    } catch (err) {
      console.error(err);
      const detail = err.response?.data?.detail;
      const errorMsg = typeof detail === "string" ? detail : (err.response?.data?.message || err.message || "Failed to deploy the social engineering simulation. Check parameters.");
      setNotification({
        type: "error",
        title: "Deployment Failed",
        message: errorMsg
      });
    } finally {
      setIsSending(false);
    }
  };

  const stopCampaign = async (idToStop) => {
    const targetId = idToStop || campaignId;
    if (!targetId) return;
    try {
      await API.post(`/phishing/${targetId}/stop`);
      // Refresh campaign list
      const campsRes = await API.get("/dashboard/campaigns");
      setCampaigns(campsRes.data);
      setNotification({
        type: "success",
        title: "Simulation Stopped",
        message: "Phishing campaign has been stopped. You can now launch a new campaign."
      });
    } catch (err) {
      console.error(err);
      const detail = err.response?.data?.detail;
      setNotification({
        type: "error",
        title: "Stop Failed",
        message: typeof detail === "string" ? detail : "Failed to stop the campaign. Try again."
      });
    }
  };

  const triggerConfirm = (title, message, onConfirm) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm,
    });
  };

  const handleDeleteCampaignClick = (id) => {
    triggerConfirm(
      "Delete Campaign",
      "Are you sure you want to delete this campaign? All logs and credentials associated with it will be permanently removed.",
      async () => {
        try {
          await API.delete(`/phishing/${id}`);
          // Refresh campaign list
          const campsRes = await API.get("/dashboard/campaigns");
          setCampaigns(campsRes.data);
          if (String(campaignId) === String(id)) {
            setCampaignId("");
            setCampaignName("");
            setUsers([]);
          }
          setSelectedCampaignIds(prev => prev.filter(cId => String(cId) !== String(id)));
          setNotification({
            type: "success",
            title: "Campaign Deleted",
            message: "Phishing campaign deleted successfully."
          });
        } catch (err) {
          console.error(err);
          setNotification({
            type: "error",
            title: "Delete Failed",
            message: "Failed to delete the campaign."
          });
        }
      }
    );
  };

  const handleDeleteSelectedClick = () => {
    if (selectedCampaignIds.length === 0) return;
    triggerConfirm(
      "Delete Selected Campaigns",
      `Are you sure you want to delete the ${selectedCampaignIds.length} selected campaigns? All logs, exfiltrated credentials, and events associated with them will be permanently removed.`,
      async () => {
        try {
          await API.post("/phishing/delete/bulk", { campaign_ids: selectedCampaignIds });
          // Refresh campaign list
          const campsRes = await API.get("/dashboard/campaigns");
          setCampaigns(campsRes.data);
          if (selectedCampaignIds.map(String).includes(String(campaignId))) {
            setCampaignId("");
            setCampaignName("");
            setUsers([]);
          }
          setSelectedCampaignIds([]);
          setNotification({
            type: "success",
            title: "Campaigns Deleted",
            message: "Selected campaigns deleted successfully."
          });
        } catch (err) {
          console.error(err);
          setNotification({
            type: "error",
            title: "Delete Failed",
            message: "Failed to delete selected campaigns."
          });
        }
      }
    );
  };

  const handleDeleteAllClick = () => {
    triggerConfirm(
      "Wipe All Campaigns",
      "WARNING: Are you absolutely sure you want to delete ALL campaigns, events, and credentials? This action cannot be undone and will permanently wipe the database history.",
      async () => {
        try {
          await API.delete("/phishing/delete/all");
          // Refresh campaign list
          const campsRes = await API.get("/dashboard/campaigns");
          setCampaigns(campsRes.data);
          setCampaignId("");
          setCampaignName("");
          setUsers([]);
          setSelectedCampaignIds([]);
          setNotification({
            type: "success",
            title: "All Campaigns Deleted",
            message: "All campaign records wiped successfully."
          });
        } catch (err) {
          console.error(err);
          setNotification({
            type: "error",
            title: "Delete Failed",
            message: "Failed to wipe all campaigns."
          });
        }
      }
    );
  };

  const compromisedCount = users.filter((u) => u.submitted).length;
  const chartData = {
    labels: ["Compromised", "Safe"],
    datasets: [
      {
        data: [compromisedCount, Math.max(users.length - compromisedCount, 1)],
        backgroundColor: ["#ef4444", "rgba(255,255,255,0.05)"],
        borderWidth: 0,
      },
    ],
  };

  const handleDownloadReport = async () => {
    if (!campaignId) {
      setNotification({
        type: "error",
        title: "Selection Required",
        message: "Please select or deploy a campaign before generating a report."
      });
      return;
    }
    
    try {
      const response = await API.get(`/export/${campaignId}/pdf`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const companyName = (user?.name || "audit").replace(/\s+/g, "_").toLowerCase();
      link.setAttribute('download', `roblocksec_phishing_${companyName}_campaign_${campaignId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
      setNotification({
        type: "error",
        title: "Export Failed",
        message: "Failed to export campaign report PDF file. Try again."
      });
    }
  };

  const activeCampaign = campaigns.find(c => c.status === "active");
  const selectedCampaign = campaigns.find(c => String(c.id) === String(campaignId));
  const isViewingInactive = (selectedCampaign && selectedCampaign.status !== "active") || campaignId === "all" || String(campaignId).includes(",");

  return (
    <div className="p-6 md:p-8 bg-[#0a1128] min-h-screen text-slate-200 relative">
      
      {/* 🟢 HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-white/5 pb-6 mb-8 gap-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-3">
            <Crosshair className="text-blue-500" size={32} />
            Phishing Campaigns
          </h1>
          <p className="text-slate-400 mt-1 text-xs">Credential harvesting and corporate social engineering simulation vectors.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button 
            onClick={() => {
              if (campaigns.length === 0) {
                setNotification({
                  type: "error",
                  title: "No Campaigns Found",
                  message: "You must run at least one simulation before generating a report."
                });
                return;
              }
              setReportSelectModal({
                isOpen: true,
                actionType: "preview",
                selectionType: campaignId ? "selected" : "all",
                tempSelectedIds: campaignId ? [String(campaignId)] : [],
              });
            }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 border border-blue-500 px-4 py-2 rounded-lg text-white text-xs font-bold transition-all cursor-pointer shadow-md"
          >
            <Eye size={14} />
            Preview Report
          </button>
          <button 
            onClick={() => {
              if (campaigns.length === 0) {
                setNotification({
                  type: "error",
                  title: "No Campaigns Found",
                  message: "You must run at least one simulation before generating a report."
                });
                return;
              }
              setReportSelectModal({
                isOpen: true,
                actionType: "download",
                selectionType: campaignId ? "selected" : "all",
                tempSelectedIds: campaignId ? [String(campaignId)] : [],
              });
            }}
            className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--accent-dim)] border border-[var(--border-bright)] px-4 py-2 rounded-lg text-[var(--text-primary)] hover:text-[var(--accent-blue)] text-xs font-bold transition-all cursor-pointer"
          >
            <Download size={14} />
            Export PDF Report
          </button>
          
          {activeCampaign && (
            <button 
              onClick={() => stopCampaign(activeCampaign.id)}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-500 border border-transparent px-4 py-2 rounded-lg text-white text-xs font-bold transition-all cursor-pointer shadow-md"
            >
              ✕ Stop Simulation
            </button>
          )}
          
          <div className="flex items-center gap-4 bg-[var(--bg-surface)] border border-[var(--border)] px-5 py-3 rounded-xl shadow-md">
            <div>
              <p className="text-[9px] text-gray-400 uppercase font-bold tracking-wider mb-0.5">Interception Rate</p>
              <h2 className="text-xl font-bold text-red-500">
                {((compromisedCount / Math.max(users.length, 1)) * 100).toFixed(1)}%
              </h2>
            </div>
            <div className="w-10 h-10">
              <Doughnut data={chartData} options={{ cutout: "75%", plugins: { legend: { display: false }, tooltip: { enabled: false } } }} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* 🟢 CONFIGURATION PANEL */}
        <div className="xl:col-span-4 space-y-6">
          
          {/* Campaign History Selector */}
          <div className="bg-[#111827] p-6 rounded-xl border border-white/5">
             <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4">
              <div className="flex items-center gap-3">
                <History className="text-purple-400" size={16} />
                <h2 className="text-xs font-bold uppercase text-white tracking-wider">Campaign History</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={startNewCampaign}
                  className="flex items-center gap-1 text-[10px] font-bold transition-colors uppercase border px-2 py-1 rounded bg-blue-500/10 text-blue-400 hover:text-blue-300 border-blue-500/30 cursor-pointer"
                  title="Create New Campaign"
                >
                  <Plus size={10} /> New
                </button>
                <button 
                  onClick={() => {
                    if (activeCampaign) return;
                    setIsManagerOpen(true);
                  }}
                  disabled={!!activeCampaign}
                  className={`flex items-center gap-1.5 text-[10px] font-bold transition-colors uppercase border px-2 py-1 rounded bg-blue-500/5 ${activeCampaign ? 'text-gray-500 border-gray-700/50 bg-transparent cursor-not-allowed' : 'text-blue-400 hover:text-blue-300 border-blue-500/20 cursor-pointer animate-pulse hover:animate-none'}`}
                >
                  <Sliders size={10} /> Manage
                </button>
              </div>
            </div>
            <CustomSelect 
              value={campaignId}
              disabled={!!activeCampaign}
              onChange={(e) => {
                const id = e.target.value;
                setCampaignId(id);
                const selected = campaigns.find(c => String(c.id) === String(id));
                if (selected) {
                  setCampaignName(selected.name || "");
                  setSubject(selected.subject || "");
                  setTemplate(selected.template || "security");
                } else {
                  setCampaignName("");
                  setSubject("");
                  setTemplate("security");
                  setEmails([]);
                  setUsers([]);
                }
              }}
              options={[
                { value: "", label: "➕ Create New Campaign (Draft)" },
                ...campaigns.map(c => ({
                  value: String(c.id),
                  label: `${c.name || `Campaign #${c.id}`} (Status: ${c.status})`
                }))
              ]}
            />
            {activeCampaign && (
              <div className="mt-2.5 p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span className="text-[10px] text-emerald-400 font-mono font-bold">
                    LIVE: Campaign #{activeCampaign.id} ({activeCampaign.name || "Active"}) is currently running.
                  </span>
                </div>
                <button
                  onClick={() => stopCampaign(activeCampaign.id)}
                  className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-all"
                  title="Stop this running simulation"
                >
                  Stop
                </button>
              </div>
            )}
          </div>

          {/* Setup New Attack */}
          <div className="bg-[#111827] p-6 rounded-xl border border-white/5">
            <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4">
              <div className="flex items-center gap-3">
                <ShieldAlert className="text-blue-400" size={16} />
                <h2 className="text-xs font-bold uppercase text-white tracking-wider">
                  {isViewingInactive ? "Campaign Details" : "Setup Campaign"}
                </h2>
              </div>
              {isViewingInactive && (
                <button
                  onClick={startNewCampaign}
                  className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded transition-all cursor-pointer shadow-xs"
                >
                  <Plus size={12} /> New Campaign
                </button>
              )}
            </div>

            {isViewingInactive && (
              <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-amber-400 text-[11px] font-mono">
                  ⚠️ Viewing stopped campaign <strong>{selectedCampaign?.name || `#${campaignId}`}</strong> (Read-only).
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={cloneIntoNewCampaign}
                    className="text-[10px] font-bold uppercase bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 px-2 py-1 rounded cursor-pointer transition-all"
                    title="Reuse targets and subject for a new campaign"
                  >
                    Copy to New
                  </button>
                  <button
                    onClick={startNewCampaign}
                    className="text-[10px] font-bold uppercase bg-blue-600 hover:bg-blue-500 text-white px-2 py-1 rounded cursor-pointer transition-all"
                  >
                    Start New
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5 block">Campaign Name</label>
                <input 
                  placeholder="e.g. Q3 Compliance Phish" 
                  className={`w-full p-3 bg-black/40 rounded-lg border border-white/10 text-white outline-none focus:border-blue-500 focus:bg-white/5 transition-all text-xs ${isViewingInactive ? 'opacity-65 cursor-not-allowed' : ''}`} 
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)} 
                  disabled={isViewingInactive}
                />
              </div>
              
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Target Emails</label>
                  <span className="text-[10px] text-slate-500 font-mono">Comma or newline separated</span>
                </div>
                <textarea 
                  placeholder="john@corp.com, jane@corp.com..." 
                  className={`w-full p-3 bg-black/40 rounded-lg border text-white h-20 outline-none focus:bg-white/5 transition-all text-xs resize-none ${invalidTargetItems.length > 0 ? 'border-rose-500/70 focus:border-rose-500' : 'border-white/10 focus:border-blue-500'} ${isViewingInactive ? 'opacity-65 cursor-not-allowed' : ''}`} 
                  value={emails.join(",")} 
                  onChange={(e) => setEmails(e.target.value.split(","))} 
                  disabled={isViewingInactive}
                />

                {/* Real-time Email Syntax & Typo Validation Feedback */}
                {parsedTargetItems.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {invalidTargetItems.length > 0 ? (
                      <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-rose-400">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{invalidTargetItems.length} Invalid / Malformed Email(s) Detected:</span>
                        </div>
                        <ul className="list-disc list-inside space-y-0.5 text-[10px] text-rose-200">
                          {invalidTargetItems.slice(0, 3).map((inv, idx) => (
                            <li key={idx}>
                              <span className="font-mono text-white font-semibold">{inv.raw}</span>: {inv.reason}
                            </li>
                          ))}
                          {invalidTargetItems.length > 3 && (
                            <li>...and {invalidTargetItems.length - 3} more invalid address(es)</li>
                          )}
                        </ul>
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 size={13} className="shrink-0" />
                          <span>{validTargetItems.length} valid recipient(s) formatted cleanly</span>
                        </div>
                        <span className="text-[10px] text-emerald-300 font-mono">RFC 5322 Validated</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className={`p-4 bg-[var(--bg-elevated)] border border-[var(--border)] rounded-xl flex flex-col gap-3 ${isViewingInactive ? 'opacity-65 cursor-not-allowed' : ''}`}>
                <label className="text-[10px] text-[var(--text-secondary)] font-bold uppercase flex items-center gap-1.5 cursor-pointer select-none">
                  <FileSpreadsheet size={12} className="text-cyan-500" /> Bulk Excel Upload (.xlsx, .csv)
                </label>
                <input 
                  type="file" 
                  accept=".xlsx, .xls, .csv" 
                  onChange={handleFileUpload} 
                  disabled={isViewingInactive}
                  className={`text-xs text-[var(--text-secondary)] file:mr-3 file:py-1.5 file:px-3.5 file:rounded-lg file:border-0 ${isViewingInactive ? 'file:bg-cyan-800/40 file:text-white/40 cursor-not-allowed' : 'file:bg-cyan-600 file:text-white hover:file:bg-cyan-500'} file:font-semibold file:transition-colors file:cursor-pointer`}
                  style={{ color: 'var(--text-secondary)' }}
                />
              </div>

              <div>
                <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5 block">Subject Line</label>
                <input 
                  placeholder="URGENT: Password Expiry Notification" 
                  className={`w-full p-3 bg-black/40 rounded-lg border border-white/10 text-white outline-none focus:border-blue-500 focus:bg-white/5 transition-all text-xs ${isViewingInactive ? 'opacity-65 cursor-not-allowed' : ''}`} 
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)} 
                  disabled={isViewingInactive}
                />
              </div>

              <div>
                <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5 block">Payload Template</label>
                <CustomSelect 
                  value={template} 
                  onChange={(e) => setTemplate(e.target.value)}
                  disabled={isViewingInactive}
                  options={[
                    { value: "security", label: "Security Update Required" },
                    { value: "reset", label: "IT Password Reset Link" },
                    { value: "suspension", label: "Account Inactivity Audit" }
                  ]}
                />
              </div>
            </div>

            <div className="flex gap-3 mt-4">
              {isViewingInactive ? (
                <div className="flex gap-2 flex-1">
                  <button 
                    onClick={startNewCampaign}
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Plus size={14} /> Start New Campaign
                  </button>
                  <button 
                    onClick={cloneIntoNewCampaign}
                    className="px-3 py-3 bg-[var(--bg-elevated)] hover:bg-[var(--accent-dim)] border border-[var(--border-bright)] text-[var(--text-primary)] hover:text-cyan-400 rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                    title="Reuse these target emails and subject to launch a new campaign"
                  >
                    <Copy size={13} /> Copy Draft
                  </button>
                </div>
              ) : activeCampaign && String(activeCampaign.id) === String(campaignId) ? (
                <button 
                  onClick={() => stopCampaign(activeCampaign.id)}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  ✕ Stop Active Simulation
                </button>
              ) : (
                <button 
                  onClick={sendEmails} 
                  disabled={isSending}
                  className={`flex-1 py-3 rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer ${isSending ? 'bg-blue-800 text-white cursor-not-allowed opacity-75' : 'bg-blue-600 hover:bg-blue-500 text-white shadow-md'}`}
                >
                  <Send size={14} /> {isSending ? "Deploying Simulation..." : "Launch Campaign"}
                </button>
              )}
              <button 
                onClick={startNewCampaign}
                className="px-4 py-3 bg-[var(--bg-elevated)] hover:bg-[var(--accent-dim)] border border-[var(--border-bright)] text-[var(--text-primary)] hover:text-red-500 rounded-lg font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                title="Reset fields to empty draft"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* 🟢 INTERCEPTION MATRIX & LIVE CONSOLE */}
        <div className="xl:col-span-8 space-y-6 flex flex-col">
          <div className="bg-[#111827] p-6 rounded-xl border border-white/5 flex-1 flex flex-col">
            <div className="flex items-center gap-3 border-b border-white/5 pb-3 mb-4">
              <LayoutGrid className="text-blue-400" size={16} />
              <h2 className="text-xs font-bold uppercase text-white tracking-wider">Interception Matrix</h2>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-gray-500 border-b border-white/5 uppercase text-[9px] font-bold tracking-wider">
                    <th className="pb-3 pl-3">Target Identity</th>
                    <th className="pb-3 text-center">Sent</th>
                    <th className="pb-3 text-center">Clicked</th>
                    <th className="pb-3 text-center">Captured Username</th>
                    <th className="pb-3 text-right pr-3">Exfiltrated Password</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-500 italic text-xs">No simulation stats collected.</td>
                    </tr>
                  )}
                  {users.map((u, i) => (
                    <tr key={i} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 pl-3 font-mono text-blue-400 text-xs">
                        <div>{u.email}</div>
                        {u.link && (
                          <a
                            href={u.link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-cyan-400 hover:text-cyan-300 underline mt-1"
                            title="Open simulated phishing landing link directly"
                          >
                            <ExternalLink size={10} /> Test Attack Link
                          </a>
                        )}
                      </td>
                      <td className="py-3 text-center">
                        <span className={`inline-flex h-2 w-2 rounded-full ${u.sent || u.opened || u.clicked || u.submitted ? 'bg-blue-500' : 'bg-gray-700'}`}></span>
                      </td>
                      <td className="py-3 text-center">
                        <span className={`inline-flex h-2 w-2 rounded-full ${u.clicked ? 'bg-amber-500' : 'bg-gray-700'}`}></span>
                      </td>
                      <td className="py-3 text-center font-mono text-slate-300">
                        {u.submitted ? (u.capturedUsername || u.email) : <span className="text-gray-700">---</span>}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-red-400 font-bold">
                        {u.submitted ? u.password : <span className="text-gray-600 italic text-[10px]">Awaiting</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 🟢 LIVE CONSOLE */}
          <div className="bg-[#030712] p-6 rounded-xl border border-white/5 h-[230px] flex flex-col">
            <div className="text-[10px] font-black text-white uppercase tracking-widest mb-3 border-b border-white/5 pb-2 flex justify-between items-center">
              <span className="flex items-center gap-1.5"><TerminalSquare size={14} className="text-emerald-500"/> Intel Output Feed</span>
              <div className="flex items-center gap-2">
                {logs.length > 0 && (
                  <button 
                    onClick={() => {
                      setLogs([]);
                      try { sessionStorage.removeItem("phish_logs"); } catch (_) {}
                    }}
                    className="text-[9px] font-mono text-gray-400 hover:text-red-400 bg-white/5 hover:bg-red-500/10 px-2 py-0.5 rounded border border-white/10 hover:border-red-500/30 transition-all cursor-pointer"
                    title="Clear Terminal Feed"
                  >
                    Clear
                  </button>
                )}
                <span className="text-emerald-500 animate-pulse font-mono text-[9px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">LIVE_CAP</span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto font-mono text-emerald-400 text-xs space-y-1 pr-2 scrollbar-thin scrollbar-thumb-white/10">
              {logs.length === 0 && <div className="text-gray-600 italic">// Awaiting simulation capture...</div>}
              {logs.map((log, i) => (
                <div key={i} className="border-l border-emerald-500 pl-3 py-0.5 text-emerald-400/90">
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 🟢 CAMPAIGN MANAGER MODAL */}
      {isManagerOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-6 w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl relative">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-[var(--border)] pb-4 mb-4 select-none">
              <div className="flex items-center gap-3">
                <Sliders className="text-[var(--accent-blue)]" size={20} />
                <h3 className="text-sm font-bold uppercase text-[var(--text-primary)] tracking-wider font-mono">Campaign Manager</h3>
              </div>
              <button 
                onClick={() => {
                  setIsManagerOpen(false);
                  setSelectedCampaignIds([]);
                }} 
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Bulk Operations Toolbar */}
            <div className="flex justify-between items-center bg-[var(--bg-elevated)] border border-[var(--border)] p-3 rounded-lg mb-4 text-xs font-mono select-none">
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox"
                  checked={campaigns.length > 0 && selectedCampaignIds.length === campaigns.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedCampaignIds(campaigns.map(c => c.id));
                    } else {
                      setSelectedCampaignIds([]);
                    }
                  }}
                  className="rounded border-[var(--border)] bg-[var(--bg-input)] text-blue-500 focus:ring-0 cursor-pointer"
                />
                <span className="text-[var(--text-secondary)]">Select All ({selectedCampaignIds.length}/{campaigns.length})</span>
              </div>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDeleteSelectedClick}
                  disabled={selectedCampaignIds.length === 0}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-[10px] font-bold uppercase transition-colors cursor-pointer border ${
                    selectedCampaignIds.length === 0 
                      ? 'bg-transparent text-[var(--text-muted)] border-[var(--border)] cursor-not-allowed' 
                      : 'bg-red-50 hover:bg-red-100 text-red-650 border-red-200 dark:bg-red-950/20 dark:hover:bg-red-900/30 dark:text-red-400 dark:border-red-800/50'
                  }`}
                >
                  <Trash2 size={12} /> Delete Selected
                </button>
                <button
                  onClick={handleDeleteAllClick}
                  disabled={campaigns.length === 0}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-[10px] font-bold uppercase transition-colors cursor-pointer border ${
                    campaigns.length === 0
                      ? 'bg-transparent text-[var(--text-muted)] border-[var(--border)] cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-500 border-transparent text-white'
                  }`}
                  style={{
                    color: campaigns.length === 0 ? "var(--text-muted)" : "#ffffff"
                  }}
                >
                  ✕ Wipe All
                </button>
              </div>
            </div>

            {/* Campaign List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-white/10 font-mono">
              {campaigns.length === 0 ? (
                <div className="text-center text-[var(--text-muted)] italic py-12 text-xs">// Directory empty.</div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {campaigns.map((c) => (
                    <div key={c.id} className="flex justify-between items-center py-3 hover:bg-[var(--bg-elevated)] px-2 rounded transition-colors text-xs">
                      <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                        <input 
                          type="checkbox"
                          checked={selectedCampaignIds.includes(c.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCampaignIds(prev => [...prev, c.id]);
                            } else {
                              setSelectedCampaignIds(prev => prev.filter(id => id !== c.id));
                            }
                          }}
                          className="rounded border-[var(--border)] bg-[var(--bg-input)] text-blue-500 focus:ring-0 cursor-pointer"
                        />
                        <div className="truncate">
                          <p className="font-semibold text-[var(--text-primary)] truncate">{c.name || `Campaign #${c.id}`}</p>
                          <p className="text-[9px] text-[var(--text-muted)] mt-0.5">ID: {c.id} • Created: {new Date(c.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold font-mono uppercase ${
                          c.status === 'active' 
                            ? 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20' 
                            : 'bg-gray-500/10 text-gray-500 dark:text-gray-400 border border-gray-500/20'
                        }`}>
                          {c.status}
                        </span>
                        <button
                          onClick={() => handleDeleteCampaignClick(c.id)}
                          className="text-[var(--text-muted)] hover:text-red-500 hover:bg-[var(--bg-elevated)] transition-colors p-1.5 cursor-pointer rounded"
                          title="Delete Campaign"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-[var(--border)] pt-4 mt-4 flex justify-end text-[9px] text-[var(--text-muted)] font-mono">
              // DCD penetrative auditing
            </div>

          </div>
        </div>
      )}

      {/* 🟢 CUSTOM CONFIRMATION DIALOG MODAL */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={() => {
          if (confirmModal.onConfirm) confirmModal.onConfirm();
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }}
        onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        confirmText="Confirm Delete"
        cancelText="Cancel"
        variant="danger"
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
            <div className="space-y-4">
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
                  if (reportSelectModal.selectionType === "all") {
                    targetId = "all";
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
                  }
                  
                  // Close this modal
                  setReportSelectModal(prev => ({ ...prev, isOpen: false }));
                  
                  // Set main page campaign id so details load
                  setCampaignId(targetId);
                  if (targetId === "all") {
                    setCampaignName("All Previous Campaigns");
                    setSubject("Integrated Audits");
                    setTemplate("security");
                  } else if (String(targetId).includes(",")) {
                    setCampaignName("Selected Campaigns");
                    setSubject("Selected Audits");
                    setTemplate("security");
                  } else {
                    const selected = campaigns.find(c => String(c.id) === String(targetId));
                    if (selected) {
                      setCampaignName(selected.name || "");
                      setSubject(selected.subject || "");
                      setTemplate(selected.template || "security");
                    }
                  }
                  
                  // Proceed with Action
                  if (reportSelectModal.actionType === "preview") {
                    setIsPreviewOpen(true);
                  } else {
                    // Download PDF
                    try {
                      const response = await API.get(`/export/${targetId}/pdf`, {
                        responseType: 'blob'
                      });
                      const url = window.URL.createObjectURL(new Blob([response.data]));
                      const link = document.createElement('a');
                      link.href = url;
                      const companyName = (user?.name || "audit").replace(/\s+/g, "_").toLowerCase();
                      const safeCampaignStr = String(targetId).replace(/,/g, "_");
                      link.setAttribute('download', `roblocksec_phishing_${companyName}_campaign_${safeCampaignStr}.pdf`);
                      document.body.appendChild(link);
                      link.click();
                      link.remove();
                    } catch (err) {
                      console.error(err);
                      setNotification({
                        type: "error",
                        title: "Export Failed",
                        message: "Failed to export campaign report PDF file. Try again."
                      });
                    }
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

      {/* 🟢 SIMULATION DISPATCH SUCCESS & ATTACK LINK MODAL */}
      {dispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#121824] border border-blue-500/40 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-xl">
                  <Send size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Simulation Campaign Deployed</h3>
                  <p className="text-xs text-slate-400">Campaign #{dispatchModal.campaignId}: {dispatchModal.campaignName}</p>
                </div>
              </div>
              <button 
                onClick={() => setDispatchModal(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800/60 hover:bg-slate-800 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 bg-[#0a0f1d] p-3.5 rounded-xl border border-white/5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Targets Enrolled:</span>
                <span className="font-semibold text-white">{dispatchModal.count} Recipient(s)</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Subject:</span>
                <span className="text-slate-200">{dispatchModal.subject}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Mode:</span>
                <span className="uppercase font-mono text-cyan-400">{dispatchModal.mode}</span>
              </div>
            </div>

            {/* Direct Phishing Link */}
            {dispatchModal.testLink && (
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase text-slate-400 tracking-wider flex items-center justify-between">
                  <span>Direct Simulation Attack Link</span>
                  <span className="text-emerald-400 font-normal normal-case">Ready to Test</span>
                </label>
                <div className="flex items-center gap-2 p-2.5 bg-[#0a0f1d] rounded-xl border border-white/10 font-mono text-[11px] text-blue-300 break-all select-all">
                  <span className="flex-1 truncate">{dispatchModal.testLink}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(dispatchModal.testLink);
                      setNotification({ type: "info", title: "Copied!", message: "Simulation attack link copied to clipboard." });
                    }}
                    className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-sans text-xs font-semibold shrink-0 transition-all flex items-center gap-1 active:scale-95"
                  >
                    <Copy size={12} />
                    <span>Copy</span>
                  </button>
                </div>
                <div className="flex gap-2 pt-1">
                  <a
                    href={dispatchModal.testLink}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl text-center transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/20 active:scale-95"
                  >
                    <ExternalLink size={14} />
                    <span>Open Attack Link in New Tab</span>
                  </a>
                </div>
              </div>
            )}

            {/* Render Cloud SMTP Notice */}
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-200/90 leading-relaxed space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-300">
                <AlertCircle size={13} />
                <span>Cloud SMTP Delivery Note</span>
              </div>
              <p>
                Render Free Tier blocks raw outbound SMTP ports (587 &amp; 465). To deliver emails directly to real inboxes from Render, set a free <strong className="text-white">BREVO_API_KEY</strong> or <strong className="text-white">RESEND_API_KEY</strong> in your Render Environment, or click <em>Open Attack Link</em> above to test the simulation immediately.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setDispatchModal(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ReportPreviewModal 
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        type="phishing"
        data={{
          campaignId: campaignId,
          campaignName: campaignId === "all" ? "All Previous Campaigns" : String(campaignId || "").includes(",") ? "Selected Campaigns" : (campaigns.find(c => String(c.id) === String(campaignId))?.name || "Tactical Phishing Simulation"),
          subject: subject,
          template: template,
          users: users,
          summaryStats: summaryStats
        }}
        onDownload={handleDownloadReport}
      />

    </div>
  );
}