import React, { createContext, useContext, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { ShieldAlert, AlertTriangle, CheckCircle2, Info, X, Terminal, Shield } from "lucide-react";

const ModalContext = createContext();

export const ModalProvider = ({ children }) => {
  // Alert Modal State
  const [alertConfig, setAlertConfig] = useState(null); // { title, message, type: 'info'|'warning'|'error'|'success', onClose }

  // Confirm Modal State
  const [confirmConfig, setConfirmConfig] = useState(null); // { title, message, variant: 'danger'|'warning'|'info', confirmText, cancelText, onConfirm, onCancel }

  // Toast Notifications State
  const [toasts, setToasts] = useState([]); // [ { id, message, type: 'info'|'success'|'error', duration } ]

  const showAlert = ({ title, message, type = "info", onClose }) => {
    setAlertConfig({ title, message, type, onClose });
  };

  const showConfirm = ({
    title = "System Confirmation",
    message = "Are you sure you want to proceed with this operation?",
    variant = "danger",
    confirmText = "Confirm",
    cancelText = "Cancel",
    onConfirm,
    onCancel,
  }) => {
    setConfirmConfig({ title, message, variant, confirmText, cancelText, onConfirm, onCancel });
  };

  const showToast = ({ message, type = "info", duration = 4000 }) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  };

  const closeAlert = () => {
    if (alertConfig?.onClose) alertConfig.onClose();
    setAlertConfig(null);
  };

  const closeConfirm = (confirmed = false) => {
    if (confirmed && confirmConfig?.onConfirm) {
      confirmConfig.onConfirm();
    } else if (!confirmed && confirmConfig?.onCancel) {
      confirmConfig.onCancel();
    }
    setConfirmConfig(null);
  };

  return (
    <ModalContext.Provider value={{ showAlert, showConfirm, showToast }}>
      {children}

      {/* 🟢 GLOBAL ALERT MODAL (Replaces all native JS alert boxes) */}
      {alertConfig &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 w-full max-w-md rounded-2xl p-6 shadow-2xl relative overflow-hidden text-slate-800 dark:text-slate-200">
              <div
                className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${
                  alertConfig.type === "error"
                    ? "from-red-600 via-rose-500 to-red-600"
                    : alertConfig.type === "warning"
                    ? "from-amber-600 via-yellow-500 to-amber-600"
                    : alertConfig.type === "success"
                    ? "from-emerald-600 via-teal-500 to-emerald-600"
                    : "from-blue-600 via-cyan-500 to-blue-600"
                }`}
              />

              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
                  {alertConfig.type === "error" && <ShieldAlert size={16} className="text-red-500 dark:text-red-400 animate-pulse" />}
                  {alertConfig.type === "warning" && <AlertTriangle size={16} className="text-amber-500 dark:text-amber-400 animate-pulse" />}
                  {alertConfig.type === "success" && <CheckCircle2 size={16} className="text-emerald-500 dark:text-emerald-400" />}
                  {alertConfig.type === "info" && <Info size={16} className="text-blue-500 dark:text-blue-400" />}
                  <span
                    className={
                      alertConfig.type === "error"
                        ? "text-red-600 dark:text-red-400"
                        : alertConfig.type === "warning"
                        ? "text-amber-600 dark:text-amber-400"
                        : alertConfig.type === "success"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-blue-600 dark:text-blue-400"
                    }
                  >
                    {alertConfig.title || "SYSTEM NOTIFICATION"}
                  </span>
                </div>
                <button
                  onClick={closeAlert}
                  className="text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="py-2 text-sm text-slate-700 dark:text-slate-300 font-sans leading-relaxed break-words whitespace-pre-wrap">
                {alertConfig.message}
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={closeAlert}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg cursor-pointer font-mono"
                >
                  Acknowledge
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 🟢 GLOBAL CONFIRM MODAL */}
      {confirmConfig &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 w-full max-w-md rounded-2xl p-6 shadow-2xl relative overflow-hidden text-slate-800 dark:text-slate-200">
              <div
                className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${
                  confirmConfig.variant === "danger"
                    ? "from-red-600 via-rose-500 to-red-600"
                    : confirmConfig.variant === "warning"
                    ? "from-amber-600 via-yellow-500 to-amber-600"
                    : "from-blue-600 via-cyan-500 to-blue-600"
                }`}
              />

              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <ShieldAlert size={16} />
                  <span>{confirmConfig.title}</span>
                </div>
                <button
                  onClick={() => closeConfirm(false)}
                  className="text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="py-2 text-sm text-slate-700 dark:text-slate-300 font-sans leading-relaxed whitespace-pre-wrap">
                {confirmConfig.message}
              </div>

              <div className="mt-6 flex justify-end gap-3 font-mono">
                <button
                  onClick={() => closeConfirm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer"
                >
                  {confirmConfig.cancelText}
                </button>
                <button
                  onClick={() => closeConfirm(true)}
                  className={`px-5 py-2 rounded-lg text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg cursor-pointer ${
                    confirmConfig.variant === "danger"
                      ? "bg-red-600 hover:bg-red-500 shadow-red-900/30"
                      : "bg-blue-600 hover:bg-blue-500 shadow-blue-900/30"
                  }`}
                >
                  {confirmConfig.confirmText}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 🟢 GLOBAL TOAST CONTAINER */}
      {toasts.length > 0 &&
        createPortal(
          <div className="fixed bottom-6 right-6 z-[99999] flex flex-col gap-2.5 max-w-sm pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-900/95 border border-slate-700 shadow-xl backdrop-blur-md text-xs font-sans text-slate-200 animate-slide-in"
              >
                {t.type === "error" && <ShieldAlert size={15} className="text-red-400 shrink-0" />}
                {t.type === "success" && <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />}
                {t.type === "info" && <Info size={15} className="text-blue-400 shrink-0" />}
                <span className="flex-1 leading-normal">{t.message}</span>
              </div>
            ))}
          </div>,
          document.body
        )}
    </ModalContext.Provider>
  );
};

export const useModal = () => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModal must be used within a ModalProvider");
  }
  return context;
};
