import React, { useState, useEffect } from "react";
import {
  GraduationCap,
  ShieldCheck,
  Award,
  CheckCircle2,
  Clock,
  BookOpen,
  Filter,
  Search,
  Download,
  RefreshCw,
  Play,
  FileText,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  Globe,
  Printer,
  X,
  ExternalLink,
  Layers,
  Sparkles
} from "lucide-react";
import API from "../services/api";
import { useModal } from "../context/ModalContext";

export default function LmsTraining() {
  const { showAlert, showConfirm, showToast } = useModal();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  // Stats & Courses (Persistent across navigation)
  const [stats, setStats] = useState(null);
  const [courses, setCourses] = useState([]);
  const [selectedRoleTrack, setSelectedRoleTrack] = useState(() => {
    try { return localStorage.getItem("lms_role_track") || "ALL"; } catch (_) { return "ALL"; }
  });
  const [courseSearch, setCourseSearch] = useState(() => {
    try { return localStorage.getItem("lms_course_search") || ""; } catch (_) { return ""; }
  });

  // Enrollments Table State (Persistent across navigation)
  const [enrollments, setEnrollments] = useState([]);
  const [totalEnrollments, setTotalEnrollments] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(() => getStored("lms_page", 1));
  const [pageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState(() => {
    try { return localStorage.getItem("lms_status_filter") || "ALL"; } catch (_) { return "ALL"; }
  });
  const [enrollmentSearch, setEnrollmentSearch] = useState(() => {
    try { return localStorage.getItem("lms_enrollment_search") || ""; } catch (_) { return ""; }
  });

  // Sync state changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("lms_role_track", selectedRoleTrack);
      localStorage.setItem("lms_course_search", courseSearch);
      localStorage.setItem("lms_status_filter", statusFilter);
      localStorage.setItem("lms_enrollment_search", enrollmentSearch);
      localStorage.setItem("lms_page", JSON.stringify(page));
    } catch (_) {}
  }, [selectedRoleTrack, courseSearch, statusFilter, enrollmentSearch, page]);

  // Course Player / Quiz Modal State
  const [activeCourseModal, setActiveCourseModal] = useState(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [sampleEmployees, setSampleEmployees] = useState([]);
  const [userAnswers, setUserAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);

  // Certificate Modal State
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [loadingCert, setLoadingCert] = useState(false);

  // Fetch Stats & Courses
  const fetchStats = async () => {
    try {
      const res = await API.get("/training/stats");
      if (res.data) setStats(res.data);
    } catch (err) {
      console.error("Failed to load training stats:", err);
    }
  };

  const fetchCourses = async () => {
    try {
      const params = {};
      if (selectedRoleTrack !== "ALL") params.role_track = selectedRoleTrack;
      const res = await API.get("/training/courses", { params });
      if (res.data) setCourses(res.data.courses || []);
    } catch (err) {
      console.error("Failed to load courses:", err);
    }
  };

  const fetchEnrollments = async () => {
    try {
      const params = {
        page,
        page_size: pageSize
      };
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (enrollmentSearch.trim()) params.search = enrollmentSearch.trim();

      const res = await API.get("/training/enrollments", { params });
      if (res.data) {
        setEnrollments(res.data.enrollments || []);
        setTotalEnrollments(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
      }
    } catch (err) {
      console.error("Failed to load enrollments:", err);
    }
  };

  const fetchSampleEmployees = async () => {
    try {
      const res = await API.get("/risk-profile/employees", { params: { page: 1, page_size: 20 } });
      if (res.data && res.data.employees) {
        setSampleEmployees(res.data.employees);
        if (res.data.employees.length > 0 && !selectedEmployeeId) {
          setSelectedEmployeeId(res.data.employees[0].id);
        }
      }
    } catch (_) {}
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchCourses(), fetchEnrollments(), fetchSampleEmployees()]);
      setLoading(false);

      // Check URL query parameters for direct email link landing
      const searchParams = new URLSearchParams(window.location.search);
      const empIdParam = searchParams.get("employee_id");
      const courseIdParam = searchParams.get("course_id");

      if (empIdParam) {
        setSelectedEmployeeId(Number(empIdParam));
      }
      if (courseIdParam) {
        try {
          const cRes = await API.get("/training/courses");
          const cList = cRes.data?.courses || [];
          const found = cList.find((c) => String(c.id) === String(courseIdParam));
          if (found) {
            setActiveCourseModal(found);
            setUserAnswers({});
            setQuizResult(null);
          }
        } catch (_) {}
      }
    };
    init();
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [selectedRoleTrack]);

  useEffect(() => {
    fetchEnrollments();
  }, [page, statusFilter, enrollmentSearch]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchStats(), fetchCourses(), fetchEnrollments()]);
    setRefreshing(false);
    showToast({
      type: "success",
      message: "LMS training telemetry synchronized with Enterprise LMS & SCORM."
    });
  };

  const handleSyncScorm = async () => {
    try {
      const res = await API.post("/training/sync-scorm");
      if (res.data && res.data.success) {
        showToast({
          type: "success",
          message: "SCORM 1.2 / 2004 telemetry package synced with enterprise internal LMS."
        });
      }
    } catch (err) {
      showToast({ type: "error", message: "Failed to sync SCORM telemetry." });
    }
  };

  // Open Quiz Modal
  const handleLaunchCourse = (course) => {
    setActiveCourseModal(course);
    setUserAnswers({});
    setQuizResult(null);
  };

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    if (!activeCourseModal || !selectedEmployeeId) return;

    const questions = activeCourseModal.quiz_questions || [];
    let correctCount = 0;
    questions.forEach((q) => {
      if (userAnswers[q.id] === q.correct_index) {
        correctCount += 1;
      }
    });

    const calculatedScore = Math.round((correctCount / Math.max(questions.length, 1)) * 100);

    try {
      setIsSubmittingQuiz(true);
      const res = await API.post("/training/complete-quiz", {
        employee_id: selectedEmployeeId,
        course_id: activeCourseModal.id,
        score: calculatedScore
      });

      if (res.data && res.data.success) {
        setQuizResult(res.data);
        fetchStats();
        fetchEnrollments();
        if (res.data.passed) {
          showToast({
            type: "success",
            message: `Assessment passed with ${calculatedScore}%! Certificate issued.`
          });
        } else {
          showToast({
            type: "error",
            message: `Assessment failed with ${calculatedScore}%. 80% required.`
          });
        }
      }
    } catch (err) {
      showToast({ type: "error", message: "Failed to submit assessment." });
    } finally {
      setIsSubmittingQuiz(false);
    }
  };

  // View Certificate
  const handleViewCertificate = async (certId) => {
    if (!certId) return;
    try {
      setLoadingCert(true);
      const res = await API.get(`/training/certificate/${certId}`);
      if (res.data) {
        setActiveCertificate(res.data);
      }
    } catch (err) {
      showToast({ type: "error", message: "Failed to load certificate metadata." });
    } finally {
      setLoadingCert(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!enrollments || enrollments.length === 0) {
      showToast({ type: "info", message: "No training enrollment data available." });
      return;
    }

    const headers = [
      "Enrollment ID",
      "Employee Code",
      "Name",
      "Email",
      "Branch",
      "Region",
      "Department",
      "Course Code",
      "Course Title",
      "Category",
      "Status",
      "Score",
      "Certificate ID",
      "Completion Date"
    ];

    const rows = enrollments.map((e) => [
      e.enrollment_id,
      `"${e.employee_code}"`,
      `"${e.employee_name}"`,
      `"${e.employee_email}"`,
      `"${e.branch}"`,
      `"${e.region}"`,
      `"${e.department}"`,
      `"${e.course_code}"`,
      `"${e.course_title}"`,
      `"${e.category}"`,
      `"${e.status}"`,
      e.score ?? "N/A",
      `"${e.certificate_id || 'PENDING'}"`,
      `"${e.completion_date || 'N/A'}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Enterprise_LMS_Training_Register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast({ type: "success", message: "LMS training register exported successfully." });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "COMPLETED":
        return "bg-emerald-500/15 border-emerald-500/30 text-emerald-400";
      case "IN_PROGRESS":
        return "bg-cyan-500/15 border-cyan-500/30 text-cyan-300 animate-pulse";
      case "OVERDUE":
        return "bg-rose-500/15 border-rose-500/30 text-rose-400";
      case "ASSIGNED":
      default:
        return "bg-amber-500/15 border-amber-500/30 text-amber-300";
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="w-12 h-12 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin"></div>
        <div className="text-slate-400 font-mono text-sm tracking-wider animate-pulse">
          LOADING HUMANFIREWALL LMS CURRICULA &amp; CERTIFICATE ENGINE...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      {/* 🟢 TOP IDENTITY & ACTION BANNER */}
      <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-emerald-500/10 via-transparent to-transparent pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-sm bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                ACTIVE TRAINING
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-black text-slate-100 font-sans tracking-tight">
              Security Training &amp; LMS
            </h1>
            <p className="text-xs text-slate-400 font-mono mt-1">
              Training modules and completion certificates for all employees.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={handleSyncScorm}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-700/40 text-emerald-300 text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <Layers size={14} />
              <span>Sync LMS</span>
            </button>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin text-cyan-400" : ""} />
              <span>{refreshing ? "Updating..." : "Refresh"}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <Download size={14} className="text-cyan-400" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 TOP EXECUTIVE METRICS (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Completion Rate */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Completion Rate</span>
            <ShieldCheck size={16} className="text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100 font-sans tracking-tight">
              {stats?.completion_rate ? `${stats.completion_rate}%` : "0.0%"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
              TARGET &gt; 90%
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400"
              style={{ width: `${stats?.completion_rate || 0}%` }}
            ></div>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 font-mono flex justify-between">
            <span>Completed: {stats?.completed_count || 0} enrollments</span>
            <span>In-Progress: {stats?.in_progress_count || 0}</span>
          </div>
        </div>

        {/* Audited Certificates */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Certified Banking Staff</span>
            <Award size={16} className="text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-cyan-400 font-sans tracking-tight">
              {stats?.certificates_issued_sample ?? 0}
            </span>
            <span className="text-xs text-slate-400 font-mono">certificates</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
              AUDIT READY
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Audit Status:</span>
            <span className="text-emerald-400 font-semibold">
              {stats?.certificates_issued_sample > 0 ? "Verified Compliance" : "Pending Completions"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Verification Hash:</span>
            <span className="text-emerald-400 font-semibold">SHA-256 Tamper-Proof</span>
          </div>
        </div>

        {/* Average Assessment Score */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Avg Assessment Score</span>
            <CheckCircle2 size={16} className="text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-400 font-sans tracking-tight">
              {stats?.avg_quiz_score ? `${stats.avg_quiz_score}%` : "0.0%"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-amber-500/10 border border-amber-500/30 text-amber-300">
              80% PASS REQ.
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Passing Threshold:</span>
            <span className="text-slate-200 font-semibold">80.0% Standard</span>
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono flex items-center justify-between">
            <span>Attempts Allowed:</span>
            <span className="text-cyan-400 font-semibold">Unlimited with Remediation</span>
          </div>
        </div>

        {/* Language Localization */}
        <div className="bg-[#121826] border border-slate-800 rounded-xl p-4 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Regional Languages</span>
            <Globe size={16} className="text-purple-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-purple-400 font-sans tracking-tight">
              8 Languages
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-purple-500/10 border border-purple-500/30 text-purple-300">
              PAN-INDIA
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-400 font-mono leading-tight">
            English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali
          </div>
          <div className="mt-2 text-[10px] text-emerald-400 font-mono flex justify-between">
            <span>Format: Video + Micro-learning</span>
            <span>Mobile Ready</span>
          </div>
        </div>
      </div>

      {/* 🟢 INTERACTIVE COURSE CATALOG */}
      <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <BookOpen size={18} className="text-cyan-400" />
              HumanFirewall Banking Awareness Curricula ({courses.length} Modules)
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Filter by banking role track. Launch interactive 3-minute micro-lessons &amp; scenario quizzes.
            </p>
          </div>

          {/* Role Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "ALL", label: "All Curricula" },
              { id: "Branch Banking & Retail", label: "Branch Banking" },
              { id: "Operations & Treasury", label: "Operations / Wire" },
              { id: "Senior Management & IT", label: "CXO & IT" },
              { id: "New Joiners", label: "New Joiners" }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedRoleTrack(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                  selectedRoleTrack === tab.id
                    ? "bg-cyan-600 text-white shadow-md shadow-cyan-900/30"
                    : "bg-[#0b0f19] border border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Course Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-[#0b0f19] border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 hover:shadow-lg transition-all group"
            >
              <div>
                {/* Header Pills */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-sm bg-blue-500/15 border border-blue-500/30 text-blue-300">
                    {course.code}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock size={12} />
                    {course.duration_mins} Mins
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-100 font-sans group-hover:text-cyan-300 transition-colors">
                  {course.title}
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-1 line-clamp-2">
                  {course.description}
                </p>

                {/* Role Track & Pass Score */}
                <div className="mt-3 flex items-center justify-between text-[11px] font-mono border-t border-slate-800/80 pt-2.5">
                  <span className="text-slate-400">Track:</span>
                  <span className="text-slate-200 font-semibold">{course.role_track}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">Pass Criteria:</span>
                  <span className="text-amber-400 font-semibold">&ge; {course.passing_score}% Score</span>
                </div>

                {/* Progress bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                    <span>Staff Completed:</span>
                    <span className="text-emerald-400 font-semibold">
                      {course.total_completed} / {course.total_enrolled} ({course.completion_rate}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${course.completion_rate}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-500">
                  {course.languages?.length || 8} Languages
                </span>
                <button
                  onClick={() => handleLaunchCourse(course)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-semibold transition-all cursor-pointer shadow-md shadow-cyan-900/20"
                >
                  <Play size={12} />
                  <span>Launch &amp; Quiz</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 🟢 BANK-WIDE TRAINING & CERTIFICATE REGISTRY */}
      <div className="bg-[#121826] border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Award size={18} className="text-amber-400" />
              Staff Enrollment &amp; Audit Certificate Registry
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Live telemetry tracking individual staff course completion, scores, and verifiable audit certificates.
            </p>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Search name, code, branch, cert..."
                value={enrollmentSearch}
                onChange={(e) => {
                  setEnrollmentSearch(e.target.value);
                  setPage(1);
                }}
                className="bg-[#0b0f19] border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 font-mono focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="ASSIGNED">ASSIGNED</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0b0f19] border-b border-slate-800 text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                <th className="p-3">Employee</th>
                <th className="p-3">Branch &amp; Region</th>
                <th className="p-3">Course Title</th>
                <th className="p-3">Status</th>
                <th className="p-3">Score</th>
                <th className="p-3">Certificate ID</th>
                <th className="p-3">Completion Date</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {enrollments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-mono">
                    No enrollment records found.
                  </td>
                </tr>
              ) : (
                enrollments.map((enr) => (
                  <tr key={enr.enrollment_id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="p-3">
                      <div className="font-bold text-slate-200 font-sans">{enr.employee_name}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {enr.employee_code} • {enr.department}
                      </div>
                    </td>
                    <td className="p-3 font-mono">
                      <div className="text-slate-200">{enr.branch}</div>
                      <div className="text-[10px] text-slate-500">{enr.region} Region</div>
                    </td>
                    <td className="p-3 font-mono">
                      <div className="text-slate-200 font-semibold">{enr.course_title}</div>
                      <div className="text-[10px] text-slate-400">{enr.course_code} • {enr.category}</div>
                    </td>
                    <td className="p-3 font-mono">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border ${getStatusBadge(enr.status)}`}>
                        {enr.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono">
                      {enr.score !== null ? (
                        <span className={`font-bold ${enr.score >= 80 ? "text-emerald-400" : "text-rose-400"}`}>
                          {enr.score}%
                        </span>
                      ) : (
                        <span className="text-slate-500">--</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px]">
                      {enr.certificate_id ? (
                        <span className="text-cyan-400 font-mono font-semibold">
                          {enr.certificate_id}
                        </span>
                      ) : (
                        <span className="text-slate-500">Incomplete</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-400">
                      {enr.completion_date ? new Date(enr.completion_date).toLocaleDateString() : "--"}
                    </td>
                    <td className="p-3 text-right">
                      {enr.certificate_id ? (
                        <button
                          onClick={() => handleViewCertificate(enr.certificate_id)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-white font-mono text-[10px] font-semibold transition-all cursor-pointer border border-cyan-500/30"
                        >
                          View Certificate
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            const matched = courses.find((c) => c.id === enr.course_id);
                            if (matched) {
                              setSelectedEmployeeId(enr.employee_id);
                              handleLaunchCourse(matched);
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-mono text-[10px] font-semibold transition-all cursor-pointer shadow-md shadow-amber-900/20"
                        >
                          Take Quiz
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800 text-xs font-mono text-slate-400">
          <div>
            Showing {(page - 1) * pageSize + 1} -{" "}
            {Math.min(page * pageSize, totalEnrollments)} of {totalEnrollments} records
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

      {/* 🟢 COURSE PLAYER & ASSESSMENT MODAL */}
      {activeCourseModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#0f172a] border border-slate-700 w-full max-w-3xl rounded-2xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto text-slate-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-cyan-400 uppercase tracking-wider mb-1">
                  <span>{activeCourseModal.code}</span>
                  <span>•</span>
                  <span>{activeCourseModal.category}</span>
                </div>
                <h2 className="text-lg font-bold text-slate-100 font-sans">
                  {activeCourseModal.title}
                </h2>
              </div>
              <button
                onClick={() => setActiveCourseModal(null)}
                className="text-slate-500 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Enrolled Learner Profile Banner & Selector */}
            <div className="mb-6 p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <label className="block text-xs font-mono text-cyan-300 font-bold uppercase tracking-wider mb-2">
                Enrolled Learner Profile:
              </label>
              {sampleEmployees.length > 0 ? (
                <select
                  value={selectedEmployeeId || ""}
                  onChange={(e) => setSelectedEmployeeId(Number(e.target.value))}
                  className="w-full bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
                >
                  {sampleEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employee_id}) — {emp.email} [{emp.department} | Risk Score: {emp.risk_score}]
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-xs font-mono text-slate-400 py-1">
                  No active employees enrolled. Please select and enroll an employee from the Risk Profiling dashboard.
                </div>
              )}
              <p className="text-[11px] text-slate-400 font-mono mt-1.5">
                Passing this assessment (&ge;80%) will immediately clear remediation status, issue an audit certificate, and reduce this employee's risk score.
              </p>
            </div>

            {/* Course Summary & Policy Guidance */}
            <div className="mb-6 p-4 rounded-xl bg-blue-950/20 border border-blue-900/40 text-xs text-slate-300 leading-relaxed font-sans space-y-2">
              <div className="font-bold text-blue-300 font-mono uppercase tracking-wider">
                Banking Security Guidance &amp; Course Objective:
              </div>
              <p>{activeCourseModal.description}</p>
            </div>

            {/* Quiz Questions */}
            <div className="space-y-6">
              <h3 className="text-sm font-bold text-slate-200 font-mono uppercase tracking-wider flex items-center gap-2">
                <Sparkles size={16} className="text-amber-400" />
                Assessment Questions ({activeCourseModal.quiz_questions?.length || 0} Questions • 80% to Pass)
              </h3>

              {activeCourseModal.quiz_questions?.map((q, qIndex) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#0b0f19] border border-slate-800 space-y-3"
                >
                  <div className="font-bold text-xs text-slate-200 font-sans flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-800 text-cyan-400 font-mono text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      {qIndex + 1}
                    </span>
                    <span className="leading-relaxed">{q.question}</span>
                  </div>

                  {/* Options */}
                  <div className="space-y-2 pl-7">
                    {q.options.map((opt, optIndex) => {
                      const isSelected = userAnswers[q.id] === optIndex;
                      return (
                        <label
                          key={optIndex}
                          className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                            isSelected
                              ? "bg-cyan-950/40 border-cyan-500 text-cyan-200"
                              : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q_${q.id}`}
                            checked={isSelected}
                            onChange={() => setUserAnswers((prev) => ({ ...prev, [q.id]: optIndex }))}
                            className="text-cyan-500 focus:ring-0"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Results Display */}
            {quizResult && (
              <div
                className={`mt-6 p-4 rounded-xl border flex flex-col md:flex-row items-center justify-between gap-4 ${
                  quizResult.passed
                    ? "bg-emerald-950/30 border-emerald-500/50 text-emerald-300"
                    : "bg-rose-950/30 border-rose-500/50 text-rose-300"
                }`}
              >
                <div>
                  <div className="font-bold text-sm font-sans flex items-center gap-2">
                    {quizResult.passed ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                    <span>{quizResult.passed ? "Assessment Passed!" : "Assessment Failed"}</span>
                  </div>
                  <p className="text-xs font-mono mt-1 text-slate-300">
                    {quizResult.message}
                  </p>
                </div>

                {quizResult.passed && quizResult.certificate_id && (
                  <button
                    onClick={() => {
                      handleViewCertificate(quizResult.certificate_id);
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 shadow-lg"
                  >
                    View Certificate
                  </button>
                )}
              </div>
            )}

            {/* Modal Footer */}
            <div className="mt-8 pt-4 border-t border-slate-800 flex items-center justify-between">
              <button
                onClick={() => setActiveCourseModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono font-semibold transition-all cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={handleSubmitQuiz}
                disabled={isSubmittingQuiz}
                className="px-6 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-mono text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-cyan-900/30"
              >
                {isSubmittingQuiz ? "Scoring..." : "Submit Assessment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 AUDIT CERTIFICATE VIEWER MODAL */}
      {activeCertificate && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0b132b] border-2 border-amber-500/40 w-full max-w-2xl rounded-2xl p-8 shadow-2xl relative text-slate-100 overflow-hidden">
            {/* Decorative Corner Seals */}
            <div className="absolute top-0 left-0 w-16 h-16 border-t-4 border-l-4 border-amber-500/60 pointer-events-none"></div>
            <div className="absolute bottom-0 right-0 w-16 h-16 border-b-4 border-r-4 border-amber-500/60 pointer-events-none"></div>

            {/* Certificate Header */}
            <div className="text-center space-y-1 mb-6">
              <div className="flex items-center justify-center gap-2 text-amber-400 font-mono text-xs font-bold uppercase tracking-[0.2em]">
                <Award size={18} />
                <span>HUMANFIREWALL ALLIANCE // AUDIT EVIDENCE</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black font-serif text-slate-100 tracking-wide mt-2">
                CERTIFICATE OF CYBER RESILIENCE
              </h1>
              <p className="text-xs font-mono text-slate-400">
                Issued in Compliance with RBI Cyber Security Framework (CSITE) &amp; DPDP Act 2023
              </p>
            </div>

            {/* Certificate Body */}
            <div className="text-center space-y-4 my-6">
              <div className="text-xs font-mono text-slate-400 uppercase tracking-widest">
                This is to certify that
              </div>
              <div className="text-2xl font-black text-cyan-400 font-sans tracking-tight">
                {activeCertificate.recipient_name}
              </div>
              <div className="text-xs font-mono text-slate-300">
                Staff ID: {activeCertificate.employee_code} • {activeCertificate.department}
                <br />
                {activeCertificate.branch} ({activeCertificate.region} Region)
              </div>
              <div className="text-xs font-mono text-slate-400 max-w-md mx-auto pt-2">
                has successfully completed the accredited financial security awareness course and demonstrated proficiency with an assessment score of{" "}
                <span className="text-emerald-400 font-bold">{activeCertificate.score}%</span>:
              </div>
              <div className="text-lg font-bold text-amber-300 font-serif px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 max-w-lg mx-auto">
                {activeCertificate.course_title} ({activeCertificate.course_code})
              </div>
            </div>

            {/* Certificate Metadata & Hash */}
            <div className="mt-8 pt-4 border-t border-slate-800 grid grid-cols-2 text-[10px] font-mono text-slate-400 gap-4">
              <div>
                <span className="text-slate-500">Certificate ID:</span>{" "}
                <span className="text-slate-200 font-bold">{activeCertificate.certificate_id}</span>
                <br />
                <span className="text-slate-500">Issue Date:</span>{" "}
                <span className="text-slate-200">{activeCertificate.completion_date}</span>
                <br />
                <span className="text-slate-500">Status:</span>{" "}
                <span className="text-emerald-400 font-bold">{activeCertificate.status}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500">Authority:</span>{" "}
                <span className="text-slate-200">Enterprise InfoSec</span>
                <br />
                <span className="text-slate-500">Verification Hash:</span>
                <div className="text-[9px] text-cyan-300 font-mono truncate max-w-[220px] ml-auto" title={activeCertificate.verification_hash}>
                  {activeCertificate.verification_hash}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-8 flex items-center justify-between pt-4 border-t border-slate-800">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-semibold transition-all cursor-pointer border border-slate-700"
              >
                <Printer size={14} />
                <span>Print / Save PDF</span>
              </button>
              <button
                onClick={() => setActiveCertificate(null)}
                className="px-6 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg"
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
