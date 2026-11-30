import React, { useState, useEffect, useContext } from "react";
import { createPortal } from "react-dom";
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
import { AuthContext } from "../context/AuthContext";

export default function LmsTraining() {
  const { showAlert, showConfirm, showToast } = useModal();
  const { user } = useContext(AuthContext) || {};
  const activeUsername = user?.full_name || user?.name || user?.username || user?.email || "Authorized Security Officer";
  const activeOrgName = user?.organization_name || "Enterprise Banking Security Operations";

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
        <div className="text-slate-600 dark:text-slate-400 font-mono text-sm tracking-wider animate-pulse">
          LOADING HUMANFIREWALL LMS CURRICULA &amp; CERTIFICATE ENGINE...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pb-16 space-y-6">
      {/* 🟢 TOP IDENTITY & ACTION BANNER */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-emerald-500/10 via-transparent to-transparent pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-bold tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                ACTIVE TRAINING
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              Security Training &amp; LMS
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-1">
              Training modules and completion certificates for all employees.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={handleSyncScorm}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700/40 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-semibold transition-all cursor-pointer"
            >
              <Layers size={14} />
              <span>Sync LMS</span>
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
        {/* Completion Rate */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Completion Rate</span>
            <ShieldCheck size={16} className="text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">
              {stats?.completion_rate ? `${stats.completion_rate}%` : "0.0%"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              TARGET &gt; 90%
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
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
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Certified Banking Staff</span>
            <Award size={16} className="text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-cyan-600 dark:text-cyan-400 font-sans tracking-tight">
              {stats?.certificates_issued_sample ?? 0}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">certificates</span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300">
              AUDIT READY
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Audit Status:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              {stats?.certificates_issued_sample > 0 ? "Verified Compliance" : "Pending Completions"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Verification Hash:</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">SHA-256 Tamper-Proof</span>
          </div>
        </div>

        {/* Average Assessment Score */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Avg Assessment Score</span>
            <CheckCircle2 size={16} className="text-amber-500 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400 font-sans tracking-tight">
              {stats?.avg_quiz_score ? `${stats.avg_quiz_score}%` : "0.0%"}
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300">
              80% PASS REQ.
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Passing Threshold:</span>
            <span className="text-slate-800 dark:text-slate-200 font-semibold">80.0% Standard</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center justify-between">
            <span>Attempts Allowed:</span>
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">Unlimited with Remediation</span>
          </div>
        </div>

        {/* Language Localization */}
        <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm dark:shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-mono uppercase tracking-wider mb-2">
            <span>Regional Languages</span>
            <Globe size={16} className="text-purple-600 dark:text-purple-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-purple-600 dark:text-purple-400 font-sans tracking-tight">
              8 Languages
            </span>
            <span className="ml-auto text-[10px] font-bold font-mono px-2 py-0.5 rounded-sm bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 text-purple-700 dark:text-purple-300">
              PAN-INDIA
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-500 dark:text-slate-400 font-mono leading-tight">
            English, Hindi, Marathi, Gujarati, Telugu, Tamil, Kannada, Bengali
          </div>
          <div className="mt-2 text-[10px] text-emerald-600 dark:text-emerald-400 font-mono flex justify-between">
            <span>Format: Video + Micro-learning</span>
            <span>Mobile Ready</span>
          </div>
        </div>
      </div>

      {/* 🟢 INTERACTIVE COURSE CATALOG */}
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm dark:shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen size={18} className="text-cyan-600 dark:text-cyan-400" />
              HumanFirewall Banking Awareness Curricula ({courses.length} Modules)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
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
                    : "bg-slate-100 dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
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
              className="bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md transition-all group"
            >
              <div>
                {/* Header Pills */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-sm bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300">
                    {course.code}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock size={12} />
                    {course.duration_mins} Mins
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-sans group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors">
                  {course.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-mono mt-1 line-clamp-2">
                  {course.description}
                </p>

                {/* Role Track & Pass Score */}
                <div className="mt-3 flex items-center justify-between text-[11px] font-mono border-t border-slate-200 dark:border-slate-800/80 pt-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Track:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">{course.role_track}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Pass Criteria:</span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">&ge; {course.passing_score}% Score</span>
                </div>

                {/* Progress bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 mb-1">
                    <span>Staff Completed:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {course.total_completed} / {course.total_enrolled} ({course.completion_rate}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${course.completion_rate}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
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
      <div className="bg-white dark:bg-[#121826] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award size={18} className="text-amber-500 dark:text-amber-400" />
              Staff Enrollment &amp; Audit Certificate Registry
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">
              Live telemetry tracking individual staff course completion, scores, and verifiable audit certificates.
            </p>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Search name, code, branch, cert..."
                value={enrollmentSearch}
                onChange={(e) => {
                  setEnrollmentSearch(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-700 rounded-lg pl-10 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="ASSIGNED">ASSIGNED</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0f19] border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 uppercase tracking-wider">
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
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-xs">
              {enrollments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-mono">
                    No enrollment records found.
                  </td>
                </tr>
              ) : (
                enrollments.map((enr) => (
                  <tr key={enr.enrollment_id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="p-3">
                      <div className="font-bold text-slate-900 dark:text-slate-200 font-sans">{enr.employee_name}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {enr.employee_code} • {enr.department}
                      </div>
                    </td>
                    <td className="p-3 font-mono">
                      <div className="text-slate-800 dark:text-slate-200">{enr.branch}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{enr.region} Region</div>
                    </td>
                    <td className="p-3 font-mono">
                      <div className="text-slate-900 dark:text-slate-200 font-semibold">{enr.course_title}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{enr.course_code} • {enr.category}</div>
                    </td>
                    <td className="p-3 font-mono">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border ${getStatusBadge(enr.status)}`}>
                        {enr.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono">
                      {enr.score !== null ? (
                        <span className={`font-bold ${enr.score >= 80 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                          {enr.score}%
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">--</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px]">
                      {enr.certificate_id ? (
                        <span className="text-cyan-700 dark:text-cyan-400 font-mono font-semibold">
                          {enr.certificate_id}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">Incomplete</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {enr.completion_date ? new Date(enr.completion_date).toLocaleDateString() : "--"}
                    </td>
                    <td className="p-3 text-right">
                      {enr.certificate_id ? (
                        <button
                          onClick={() => handleViewCertificate(enr.certificate_id)}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 font-mono text-[10px] font-semibold transition-all cursor-pointer border border-cyan-500/30"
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
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-600 dark:text-slate-400">
          <div>
            Showing {(page - 1) * pageSize + 1} -{" "}
            {Math.min(page * pageSize, totalEnrollments)} of {totalEnrollments} records
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <span className="px-3 py-1 bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 rounded text-slate-800 dark:text-slate-200">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 🟢 COURSE PLAYER & ASSESSMENT MODAL */}
      {activeCourseModal &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 w-full max-w-3xl rounded-2xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto text-slate-800 dark:text-slate-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-5">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider mb-1">
                  <span>{activeCourseModal.code}</span>
                  <span>•</span>
                  <span>{activeCourseModal.category}</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-sans">
                  {activeCourseModal.title}
                </h2>
              </div>
              <button
                onClick={() => setActiveCourseModal(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Enrolled Learner Profile Banner & Selector */}
            <div className="mb-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-mono text-cyan-800 dark:text-cyan-300 font-bold uppercase tracking-wider mb-2">
                Enrolled Learner Profile:
              </label>
              {sampleEmployees.length > 0 ? (
                <select
                  value={selectedEmployeeId || ""}
                  onChange={(e) => setSelectedEmployeeId(Number(e.target.value))}
                  className="w-full bg-white dark:bg-[#0b0f19] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-200 font-mono focus:border-cyan-500 focus:outline-none cursor-pointer"
                >
                  {sampleEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employee_id}) — {emp.email} [{emp.department} | Risk Score: {emp.risk_score}]
                    </option>
                  ))}
                </select>
              ) : (
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 py-1">
                  No active employees enrolled. Please select and enroll an employee from the Risk Profiling dashboard.
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-1.5">
                Passing this assessment (&ge;80%) will immediately clear remediation status, issue an audit certificate, and reduce this employee's risk score.
              </p>
            </div>

            {/* Course Summary & Policy Guidance */}
            <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans space-y-2">
              <div className="font-bold text-blue-900 dark:text-blue-300 font-mono uppercase tracking-wider">
                Banking Security Guidance &amp; Course Objective:
              </div>
              <p>{activeCourseModal.description}</p>
            </div>

            {/* Quiz Questions */}
            <div className="space-y-6">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-200 font-mono uppercase tracking-wider flex items-center gap-2">
                <Sparkles size={16} className="text-amber-500 dark:text-amber-400" />
                Assessment Questions ({activeCourseModal.quiz_questions?.length || 0} Questions • 80% to Pass)
              </h3>

              {activeCourseModal.quiz_questions?.map((q, qIndex) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="font-bold text-xs text-slate-900 dark:text-slate-200 font-sans flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 text-cyan-800 dark:text-cyan-400 font-mono text-[10px] flex items-center justify-center shrink-0 mt-0.5">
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
                              ? "bg-cyan-50 dark:bg-cyan-950/40 border-cyan-500 text-cyan-950 dark:text-cyan-200 font-medium"
                              : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-900"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q_${q.id}`}
                            checked={isSelected}
                            onChange={() => setUserAnswers((prev) => ({ ...prev, [q.id]: optIndex }))}
                            className="text-cyan-600 focus:ring-0"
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
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-500/50 text-rose-800 dark:text-rose-300"
                }`}
              >
                <div>
                  <div className="font-bold text-sm font-sans flex items-center gap-2">
                    {quizResult.passed ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                    <span>{quizResult.passed ? "Assessment Passed!" : "Assessment Failed"}</span>
                  </div>
                  <p className="text-xs font-mono mt-1 text-slate-700 dark:text-slate-300">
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
            <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                onClick={() => setActiveCourseModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-mono font-semibold transition-all cursor-pointer"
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
        </div>,
          document.body
        )}

      {/* 🟢 AUDIT CERTIFICATE VIEWER MODAL (4-PAGE A4 PORTRAIT AUDIT DOSSIER) */}
      {activeCertificate &&
        createPortal(
          <div className="cert-print-portal fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in print:p-0 print:bg-white print:static print:block">
          <style>{`
            .cert-page {
              font-family: Arial, Helvetica, sans-serif !important;
            }
            .cert-page h1, .cert-page h2, .cert-page h3, .cert-page .font-serif, .cert-page .cert-recipient {
              font-family: "Times New Roman", Times, serif !important;
            }
            @media print {
              html, body {
                width: 210mm !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                overflow: visible !important;
              }
              body > *:not(.cert-print-portal) {
                display: none !important;
              }
              .cert-print-portal {
                position: static !important;
                display: block !important;
                width: 210mm !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                overflow: visible !important;
              }
              #audit-certificate-card {
                position: static !important;
                width: 210mm !important;
                max-width: 210mm !important;
                max-height: none !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                border-radius: 0 !important;
                background: #ffffff !important;
                color: #0f172a !important;
                box-shadow: none !important;
                overflow: visible !important;
                display: block !important;
              }
              .cert-page {
                position: relative !important;
                width: 210mm !important;
                height: 297mm !important;
                max-width: 210mm !important;
                max-height: 297mm !important;
                margin: 0 !important;
                padding: 15mm 16mm !important;
                border: 3px solid #0f2942 !important;
                outline: 1px solid #b45309 !important;
                outline-offset: -8px !important;
                border-radius: 0 !important;
                background: #ffffff !important;
                color: #0f172a !important;
                box-shadow: none !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                page-break-after: always !important;
                break-after: page !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
              }
              .cert-page:last-of-type {
                page-break-after: auto !important;
                break-after: auto !important;
              }
              .cert-page h1, .cert-page h2, .cert-page h3 {
                color: #0f172a !important;
              }
              .cert-page .cert-subhead {
                color: #b45309 !important;
              }
              .cert-page .cert-recipient {
                color: #0369a1 !important;
                font-size: 24pt !important;
                margin-top: 0.5rem !important;
                margin-bottom: 0.5rem !important;
              }
              .cert-page .cert-course-badge {
                background: #fef3c7 !important;
                border: 1px solid #f59e0b !important;
                color: #92400e !important;
                font-size: 13pt !important;
              }
              .cert-page .cert-text-muted {
                color: #475569 !important;
              }
              .cert-page .cert-score {
                color: #047857 !important;
              }
              .cert-page .cert-meta-section {
                border-top: 1px solid #cbd5e1 !important;
                color: #64748b !important;
                padding-top: 1rem !important;
              }
              .cert-page .cert-meta-val {
                color: #0f172a !important;
                font-weight: bold !important;
              }
              .cert-page .cert-hash {
                color: #0284c7 !important;
              }
              .cert-page .cert-box {
                background: #f8fafc !important;
                border: 1px solid #cbd5e1 !important;
                color: #0f172a !important;
              }
              .cert-print-hide {
                display: none !important;
              }
              @page {
                size: A4 portrait;
                margin: 0;
              }
            }
          `}</style>
          <div
            id="audit-certificate-card"
            className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-full max-w-[820px] max-h-[92vh] overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl relative text-slate-900 dark:text-slate-100 space-y-6 print:space-y-0"
          >
            {/* PAGE 1: OFFICIAL CERTIFICATE OF CYBER RESILIENCE (A4 PORTRAIT) */}
            <div className="cert-page bg-white border-[3px] border-[#0f2942] rounded-sm p-8 sm:p-10 relative text-slate-900 overflow-hidden flex flex-col justify-between md:aspect-[210/297] shadow-md" style={{ outline: "1px solid rgba(180, 83, 9, 0.65)", outlineOffset: "-10px" }}>
              {/* Subtle Institutional Watermark */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-[0.03]">
                <ShieldCheck size={360} className="text-[#0f2942]" />
              </div>

              {/* Formal Corner Ornaments */}
              <div className="absolute top-3.5 left-3.5 w-10 h-10 border-t-2 border-l-2 border-amber-700/80 pointer-events-none"></div>
              <div className="absolute top-3.5 right-3.5 w-10 h-10 border-t-2 border-r-2 border-amber-700/80 pointer-events-none"></div>
              <div className="absolute bottom-3.5 left-3.5 w-10 h-10 border-b-2 border-l-2 border-amber-700/80 pointer-events-none"></div>
              <div className="absolute bottom-3.5 right-3.5 w-10 h-10 border-b-2 border-r-2 border-amber-700/80 pointer-events-none"></div>

              {/* Formal Institutional Masthead */}
              <div className="relative z-10 flex items-start justify-between border-b border-slate-300 pb-4 text-[10px] font-mono text-slate-600">
                <div>
                  <div className="font-bold text-[#0f2942] uppercase tracking-wider text-xs">{activeOrgName}</div>
                  <div>HumanFirewall Alliance • Cybersecurity &amp; Compliance Division</div>
                </div>
                <div className="text-right">
                  <div>Doc Ref: <strong className="text-slate-900">{activeCertificate.certificate_id}</strong></div>
                  <div>Issued: <strong className="text-slate-900">{activeCertificate.completion_date}</strong></div>
                </div>
              </div>

              {/* Certificate Title Block */}
              <div className="relative z-10 text-center space-y-2.5 pt-4">
                <div className="inline-flex items-center justify-center gap-2 px-4 py-1 border border-amber-700/40 bg-amber-50/80 cert-subhead text-amber-900 font-mono text-[11px] font-bold uppercase tracking-[0.22em]">
                  <Award size={15} className="text-amber-800" />
                  <span>OFFICIAL COMPLIANCE &amp; AUDIT CERTIFICATE</span>
                </div>
                <h1 className="text-3xl sm:text-[34px] font-black font-serif text-[#0f2942] tracking-wide pt-2 leading-tight">
                  CERTIFICATE OF CYBER RESILIENCE
                </h1>
                <div className="flex items-center justify-center gap-3 pt-1">
                  <div className="h-px w-20 bg-amber-700/50"></div>
                  <div className="w-2 h-2 rotate-45 border border-amber-700 bg-amber-600"></div>
                  <div className="h-px w-20 bg-amber-700/50"></div>
                </div>
                <p className="text-xs font-serif italic text-slate-600">
                  Issued pursuant to Reserve Bank of India (RBI) CSITE Cyber Security Framework &amp; DPDP Act, 2023
                </p>
              </div>

              {/* Recipient & Course Attestation */}
              <div className="relative z-10 text-center space-y-5 my-4">
                <div className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.28em]">
                  This is to formally certify that
                </div>

                <div className="max-w-lg mx-auto border-b-2 border-[#0f2942]/30 pb-2">
                  <div className="text-3xl sm:text-4xl font-bold font-serif cert-recipient text-[#0f2942] tracking-tight">
                    {activeCertificate.recipient_name && activeCertificate.recipient_name !== "Verified Banking Professional"
                      ? activeCertificate.recipient_name
                      : activeUsername}
                  </div>
                </div>

                {/* Formal 4-Column Personnel Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-2xl mx-auto text-left border border-slate-300 bg-slate-50/90 p-3 text-[10px] font-mono">
                  <div>
                    <div className="text-slate-500 uppercase">Employee ID</div>
                    <div className="font-bold text-slate-900 mt-0.5">{activeCertificate.employee_code}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase">Department</div>
                    <div className="font-bold text-slate-900 mt-0.5 truncate" title={activeCertificate.department}>{activeCertificate.department}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase">Branch / Unit</div>
                    <div className="font-bold text-slate-900 mt-0.5 truncate" title={activeCertificate.branch}>{activeCertificate.branch}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase">Region</div>
                    <div className="font-bold text-slate-900 mt-0.5">{activeCertificate.region} Region</div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm font-serif text-slate-700 max-w-xl mx-auto leading-relaxed">
                  has duly completed the mandatory financial cybersecurity awareness curriculum, satisfied all statutory assessment controls, and achieved a verified proficiency score of{" "}
                  <strong className="cert-score text-emerald-800 font-sans">{activeCertificate.score}%</strong> (Minimum Required: 80%) in:
                </p>

                <div className="cert-course-badge bg-amber-50/90 border-2 border-amber-700/40 px-6 py-3 max-w-xl mx-auto">
                  <div className="text-base sm:text-lg font-bold font-serif text-[#0f2942]">
                    {activeCertificate.course_title}
                  </div>
                  <div className="text-[11px] font-mono text-amber-900 font-semibold mt-0.5">
                    Accredited Module Code: {activeCertificate.course_code} • Status: {activeCertificate.status}
                  </div>
                </div>
              </div>

              {/* Formal Signatures & Official Seal Footer */}
              <div className="relative z-10 pt-5 border-t border-slate-300 grid grid-cols-3 items-end gap-4 text-[10px] font-mono text-slate-700">
                <div className="space-y-1">
                  <div className="font-serif italic text-sm text-[#0f2942] border-b border-slate-400 pb-1">
                    {activeUsername}
                  </div>
                  <div className="font-bold text-slate-900 uppercase">Authorized Issuing Officer</div>
                  <div className="text-slate-500">{activeOrgName}</div>
                </div>

                <div className="flex flex-col items-center justify-center">
                  <div className="w-20 h-20 rounded-full border-2 border-amber-700 flex flex-col items-center justify-center text-center p-1 bg-amber-50/60" style={{ outline: "2px solid #0f2942", outlineOffset: "-5px" }}>
                    <ShieldCheck size={20} className="text-[#0f2942]" />
                    <span className="text-[7px] font-bold text-[#0f2942] uppercase tracking-wider leading-tight mt-0.5">OFFICIAL<br />AUDIT SEAL</span>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="font-serif italic text-sm text-[#0f2942] border-b border-slate-400 pb-1">
                    Enterprise InfoSec
                  </div>
                  <div className="font-bold text-slate-900 uppercase">Compliance &amp; Audit Registry</div>
                  <div className="text-[9px] cert-hash text-sky-800 truncate max-w-[190px] ml-auto" title={activeCertificate.verification_hash}>
                    SHA-256: {activeCertificate.verification_hash}
                  </div>
                  <div className="text-[9px] text-slate-500">Page 1 of 4</div>
                </div>
              </div>
            </div>

            {/* PAGE 2: FORMAL ASSESSMENT TRANSCRIPT & COMPETENCY DOSSIER (A4 PORTRAIT) */}
            <div className="cert-page bg-white border-[3px] border-[#0f2942] rounded-sm p-8 sm:p-10 relative text-slate-900 overflow-hidden flex flex-col justify-between md:aspect-[210/297] shadow-md" style={{ outline: "1px solid rgba(180, 83, 9, 0.65)", outlineOffset: "-10px" }}>
              <div className="flex items-start justify-between border-b-2 border-[#0f2942] pb-3">
                <div>
                  <div className="cert-subhead text-amber-800 font-mono text-[10px] font-bold uppercase tracking-[0.2em]">
                    {activeOrgName} // SECTION II: ASSESSMENT TRANSCRIPT
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black font-serif text-[#0f2942] mt-1">
                    Learner Assessment &amp; Competency Record
                  </h2>
                </div>
                <div className="text-right font-mono text-[10px] text-slate-600">
                  <div className="font-bold text-slate-900">{activeCertificate.certificate_id}</div>
                  <div>Page 2 of 4</div>
                </div>
              </div>

              <div className="space-y-5 my-4 flex-1 flex flex-col justify-center">
                {/* Section 1: Candidate & Enrollment Particulars Table */}
                <div>
                  <div className="text-[11px] font-mono font-bold text-[#0f2942] uppercase tracking-wider mb-2">
                    1. Verified Candidate &amp; Assessment Particulars
                  </div>
                  <table className="w-full border-collapse border border-slate-300 text-xs font-mono">
                    <tbody>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 w-1/4 border-r border-slate-300">Recipient Name</td>
                        <td className="px-3 py-2 font-bold text-slate-900 w-1/4 border-r border-slate-300">
                          {activeCertificate.recipient_name && activeCertificate.recipient_name !== "Verified Banking Professional"
                            ? activeCertificate.recipient_name
                            : activeUsername}
                        </td>
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 w-1/4 border-r border-slate-300">Employee Code</td>
                        <td className="px-3 py-2 text-slate-900 w-1/4">{activeCertificate.employee_code}</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Department</td>
                        <td className="px-3 py-2 text-slate-900 border-r border-slate-300">{activeCertificate.department}</td>
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Branch &amp; Region</td>
                        <td className="px-3 py-2 text-slate-900">{activeCertificate.branch} ({activeCertificate.region})</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Course Title</td>
                        <td className="px-3 py-2 text-slate-900 border-r border-slate-300">{activeCertificate.course_title}</td>
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Module Code</td>
                        <td className="px-3 py-2 font-bold text-slate-900">{activeCertificate.course_code}</td>
                      </tr>
                      <tr>
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Achieved Score</td>
                        <td className="px-3 py-2 font-bold text-emerald-800 border-r border-slate-300">{activeCertificate.score}% (Pass Mark: 80%)</td>
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Completion Date</td>
                        <td className="px-3 py-2 text-slate-900">{activeCertificate.completion_date}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Section 2: Competency Evaluation Table */}
                <div>
                  <div className="text-[11px] font-mono font-bold text-[#0f2942] uppercase tracking-wider mb-2">
                    2. Curriculum &amp; Competency Evaluation Schedule
                  </div>
                  <table className="w-full border-collapse border border-slate-300 text-[11px] font-mono">
                    <thead>
                      <tr className="bg-[#0f2942] text-white text-left">
                        <th className="px-3 py-2 border-r border-slate-600">Competency Domain</th>
                        <th className="px-3 py-2 border-r border-slate-600">Evaluation Criteria</th>
                        <th className="px-3 py-2 w-24 text-center">Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-300">
                        <td className="px-3 py-2.5 font-bold text-slate-900 border-r border-slate-300">1. Phishing &amp; Spoof Detection</td>
                        <td className="px-3 py-2.5 text-slate-700 border-r border-slate-300">Inspecting sender headers, lookalike domains, and social engineering urgency hooks.</td>
                        <td className="px-3 py-2.5 text-center font-bold text-emerald-800">VERIFIED</td>
                      </tr>
                      <tr className="border-b border-slate-300 bg-slate-50">
                        <td className="px-3 py-2.5 font-bold text-slate-900 border-r border-slate-300">2. Credential &amp; Link Hygiene</td>
                        <td className="px-3 py-2.5 text-slate-700 border-r border-slate-300">Preventing unauthorized credential entry on spoofed banking portals and MFA fatigue traps.</td>
                        <td className="px-3 py-2.5 text-center font-bold text-emerald-800">VERIFIED</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <td className="px-3 py-2.5 font-bold text-slate-900 border-r border-slate-300">3. SOC Escalation Protocol</td>
                        <td className="px-3 py-2.5 text-slate-700 border-r border-slate-300">Reporting suspected phishing emails immediately via official SOC channels without forwarding.</td>
                        <td className="px-3 py-2.5 text-center font-bold text-emerald-800">VERIFIED</td>
                      </tr>
                      <tr className="bg-slate-50">
                        <td className="px-3 py-2.5 font-bold text-slate-900 border-r border-slate-300">4. Regulatory Data Protection</td>
                        <td className="px-3 py-2.5 text-slate-700 border-r border-slate-300">Handling customer KYC, Aadhaar, and financial records per RBI CSITE &amp; DPDP Act 2023.</td>
                        <td className="px-3 py-2.5 text-center font-bold text-emerald-800">VERIFIED</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Section 3: Formal Remediation Clearance Note */}
                <div className="cert-box p-4 border border-slate-300 bg-slate-50 text-xs font-serif text-slate-700 leading-relaxed">
                  <strong className="font-mono text-[11px] text-[#0f2942] uppercase block mb-1">Remediation &amp; Risk Clearance Attestation</strong>
                  Upon attaining {activeCertificate.score}% in {activeCertificate.course_title} ({activeCertificate.course_code}), the candidate&apos;s mandatory remedial training obligation is formally marked as <strong className="text-emerald-800">{activeCertificate.status}</strong> in the enterprise LMS registry, reviewed under {activeUsername}.
                </div>
              </div>

              <div className="pt-3 border-t border-slate-300 cert-meta-section flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Confidential — Internal &amp; Statutory Audit Evidence</span>
                <span>Issued by {activeUsername} • Page 2 of 4</span>
              </div>
            </div>

            {/* PAGE 3: STATUTORY & REGULATORY COMPLIANCE MAPPING (A4 PORTRAIT) */}
            <div className="cert-page bg-white border-[3px] border-[#0f2942] rounded-sm p-8 sm:p-10 relative text-slate-900 overflow-hidden flex flex-col justify-between md:aspect-[210/297] shadow-md" style={{ outline: "1px solid rgba(180, 83, 9, 0.65)", outlineOffset: "-10px" }}>
              <div className="flex items-start justify-between border-b-2 border-[#0f2942] pb-3">
                <div>
                  <div className="cert-subhead text-amber-800 font-mono text-[10px] font-bold uppercase tracking-[0.2em]">
                    {activeOrgName} // SECTION III: REGULATORY COMPLIANCE SCHEDULE
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black font-serif text-[#0f2942] mt-1">
                    Statutory &amp; Banking Compliance Matrix
                  </h2>
                </div>
                <div className="text-right font-mono text-[10px] text-slate-600">
                  <div className="font-bold text-slate-900">{activeCertificate.certificate_id}</div>
                  <div>Page 3 of 4</div>
                </div>
              </div>

              <div className="space-y-5 my-4 flex-1 flex flex-col justify-center">
                <p className="text-xs font-serif text-slate-700 leading-relaxed border-l-4 border-amber-700 pl-3 bg-amber-50/40 py-2">
                  This schedule documents the alignment of completed cybersecurity awareness training with applicable Indian banking regulations, data protection statutes, and international information security standards.
                </p>

                <table className="w-full border-collapse border border-slate-300 text-[11px] font-mono">
                  <thead>
                    <tr className="bg-[#0f2942] text-white text-left">
                      <th className="px-3 py-2.5 border-r border-slate-600 w-1/4">Regulatory Framework</th>
                      <th className="px-3 py-2.5 border-r border-slate-600">Control Mandate &amp; Audit Evidence</th>
                      <th className="px-3 py-2.5 w-28 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-300">
                      <td className="px-3 py-3 font-bold text-[#0f2942] border-r border-slate-300">RBI Cyber Security Framework (CSITE)</td>
                      <td className="px-3 py-3 text-slate-700 border-r border-slate-300">Periodic phishing simulation drills, human-risk profiling, and mandatory remedial training completion for banking personnel.</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-800">COMPLIANT</td>
                    </tr>
                    <tr className="border-b border-slate-300 bg-slate-50">
                      <td className="px-3 py-3 font-bold text-[#0f2942] border-r border-slate-300">DPDP Act, 2023 (Section 8(5))</td>
                      <td className="px-3 py-3 text-slate-700 border-r border-slate-300">Reasonable security safeguards to prevent unauthorized access, credential compromise, and personal data breaches.</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-800">COMPLIANT</td>
                    </tr>
                    <tr className="border-b border-slate-300">
                      <td className="px-3 py-3 font-bold text-[#0f2942] border-r border-slate-300">ISO/IEC 27001:2022 (Control A.6.3)</td>
                      <td className="px-3 py-3 text-slate-700 border-r border-slate-300">Formal information security awareness, education, and competency evaluation for {activeCertificate.department}.</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-800">COMPLIANT</td>
                    </tr>
                    <tr className="border-b border-slate-300 bg-slate-50">
                      <td className="px-3 py-3 font-bold text-[#0f2942] border-r border-slate-300">CERT-In Directives (2022)</td>
                      <td className="px-3 py-3 text-slate-700 border-r border-slate-300">Workforce readiness to identify and escalate suspected phishing or credential compromise within statutory timelines.</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-800">COMPLIANT</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-3 font-bold text-[#0f2942] border-r border-slate-300">Internal InfoSec Policy</td>
                      <td className="px-3 py-3 text-slate-700 border-r border-slate-300">Mandatory security clearance for {activeCertificate.branch} ({activeCertificate.region} Region) operational staff.</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-800">COMPLIANT</td>
                    </tr>
                  </tbody>
                </table>

                <div className="cert-box p-4 border border-slate-300 bg-slate-50 text-xs font-mono text-slate-700 space-y-1">
                  <div className="font-bold text-[#0f2942] uppercase text-[11px]">Scope of Regulatory Applicability</div>
                  <div>
                    Applies to <strong className="text-slate-900">{activeCertificate.recipient_name && activeCertificate.recipient_name !== "Verified Banking Professional" ? activeCertificate.recipient_name : activeUsername}</strong> ({activeCertificate.employee_code}) assigned to {activeCertificate.department} at {activeCertificate.branch}.
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-300 cert-meta-section flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Confidential — Internal &amp; Statutory Audit Evidence</span>
                <span>Page 3 of 4</span>
              </div>
            </div>

            {/* PAGE 4: CRYPTOGRAPHIC INTEGRITY & FORMAL AUDIT SIGN-OFF (A4 PORTRAIT) */}
            <div className="cert-page bg-white border-[3px] border-[#0f2942] rounded-sm p-8 sm:p-10 relative text-slate-900 overflow-hidden flex flex-col justify-between md:aspect-[210/297] shadow-md" style={{ outline: "1px solid rgba(180, 83, 9, 0.65)", outlineOffset: "-10px" }}>
              <div className="flex items-start justify-between border-b-2 border-[#0f2942] pb-3">
                <div>
                  <div className="cert-subhead text-amber-800 font-mono text-[10px] font-bold uppercase tracking-[0.2em]">
                    {activeOrgName} // SECTION IV: CRYPTOGRAPHIC INTEGRITY &amp; SIGN-OFF
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black font-serif text-[#0f2942] mt-1">
                    Verification Hash &amp; Audit Sign-Off Manifest
                  </h2>
                </div>
                <div className="text-right font-mono text-[10px] text-slate-600">
                  <div className="font-bold text-slate-900">{activeCertificate.certificate_id}</div>
                  <div>Page 4 of 4</div>
                </div>
              </div>

              <div className="space-y-5 my-4 flex-1 flex flex-col justify-center">
                {/* Section 1: Cryptographic Digest */}
                <div className="cert-box p-4 border border-slate-300 bg-slate-50 space-y-2 font-mono">
                  <div className="text-[11px] font-bold text-[#0f2942] uppercase tracking-wider">
                    1. Tamper-Evident SHA-256 Verification Digest
                  </div>
                  <div className="cert-hash text-sky-900 text-xs break-all bg-white p-3 border border-slate-300 font-bold tracking-wide">
                    {activeCertificate.verification_hash}
                  </div>
                  <div className="text-[11px] text-slate-600 leading-relaxed">
                    This SHA-256 digest cryptographically binds Certificate ID <strong className="text-slate-900">{activeCertificate.certificate_id}</strong>, Personnel ID <strong className="text-slate-900">{activeCertificate.employee_code}</strong>, Course <strong className="text-slate-900">{activeCertificate.course_code}</strong>, and Completion Date <strong className="text-slate-900">{activeCertificate.completion_date}</strong>.
                  </div>
                </div>

                {/* Section 2: Chain of Custody Table */}
                <div>
                  <div className="text-[11px] font-mono font-bold text-[#0f2942] uppercase tracking-wider mb-2">
                    2. Audit Chain-of-Custody &amp; Ledger Record
                  </div>
                  <table className="w-full border-collapse border border-slate-300 text-[11px] font-mono">
                    <tbody>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 w-1/3 border-r border-slate-300">Issuing Authority</td>
                        <td className="px-3 py-2 text-slate-900">{activeCertificate.issuing_authority || activeOrgName}</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Authorized Officer (User)</td>
                        <td className="px-3 py-2 font-bold text-slate-900">{activeUsername}</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Certified Recipient</td>
                        <td className="px-3 py-2 font-bold text-slate-900">
                          {activeCertificate.recipient_name && activeCertificate.recipient_name !== "Verified Banking Professional"
                            ? activeCertificate.recipient_name
                            : activeUsername}{" "}
                          ({activeCertificate.employee_code})
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-slate-100 px-3 py-2 font-bold text-slate-700 border-r border-slate-300">Audit Ledger Status</td>
                        <td className="px-3 py-2 font-bold text-emerald-800">{activeCertificate.status}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Section 3: Formal Tri-Party Sign-Off */}
                <div className="grid grid-cols-3 gap-4 pt-3 font-mono text-[10px]">
                  <div className="border border-slate-300 p-3.5 bg-slate-50 flex flex-col justify-between min-h-[115px]">
                    <div className="text-slate-500 uppercase">Issuing Officer</div>
                    <div>
                      <div className="font-serif italic text-sm text-[#0f2942] border-b border-slate-400 pb-1 mb-1">
                        {activeUsername}
                      </div>
                      <div className="font-bold text-slate-900">{activeUsername}</div>
                      <div className="text-slate-500">{activeOrgName}</div>
                    </div>
                  </div>

                  <div className="border border-slate-300 p-3.5 bg-slate-50 flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 rounded-full border-2 border-amber-700 flex flex-col items-center justify-center p-1 bg-amber-50/70" style={{ outline: "2px solid #0f2942", outlineOffset: "-4px" }}>
                      <ShieldCheck size={18} className="text-[#0f2942]" />
                      <span className="text-[6.5px] font-bold text-[#0f2942] uppercase leading-tight mt-0.5">AUDIT<br />VERIFIED</span>
                    </div>
                    <div className="text-[9px] text-slate-500 mt-1.5">Immutable Record</div>
                  </div>

                  <div className="border border-slate-300 p-3.5 bg-slate-50 flex flex-col justify-between min-h-[115px]">
                    <div className="text-slate-500 uppercase">Certified Personnel</div>
                    <div>
                      <div className="font-serif italic text-sm text-[#0f2942] border-b border-slate-400 pb-1 mb-1">
                        {activeCertificate.recipient_name && activeCertificate.recipient_name !== "Verified Banking Professional"
                          ? activeCertificate.recipient_name
                          : activeUsername}
                      </div>
                      <div className="font-bold text-slate-900">
                        {activeCertificate.recipient_name && activeCertificate.recipient_name !== "Verified Banking Professional"
                          ? activeCertificate.recipient_name
                          : activeUsername}
                      </div>
                      <div className="text-slate-500">{activeCertificate.employee_code}</div>
                    </div>
                  </div>
                </div>

                <div className="p-3 border border-amber-700/30 bg-amber-50/50 text-[11px] font-serif text-slate-700 leading-relaxed">
                  <strong>Document Retention &amp; Non-Repudiation Notice:</strong> This 4-page A4 compliance dossier is system-generated by the HumanFirewall Alliance LMS Audit Registry. Retain for statutory and internal cybersecurity audit inspection.
                </div>
              </div>

              <div className="pt-3 border-t border-slate-300 cert-meta-section flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Confidential — Internal &amp; Statutory Audit Evidence</span>
                <span>Page 4 of 4</span>
              </div>
            </div>

            {/* Actions */}
            <div className="sticky bottom-0 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm flex items-center justify-between pt-4 pb-1 border-t border-slate-200 dark:border-slate-800 cert-print-hide">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-mono font-semibold transition-all cursor-pointer border border-slate-300 dark:border-slate-700"
              >
                <Printer size={14} />
                <span>Print / Save PDF (4 Pages)</span>
              </button>
              <button
                onClick={() => setActiveCertificate(null)}
                className="px-6 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer shadow-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
