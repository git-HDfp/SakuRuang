"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "@phosphor-icons/react";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ModalSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            onClick={onClose}
            className="fixed inset-0 bg-[#141916]/40"
          />

          {/* Sheet / Modal Panel */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className={`relative z-10 w-full ${maxWidth} max-h-[92dvh] flex flex-col rounded-t-2xl md:rounded-2xl bg-white border border-[#141916]/[0.08] shadow-[0_12px_32px_rgba(20,25,22,0.12)] overflow-hidden`}
          >
            {/* Mobile Drag Handle */}
            <div className="md:hidden pt-2.5 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-[#141916]/15" />
            </div>

            {/* Header */}
            <div className="px-5 pt-4 pb-3.5 border-b border-[#141916]/[0.08] flex items-start justify-between gap-4 shrink-0">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#141916]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-[#5A655E] mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="min-w-[36px] min-h-[36px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-colors duration-150 cursor-pointer"
              >
                <X size={16} weight="regular" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-5 overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
