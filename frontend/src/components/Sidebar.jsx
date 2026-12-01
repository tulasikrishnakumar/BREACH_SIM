import { Link, useLocation } from "react-router-dom";
import { useContext, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { useSecurity } from "../context/SecurityContext";
import { LayoutDashboard, LogOut, X, ServerCrash, Crosshair, AlertCircle, Box, Cpu, User, FileText, ShieldAlert, GraduationCap, Mail, Zap, Award, Building } from "lucide-react";
import { getApiBaseUrl } from "../config/apiConfig";
import ConfirmModal from "./ConfirmModal";

export default function Sidebar({ isOpen, setIsOpen }) {
  const location = useLocation();
  const { user, logout, isLearner } = useContext(AuthContext);
  const { sandboxData, scannerData, ddosData } = useSecurity();
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  const allNavItems = [
    { name: "Command Center", path: "/dashboard", icon: LayoutDashboard },
    { name: "Risk Profiling", path: "/profile-risk", icon: ShieldAlert, badge: "Live", badgeColor: "text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-500/15 border-cyan-300 dark:border-cyan-500/30" },
    { name: "Security Training", path: "/lms-training", icon: GraduationCap, badge: "LMS", badgeColor: "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/30" },
    { name: "Email Reporter", path: "/reporter-analytics", icon: Mail, badge: "Add-in", badgeColor: "text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/30" },
    { name: "Mailbox Cleanup", path: "/remediator", icon: Zap, badge: "Fast", badgeColor: "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/30" },
    { name: "Executive Cohort", path: "/cxo-cohort", icon: Award, badge: "VIP", badgeColor: "text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-500/15 border-purple-300 dark:border-purple-500/30" },
    { name: "Compliance Review", path: "/ciso-review", icon: Building, badge: "Audit", badgeColor: "text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/30" },
    { name: "Profile Settings", path: "/profile", icon: User }
  ];

  const navItems = isLearner
    ? allNavItems.filter((item) => item.path === "/lms-training" || item.path === "/profile")
    : allNavItems;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 top-[92px] bg-black/60 z-40 backdrop-blur-xs transition-opacity md:hidden"
          onClick={() => setIsOpen(false)}
        ></div>
      )}

      {/* Sidebar Container ── right side */}
      <div className={`w-64 bg-white dark:bg-[#1A2332] text-slate-700 dark:text-slate-300 h-[calc(100vh-92px)] fixed top-[92px] right-0 z-50 border-l border-slate-200 dark:border-[#253040] shadow-xl dark:shadow-none flex flex-col transform transition-all duration-300 ease-in-out ${isOpen ? "translate-x-0" : "translate-x-full"}`}>

        {/* Navigation Section Label */}
        <div className="px-5 pt-5 pb-2">
          <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-[0.15em]">
            SECURITY DASHBOARDS
          </span>
        </div>

        {/* Navigation Items */}
        <div className="flex flex-col gap-px flex-1 px-3 overflow-y-auto">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={index}
                to={item.path}
                className={`relative flex items-center gap-3 px-3 py-2.5 transition-all duration-150 group text-[13px] sidebar-link ${isActive ? "active" : ""}`}
              >
                <Icon size={14} className="transition-colors shrink-0" />
                <span>{item.name}</span>

                {/* Live Badge */}
                {item.activeStatus && (
                  <span className={`ml-auto text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 animate-pulse rounded-sm ${item.statusColor}`}>
                    LIVE
                  </span>
                )}
                {item.badge && (
                  <span className={`ml-auto text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm border ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Sidebar Footer - Platform Docs & Sign Out */}
        <div className="mt-auto border-t border-slate-200 dark:border-[#253040] p-4 flex flex-col gap-2">
          {!isLearner && (
            <a
              href={`${getApiBaseUrl()}/docs-pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-between px-3 py-2 bg-cyan-50 dark:bg-slate-900/40 border border-cyan-400/40 dark:border-cyan-500/30 hover:border-cyan-500 hover:bg-cyan-100 dark:hover:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200 text-[13px] font-semibold transition-all cursor-pointer rounded-sm group"
              title="Download RoBlockSec Technical Audit Documentation (PDF)"
            >
              <div className="flex items-center gap-2.5">
                <FileText size={14} className="shrink-0 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform" />
                <span>Platform Docs</span>
              </div>
              <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-400/30 dark:border-cyan-500/30">
                PDF
              </span>
            </a>
          )}

          <button
            onClick={() => setShowSignOutModal(true)}
            className="w-full flex items-center gap-3 px-3 py-2 bg-slate-100 dark:bg-slate-900/30 border border-slate-300 dark:border-slate-700/30 hover:border-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-500 text-[13px] font-semibold transition-all cursor-pointer rounded-sm"
          >
            <LogOut size={14} className="shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Fancy Sign Out Confirmation Modal */}
      <ConfirmModal
        isOpen={showSignOutModal}
        title="Sign Out?"
        message="You'll be returned to the login screen. Any unsaved progress may be lost."
        confirmText="Sign Out"
        cancelText="Stay"
        variant="danger"
        onConfirm={() => { setShowSignOutModal(false); logout(); }}
        onCancel={() => setShowSignOutModal(false)}
      />
    </>
  );
}