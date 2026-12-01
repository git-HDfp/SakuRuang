"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Trash, Warning, X } from "@phosphor-icons/react";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface ConfirmDialogDetailItem {
  label: string;
  value: string;
  mono?: boolean;
  tone?: "default" | "danger" | "positive";
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  detailItems,
  warningNote,
  confirmLabel = "Ya, Hapus",
  cancelLabel = "Batal",
  variant = "danger",
  isPending = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  detailItems?: ConfirmDialogDetailItem[];
  warningNote?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning";
  isPending?: boolean;
}) {
  useEffect(() => {
    if (!open || isPending) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isPending, onClose]);

  const isDanger = variant === "danger";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            onClick={() => {
              if (!isPending) onClose();
            }}
            className="fixed inset-0 bg-[#141916]/45"
          />

          {/* Dialog Panel */}
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-desc"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="relative z-10 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white border border-[#141916]/[0.08] shadow-[0_16px_40px_rgba(20,25,22,0.16)] overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-2.5 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-[#141916]/15" />
            </div>

            <div className="p-5 space-y-4">
              {/* Top Row: Icon + Heading + Close */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isDanger
                        ? "bg-[#C83E37]/12 text-[#C83E37]"
                        : "bg-[#C4781A]/15 text-[#C4781A]"
                    }`}
                  >
                    {isDanger ? (
                      <Trash size={20} weight="duotone" />
                    ) : (
                      <Warning size={20} weight="duotone" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="confirm-dialog-title"
                      className="text-base font-semibold tracking-tight text-[#141916]"
                    >
                      {title}
                    </h2>
                    <p
                      id="confirm-dialog-desc"
                      className="text-xs text-[#5A655E] mt-1 leading-relaxed"
                    >
                      {description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={onClose}
                  aria-label="Tutup konfirmasi"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] disabled:opacity-50 text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X size={16} weight="regular" />
                </button>
              </div>

              {/* Target Item Details */}
              {detailItems && detailItems.length > 0 && (
                <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.07] p-3.5 space-y-2">
                  {detailItems.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-[#5A655E] shrink-0">
                        {item.label}
                      </span>
                      <span
                        className={`text-right font-semibold truncate ${
                          item.mono ? "font-mono tabular-nums" : ""
                        } ${
                          item.tone === "danger"
                            ? "text-[#C83E37]"
                            : item.tone === "positive"
                            ? "text-[#0D6E52]"
                            : "text-[#141916]"
                        }`}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Consequence Warning Note */}
              {warningNote && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                    isDanger
                      ? "bg-[#C83E37]/[0.07] border-[#C83E37]/20 text-[#9B2C26]"
                      : "bg-[#C4781A]/[0.08] border-[#C4781A]/20 text-[#8F560E]"
                  }`}
                >
                  {warningNote}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={onClose}
                  className="min-h-[44px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] disabled:opacity-50 text-[#141916] border border-[#141916]/[0.1] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {cancelLabel}
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={onConfirm}
                  className={`min-h-[44px] rounded-lg disabled:opacity-50 text-white px-5 py-2 text-xs font-semibold active:scale-[0.98] transition-[background-color,transform,opacity] duration-150 cursor-pointer ${
                    isDanger
                      ? "bg-[#C83E37] hover:bg-[#A9322C]"
                      : "bg-[#C4781A] hover:bg-[#A46313]"
                  }`}
                >
                  {isPending ? "Memproses..." : confirmLabel}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
