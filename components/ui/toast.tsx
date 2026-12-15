"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "./button";

type ToastType = "success" | "error" | "info";

interface ToastMessage {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

interface ToastContextType {
  toast: (options: { type?: ToastType; title?: string; message: string }) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({
      type = "info",
      title,
      message,
    }: {
      type?: ToastType;
      title?: string;
      message: string;
    }) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, type, title, message }]);

      setTimeout(() => {
        removeToast(id);
      }, 4500);
    },
    [removeToast]
  );

  const success = (message: string, title?: string) =>
    addToast({ type: "success", title, message });
  const error = (message: string, title?: string) =>
    addToast({ type: "error", title, message });
  const info = (message: string, title?: string) =>
    addToast({ type: "info", title, message });

  return (
    <ToastContext.Provider value={{ toast: addToast, success, error, info }}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex items-start gap-3 p-4 rounded-md shadow-editorial-lg border text-sm bg-parchment cf-animate-enter",
              t.type === "success" && "border-semantic-green-border text-ink",
              t.type === "error" && "border-semantic-red-border text-ink",
              t.type === "info" && "border-stone text-ink"
            )}
          >
            {t.type === "success" && (
              <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-semantic-green flex-shrink-0 mt-0.5" />
            )}
            {t.type === "error" && (
              <AlertCircle aria-hidden="true" className="w-5 h-5 text-semantic-red flex-shrink-0 mt-0.5" />
            )}
            {t.type === "info" && (
              <Info aria-hidden="true" className="w-5 h-5 text-semantic-info flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              {t.title && <div className="font-semibold text-ink">{t.title}</div>}
              <div className="text-muted text-xs mt-0.5 leading-snug">{t.message}</div>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => removeToast(t.id)}
              className="text-muted hover:text-ink p-1 rounded-sm min-w-[28px] min-h-[28px] inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
