"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, m } from "motion/react";
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";
import { APP_EASE_OUT } from "./app-motion";

export type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "success") => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed z-[70] inset-x-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[360px] flex flex-col gap-2"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const isError = toast.variant === "error";
            const isInfo = toast.variant === "info";
            return (
              <m.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.22, ease: APP_EASE_OUT }}
                role={isError ? "alert" : "status"}
                className={`pointer-events-auto rounded-xl px-3.5 py-2.5 shadow-[0_12px_32px_rgba(20,25,22,0.14)] border flex items-center justify-between gap-2.5 ${
                  isError
                    ? "bg-white border-[#C83E37]/25 text-[#141916]"
                    : isInfo
                    ? "bg-[#141916] border-white/10 text-white"
                    : "bg-white border-[#0D6E52]/25 text-[#141916]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isError ? (
                    <WarningCircle
                      size={18}
                      weight="fill"
                      className="text-[#C83E37] shrink-0"
                    />
                  ) : isInfo ? (
                    <Info
                      size={18}
                      weight="fill"
                      className="text-[#9CE7CB] shrink-0"
                    />
                  ) : (
                    <CheckCircle
                      size={18}
                      weight="fill"
                      className="text-[#0D6E52] shrink-0"
                    />
                  )}
                  <span className="text-xs font-medium leading-snug">
                    {toast.message}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Tutup notifikasi"
                  className={`min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    isInfo
                      ? "text-white/70 hover:text-white hover:bg-white/10"
                      : "text-[#768079] hover:text-[#141916] hover:bg-[#F6F7F4]"
                  }`}
                >
                  <X size={14} weight="regular" />
                </button>
              </m.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
