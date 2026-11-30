import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ShieldAlert, X, Terminal } from "lucide-react";

export default function ConfirmModal({
  isOpen,
  onConfirm,
  onCancel,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "danger",
}) {
  const cancelRef = useRef(null);

  /* Focus the cancel button when modal opens */
  useEffect(() => {
    if (isOpen) cancelRef.current?.focus();
  }, [isOpen]);

  /* Close on Escape key */
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onCancel?.(); };
    if (isOpen) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const variantStyles = {
    danger: {
      accentText: "text-rose-600 dark:text-red-400",
      accentBg: "bg-rose-50 dark:bg-red-500/10 border-rose-200 dark:border-red-500/20",
      confirmBtn: "bg-rose-600 hover:bg-rose-500 border-rose-600 text-white shadow-sm",
      headerText: "SYSTEM WARNING // REVOCATION",
      cornerBorder: "border-rose-500",
    },
    warning: {
      accentText: "text-amber-600 dark:text-amber-400",
      accentBg: "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20",
      confirmBtn: "bg-amber-600 hover:bg-amber-500 border-amber-600 text-white shadow-sm",
      headerText: "SYSTEM ALERT // CONFIRMATION",
      cornerBorder: "border-amber-500",
    },
    info: {
      accentText: "text-blue-600 dark:text-blue-400",
      accentBg: "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20",
      confirmBtn: "bg-blue-600 hover:bg-blue-500 border-blue-600 text-white shadow-sm",
      headerText: "SYSTEM INFO // INQUIRY",
      cornerBorder: "border-blue-500",
    },
  };

  const s = variantStyles[variant] ?? variantStyles.danger;

  return createPortal(
    /* Backdrop */
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 23, 42, 0.45)", backdropFilter: "blur(6px)" }}
      onClick={onCancel}
    >
      {/* Modal Card */}
      <div
        className="relative w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080C14] overflow-hidden shadow-2xl"
        style={{
          animation: "confirmModalIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) both",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0c1220] select-none">
          <div className="flex items-center gap-2">
            <Terminal size={13} className={s.accentText} />
            <span className="text-[10px] font-bold font-mono tracking-widest uppercase text-slate-600 dark:text-slate-400">
              {s.headerText}
            </span>
          </div>
          <button
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-white transition-colors cursor-pointer p-0.5 rounded"
            title="Cancel"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body content */}
        <div className="p-6 relative z-10">
          <div className="flex items-start gap-4">
            {/* Shield Warning Indicator */}
            <div className={`p-3 rounded-xl border ${s.accentBg} shrink-0`}>
              <ShieldAlert className={`${s.accentText} animate-pulse`} size={24} />
            </div>

            <div className="space-y-1.5 flex-1">
              <h3 className="text-base font-bold tracking-wide uppercase text-slate-900 dark:text-white">
                {title}
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {message}
              </p>
            </div>
          </div>

          {/* Tactical Metadata Display */}
          <div className="mt-5 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-black/40 font-mono text-[10px] space-y-1.5 select-none">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>NODE DETECTED:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">NODE-84</span>
            </div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>ACTION ROUTE:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">AUTHENTICATOR_SIGN_OUT</span>
            </div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>SESSION STATE:</span>
              <span className="font-bold text-rose-600 dark:text-red-400">TERMINATING</span>
            </div>
          </div>

          {/* Actions Footer */}
          <div className="flex gap-3 justify-end mt-6 font-mono">
            {/* Stay / Cancel */}
            <button
              ref={cancelRef}
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
            >
              [ {cancelText} ]
            </button>

            {/* Confirm */}
            <button
              onClick={onConfirm}
              className={`px-5 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${s.confirmBtn}`}
            >
              {confirmText}
            </button>
          </div>
        </div>

        {/* Accent indicator corner lines */}
        <div className={`absolute bottom-0 left-0 w-2 h-2 border-l-2 border-b-2 ${s.cornerBorder}`}></div>
        <div className={`absolute bottom-0 right-0 w-2 h-2 border-r-2 border-b-2 ${s.cornerBorder}`}></div>
      </div>

      {/* Style sheets */}
      <style>{`
        @keyframes confirmModalIn {
          0% { opacity: 0; transform: scale(0.97) translateY(8px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes scanline {
          0% { top: 0; }
          100% { top: 100%; }
        }
      `}</style>
    </div>,
    document.body
  );
}
