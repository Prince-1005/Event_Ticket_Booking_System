import React, { createContext, useCallback, useContext, useState } from "react";
import { X } from "lucide-react";

interface ToastMessage {
  id: number;
  title: string;
  description: string;
  tone: "success" | "error" | "info";
}

interface ToastContextValue {
  notify: (title: string, description: string, tone?: ToastMessage["tone"]) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description: string, tone: ToastMessage["tone"] = "info") => {
      // Avoid displaying toasts behind or over modal top-layer dialogs
      if (typeof document !== "undefined" && document.querySelector("dialog[open]")) {
        return;
      }
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => {
          const accentClass =
            t.tone === "error"
              ? "border-[var(--status-error)] shadow-[5px_5px_0_var(--status-error)]"
              : t.tone === "success"
                ? "border-[var(--status-success)] shadow-[5px_5px_0_var(--status-success)]"
                : "border-[var(--border-ink)] shadow-[5px_5px_0_var(--border-ink)]";
          return (
            <div
              key={t.id}
              className={`pointer-events-auto border-2 bg-[var(--bg-surface)] text-[var(--ink)] p-3.5 flex items-start justify-between gap-3 ${accentClass}`}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="font-mono-tech text-xs font-extrabold uppercase">{t.title}</div>
                <p className="text-xs text-[var(--ink-muted)] break-words">{t.description}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(t.id)}
                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center border-2 border-[var(--border-ink)] bg-[var(--bg-surface-alt)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
