"use client";

import { useEffect } from "react";
import {
  AnimatePresence,
  type PanInfo,
  m,
  useDragControls,
} from "motion/react";
import { X } from "@phosphor-icons/react";
import { APP_EASE_OUT } from "./app-motion";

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
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) {
    if (info.offset.y > 85 || info.velocity.y > 450) {
      onClose();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          {/* Backdrop */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: APP_EASE_OUT }}
            onClick={onClose}
            className="fixed inset-0 bg-[#141916]/45"
          />

          {/* Sheet / Modal Panel */}
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.24, ease: APP_EASE_OUT }}
            className={`relative z-10 w-full ${maxWidth} max-h-[92dvh] flex flex-col rounded-t-2xl md:rounded-2xl bg-white border border-[#141916]/[0.08] shadow-[0_16px_44px_rgba(20,25,22,0.16)] overflow-hidden`}
          >
            {/* Mobile Swipe Handle + Header (touch drag region) */}
            <div
              onPointerDown={(e) => {
                if (window.innerWidth < 768) {
                  dragControls.start(e);
                }
              }}
              className="shrink-0 touch-none md:touch-auto select-none md:select-auto"
            >
              <div className="md:hidden pt-3 pb-1 flex justify-center cursor-grab active:cursor-grabbing">
                <span className="w-10 h-1 rounded-full bg-[#141916]/20" />
              </div>

              <div className="px-5 pt-3 md:pt-4 pb-3.5 border-b border-[#141916]/[0.08] flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-[#141916]">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-xs text-[#5A655E] mt-0.5 leading-relaxed">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Tutup"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl sm:rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.96] text-[#5A655E] hover:text-[#141916] flex items-center justify-center shrink-0 transition-[background-color,color,transform] duration-150 cursor-pointer"
                >
                  <X size={17} weight="regular" />
                </button>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="p-5 pb-safe md:pb-5 overflow-y-auto overscroll-contain">
              {children}
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
