import { useState, useContext, useEffect, useRef } from "react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { ShieldCheck, Mail, Lock, CheckCircle, XCircle, Eye, EyeOff, Building2, AlertCircle, ArrowRight, User, Shield } from "lucide-react";
import API from "../services/api";

export default function OrgRegister() {
  const [companyName, setCompanyName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("viewer");
  const [adminExists, setAdminExists] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [isGoogleBtnRendered, setIsGoogleBtnRendered] = useState(false);

  // Google SSO Modal state
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState("");
  const [googleNameInput, setGoogleNameInput] = useState("");
  const [googleUsernameInput, setGoogleUsernameInput] = useState("");
  const [googlePasswordInput, setGooglePasswordInput] = useState("");
  const [googleRoleInput, setGoogleRoleInput] = useState("viewer");
  const [googleModalError, setGoogleModalError] = useState("");

  const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
  const { register, loginWithGoogle, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const googleBtnRef = useRef(null);

  // Redirect if already authenticated & check if Admin slot is occupied
  useEffect(() => {
    if (user) {
      navigate(user.role === "learner" ? "/lms-training" : "/dashboard");
    }
    API.get("/auth/admin-exists")
      .then((res) => setAdminExists(Boolean(res.data?.admin_exists)))
      .catch(() => {});
  }, [user, navigate]);

  // Password requirements checklist
  const [pwdRequirements, setPwdRequirements] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    specialChar: false,
  });

  useEffect(() => {
    setPwdRequirements({
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      specialChar: /[@$!%*?&#_^~-]/.test(password),
    });
  }, [password]);

  const isPasswordStrong = Object.values(pwdRequirements).every(Boolean);
  const doPasswordsMatch = password && confirmPassword && password === confirmPassword;

  // Basic Email pattern validation
  const emailPattern = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;
  const isEmailValid = emailPattern.test(email);

  // Google GIS Integration
  useEffect(() => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (window.google?.accounts?.id && googleClientId && googleBtnRef.current) {
      try {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (response.credential) {
              setLoading(true);
              try {
                await loginWithGoogle(response.credential);
                navigate("/dashboard");
              } catch (err) {
                setError(err.response?.data?.detail || "Google registration failed.");
              } finally {
                setLoading(false);
              }
            }
          },
        });
        if (googleBtnRef.current) {
          googleBtnRef.current.innerHTML = "";
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: "filled_black",
            size: "large",
            width: "100%",
            shape: "rectangular",
            text: "signup_with",
          });
          setIsGoogleBtnRendered(true);
        }
      } catch (e) {
        console.warn("Google GIS registration notice:", e);
      }
    }
  }, [loginWithGoogle, navigate]);

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!companyName.trim()) {
      setError("Please enter your organization or display name.");
      return;
    }
    if (!username.trim() || username.trim().length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(username.trim())) {
      setError("Please enter a valid username (min 3 chars; letters, numbers, '.', '_', '-' only).");
      return;
    }
    if (!isEmailValid) {
      setError("Please enter a valid work email address.");
      return;
    }
    if (!isPasswordStrong) {
      setError("Password does not meet enterprise complexity requirements.");
      return;
    }
    if (!doPasswordsMatch) {
      setError("Passwords do not match. Please verify both password fields.");
      return;
    }
    if (!agreeTerms) {
      setError("Please accept the Enterprise Security & Compliance Policy.");
      return;
    }

    setLoading(true);
    try {
      const data = await register(email.trim(), password, companyName.trim(), username.trim(), role);
      setSuccessMsg(data?.message || "Account registered successfully! Redirecting to sign in...");
      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (typeof detail === "string") {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(detail.map((d) => d.msg || JSON.stringify(d)).join(" | "));
      } else if (err.message) {
        setError(`Unable to connect to security server (${err.message}).`);
      } else {
        setError("Registration failed. Please check information and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Google SSO Handler
  const handleGoogleClick = () => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (window.google?.accounts?.id && googleClientId) {
      window.google.accounts.id.prompt();
    } else {
      setShowGoogleModal(true);
    }
  };

  // Complete Google Registration from Modal (requires username, password, and role)
  const handleCompleteGoogleModal = async (e) => {
    e.preventDefault();
    setGoogleModalError("");
    const cleanEmail = googleEmailInput.trim().toLowerCase();
    const cleanName = googleNameInput.trim();
    const cleanUsername = googleUsernameInput.trim();

    if (!cleanEmail || !emailPattern.test(cleanEmail)) {
      setGoogleModalError("Please enter a valid Google email address.");
      return;
    }
    if (!cleanName) {
      setGoogleModalError("Please enter your enterprise or display name.");
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(cleanUsername)) {
      setGoogleModalError("Username must be at least 3 characters (letters, numbers, '.', '_', '-' only).");
      return;
    }
    if (
      googlePasswordInput.length < 8 ||
      !/[A-Z]/.test(googlePasswordInput) ||
      !/[a-z]/.test(googlePasswordInput) ||
      !/\d/.test(googlePasswordInput) ||
      !/[@$!%*?&#_^~-]/.test(googlePasswordInput)
    ) {
      setGoogleModalError("Password must be 8+ chars with uppercase, lowercase, number, and special symbol.");
      return;
    }

    setLoading(true);
    try {
      const data = await register(cleanEmail, googlePasswordInput, cleanName, cleanUsername, googleRoleInput);
      setShowGoogleModal(false);
      setSuccessMsg(data?.message || "Account registered successfully! Redirecting to sign in...");
      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setGoogleModalError(typeof detail === "string" ? detail : "Google registration failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background gradients */}
      <div className="absolute top-[-25%] right-[-15%] w-[55%] h-[55%] bg-purple-900/20 blur-[130px] rounded-full pointer-events-none"></div>
      <div className="absolute bottom-[-25%] left-[-15%] w-[55%] h-[55%] bg-blue-900/20 blur-[130px] rounded-full pointer-events-none"></div>

      <div className="bg-[#0f172a] p-8 md:p-10 rounded-3xl border border-slate-800 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] w-full max-w-md relative z-10 my-8">

        {/* Branding */}
        <div className="flex flex-col items-center mb-6">
          <div className="h-14 w-14 bg-purple-500/10 rounded-2xl flex items-center justify-center mb-3 border border-purple-500/20 shadow-[0_0_20px_rgba(168,85,247,0.18)]">
            <ShieldCheck className="text-purple-400" size={28} />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">Create Workspace</h2>
          <p className="text-slate-400 text-xs mt-1 uppercase tracking-widest font-mono font-bold">Enterprise Onboarding</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-red-500/10 border border-red-500/25 text-red-400 text-xs rounded-xl flex items-start gap-2.5 mb-5 animate-shake">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-400" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMsg && (
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs rounded-xl flex items-center gap-2 mb-5">
            <CheckCircle size={16} className="shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Google SSO Button - Strictly One Button */}
        <div className="mb-5 flex justify-center">
          {hasGoogleClientId ? (
            <div ref={googleBtnRef} className="w-full flex justify-center min-h-[44px]"></div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-[#1e293b] hover:bg-[#334155] border border-slate-700 hover:border-slate-600 rounded-xl text-white text-xs font-bold tracking-wide transition-all cursor-pointer shadow-sm active:scale-[0.99]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Sign up with Google</span>
            </button>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-slate-800"></div>
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">or register workspace</span>
          <div className="flex-1 h-px bg-slate-800"></div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Company Name */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <Building2 size={12} className="text-purple-400" /> Enterprise / Display Name
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full p-3 bg-[#020617] border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 transition-colors"
              placeholder="Yes Bank / Security Operations"
            />
          </div>

          {/* Username */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <User size={12} className="text-purple-400" /> Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full p-3 bg-[#020617] border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 transition-colors"
              placeholder="e.g. ciso_admin or analyst_01"
              autoComplete="username"
            />
          </div>

          {/* RBAC Role Selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <Shield size={12} className="text-purple-400" /> Select Account Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full p-3 bg-[#020617] border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 transition-colors cursor-pointer"
            >
              <option value="viewer">Viewer (Read-Only Dashboards &amp; Reports)</option>
              <option value="analyst">Security Analyst (Read-Only &amp; Audit Export)</option>
              <option value="learner">LMS Learner (Security Training Only)</option>
              <option value="admin">
                {adminExists ? "Admin (Requires Approval from Current Admin)" : "Admin (Full Control — Primary Slot Available)"}
              </option>
            </select>
            {role === "admin" && adminExists && (
              <p className="text-[11px] text-amber-400 leading-relaxed pt-1">
                Note: The single Admin slot is currently occupied. Your account will be created as <strong>Viewer</strong> and an Admin escalation request will be sent to the current Admin.
              </p>
            )}
          </div>

          {/* Email Address */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <Mail size={12} className="text-purple-400" /> Work Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full p-3 pr-10 bg-[#020617] border ${
                  email ? (isEmailValid ? "border-slate-700 focus:border-purple-500" : "border-red-500") : "border-slate-700"
                } rounded-xl text-white text-sm focus:outline-none transition-colors`}
                placeholder="officer@organization.com"
                autoComplete="email"
              />
              {email && (
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                  {isEmailValid ? (
                    <CheckCircle className="text-emerald-500" size={16} />
                  ) : (
                    <XCircle className="text-red-500" size={16} />
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <Lock size={12} className="text-purple-400" /> Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-3 pr-12 bg-[#020617] border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 transition-colors"
                placeholder="••••••••••••"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {/* Password checklist */}
            {password && (
              <div className="bg-slate-50 dark:bg-[#1e293b]/70 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 mt-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">Password Strength</p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    {pwdRequirements.length ? <CheckCircle className="text-emerald-600 dark:text-emerald-400 shrink-0" size={13} /> : <XCircle className="text-slate-400 dark:text-slate-500 shrink-0" size={13} />}
                    <span className={pwdRequirements.length ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-slate-500 dark:text-slate-400"}>8+ chars</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pwdRequirements.uppercase ? <CheckCircle className="text-emerald-600 dark:text-emerald-400 shrink-0" size={13} /> : <XCircle className="text-slate-400 dark:text-slate-500 shrink-0" size={13} />}
                    <span className={pwdRequirements.uppercase ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-slate-500 dark:text-slate-400"}>Uppercase (A-Z)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pwdRequirements.lowercase ? <CheckCircle className="text-emerald-600 dark:text-emerald-400 shrink-0" size={13} /> : <XCircle className="text-slate-400 dark:text-slate-500 shrink-0" size={13} />}
                    <span className={pwdRequirements.lowercase ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-slate-500 dark:text-slate-400"}>Lowercase (a-z)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pwdRequirements.number ? <CheckCircle className="text-emerald-600 dark:text-emerald-400 shrink-0" size={13} /> : <XCircle className="text-slate-400 dark:text-slate-500 shrink-0" size={13} />}
                    <span className={pwdRequirements.number ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-slate-500 dark:text-slate-400"}>Digit (0-9)</span>
                  </div>
                  <div className="flex items-center gap-1.5 col-span-2">
                    {pwdRequirements.specialChar ? <CheckCircle className="text-emerald-600 dark:text-emerald-400 shrink-0" size={13} /> : <XCircle className="text-slate-400 dark:text-slate-500 shrink-0" size={13} />}
                    <span className={pwdRequirements.specialChar ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-slate-500 dark:text-slate-400"}>Special symbol (@$!%*?&#)</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Confirm Password field */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
              <Lock size={12} className="text-purple-400" /> Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full p-3 pr-12 bg-[#020617] border ${
                  confirmPassword ? (doPasswordsMatch ? "border-emerald-500 focus:border-emerald-500" : "border-red-500 focus:border-red-500") : "border-slate-700"
                } rounded-xl text-white text-sm focus:outline-none transition-colors`}
                placeholder="••••••••••••"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {confirmPassword && !doPasswordsMatch && (
              <p className="text-[10px] text-red-400 mt-1">Passwords do not match.</p>
            )}
            {confirmPassword && doPasswordsMatch && (
              <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                <CheckCircle size={11} /> Passwords match
              </p>
            )}
          </div>

          {/* Terms Agreement */}
          <div className="pt-1">
            <label className="flex items-center gap-2 text-slate-400 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 rounded bg-[#020617] border-slate-700 text-purple-600 focus:ring-0 cursor-pointer"
              />
              <span>I agree to Enterprise Security &amp; DPDP compliance policies</span>
            </label>
          </div>

          {/* Submit Button */}
          {(() => {
            const isFormValid = companyName.trim() && isEmailValid && isPasswordStrong && doPasswordsMatch && agreeTerms;
            return (
              <button
                type="submit"
                disabled={!isFormValid || loading}
                className={`w-full font-bold uppercase text-xs tracking-widest py-3.5 rounded-xl transition-all duration-300 mt-4 cursor-pointer flex items-center justify-center gap-2 border ${
                  isFormValid && !loading
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 border-transparent shadow-[0_4px_20px_rgba(168,85,247,0.25)] hover:shadow-[0_4px_30px_rgba(168,85,247,0.45)] text-white"
                    : "bg-slate-800/50 border-slate-700/50 text-slate-500 cursor-not-allowed"
                }`}
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>Register Enterprise Workspace</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            );
          })()}
        </form>

        <p className="text-center text-slate-400 text-xs mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-purple-400 hover:text-purple-300 font-bold ml-1">
            Sign In here
          </Link>
        </p>
      </div>

      {/* Enterprise Google Registration Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" style={{ backgroundColor: "rgba(15, 23, 42, 0.7)", backdropFilter: "blur(6px)" }}>
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-3xl p-7 max-w-md w-full shadow-2xl relative">
            <div className="flex flex-col items-center mb-4 text-center">
              <div className="w-12 h-12 bg-white border border-slate-200 rounded-2xl flex items-center justify-center mb-3 shadow-md">
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Register with Google Email</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Configure your username, password, and RBAC role</p>
            </div>

            {googleModalError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-50 dark:bg-red-500/10 border border-rose-200 dark:border-red-500/30 text-rose-700 dark:text-red-400 text-xs">
                {googleModalError}
              </div>
            )}

            <form onSubmit={handleCompleteGoogleModal} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">Google Work / Gmail Address</label>
                <input
                  type="email"
                  required
                  value={googleEmailInput}
                  onChange={(e) => setGoogleEmailInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-[#020617] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-500"
                  placeholder="name@gmail.com"
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">Enterprise / Display Name</label>
                <input
                  type="text"
                  required
                  value={googleNameInput}
                  onChange={(e) => setGoogleNameInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-[#020617] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-500"
                  placeholder="Yes Bank / Alex Morgan"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">Username</label>
                  <input
                    type="text"
                    required
                    value={googleUsernameInput}
                    onChange={(e) => setGoogleUsernameInput(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-[#020617] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-500"
                    placeholder="ciso_admin"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">Role</label>
                  <select
                    value={googleRoleInput}
                    onChange={(e) => setGoogleRoleInput(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-[#020617] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    <option value="viewer">Viewer</option>
                    <option value="analyst">Analyst</option>
                    <option value="learner">LMS Learner</option>
                    <option value="admin">{adminExists ? "Admin (Request)" : "Admin"}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">Password (8+ chars, upper/lower/digit/symbol)</label>
                <input
                  type="password"
                  required
                  value={googlePasswordInput}
                  onChange={(e) => setGooglePasswordInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-[#020617] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-purple-500"
                  placeholder="••••••••••••"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => { setShowGoogleModal(false); setGoogleModalError(""); }}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {loading ? "Registering..." : "Register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
