"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeClosed } from "@phosphor-icons/react";
import { formatIDR } from "@/lib/format";

interface BalanceVisibilityContextValue {
  isVisible: boolean;
  toggle: () => void;
  show: () => void;
  hide: () => void;
}

const BalanceVisibilityContext = createContext<BalanceVisibilityContextValue>({
  isVisible: false,
  toggle: () => {},
  show: () => {},
  hide: () => {},
});

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function BalanceVisibilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Selalu mulai tertutup (false) setiap buka / refresh halaman demi privasi
  const [isVisible, setIsVisible] = useState(false);

  const toggle = useCallback(() => {
    setIsVisible((prev) => !prev);
  }, []);

  const show = useCallback(() => {
    setIsVisible(true);
  }, []);

  const hide = useCallback(() => {
    setIsVisible(false);
  }, []);

  const value = useMemo(
    () => ({ isVisible, toggle, show, hide }),
    [isVisible, toggle, show, hide]
  );

  return (
    <BalanceVisibilityContext.Provider value={value}>
      {children}
    </BalanceVisibilityContext.Provider>
  );
}

export function useBalanceVisibility(): BalanceVisibilityContextValue {
  return useContext(BalanceVisibilityContext);
}

export function BalanceToggleButton({
  variant = "surface",
  showLabel = true,
  className = "",
}: {
  variant?: "hero" | "surface" | "icon";
  showLabel?: boolean;
  className?: string;
}) {
  const { isVisible, toggle } = useBalanceVisibility();

  const label = isVisible ? "Sembunyikan saldo" : "Tampilkan saldo";
  const shortLabel = isVisible ? "Tutup saldo" : "Lihat saldo";

  const baseStyles =
    variant === "hero"
      ? "min-h-[34px] rounded-lg bg-white/12 hover:bg-white/20 active:scale-[0.97] text-white border border-white/15 px-2.5 py-1.5 text-xs font-medium"
      : variant === "icon"
      ? "min-w-[40px] min-h-[40px] rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.96] border border-[#141916]/[0.08] text-[#141916]"
      : "min-h-[36px] rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.97] border border-[#141916]/[0.09] text-[#141916] px-2.5 py-1.5 text-xs font-medium";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isVisible}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center gap-1.5 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer select-none ${baseStyles} ${className}`}
    >
      <span className="relative w-4 h-4 flex items-center justify-center shrink-0">
        <AnimatePresence mode="wait" initial={false}>
          {isVisible ? (
            <motion.span
              key="eye-open"
              initial={{ opacity: 0, scale: 0.72, rotate: -14 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.72, rotate: 14 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="flex items-center justify-center"
            >
              <Eye
                size={15}
                weight="duotone"
                className={variant === "hero" ? "text-[#9CE7CB]" : "text-[#0D6E52]"}
              />
            </motion.span>
          ) : (
            <motion.span
              key="eye-closed"
              initial={{ opacity: 0, scale: 0.72, rotate: 14 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.72, rotate: -14 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="flex items-center justify-center"
            >
              <EyeClosed
                size={15}
                weight="duotone"
                className={variant === "hero" ? "text-white/85" : "text-[#5A655E]"}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      {showLabel && variant !== "icon" && (
        <span className="whitespace-nowrap">{shortLabel}</span>
      )}
    </button>
  );
}

/**
 * Menampilkan nominal Rupiah dengan animasi GPU-composited Blur-Shutter Reveal.
 * 100% client-side, nol beban server, dan zero layout shift.
 */
export function MaskedMoney({
  amount,
  prefix = "",
  suffix = "",
  maskLength = 6,
  tone = "dark",
  className = "",
}: {
  amount: number;
  prefix?: string;
  suffix?: string;
  maskLength?: number;
  tone?: "dark" | "light";
  className?: string;
}) {
  const { isVisible } = useBalanceVisibility();
  const formatted = `${prefix}${formatIDR(amount)}${suffix}`;
  const dots = "•".repeat(maskLength);

  return (
    <span
      className={`inline-grid items-center align-baseline font-mono tabular-nums ${className}`}
    >
      {/* Layer Nilai Asli */}
      <span
        aria-hidden={!isVisible}
        className={`col-start-1 row-start-1 transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
          isVisible
            ? "opacity-100 translate-y-0 blur-0"
            : "opacity-0 translate-y-1 blur-[10px] pointer-events-none select-none"
        }`}
      >
        {formatted}
      </span>

      {/* Layer Samaran (Shutter Mask) */}
      <span
        aria-label={isVisible ? undefined : "Nominal disembunyikan"}
        aria-hidden={isVisible}
        className={`col-start-1 row-start-1 inline-flex items-center gap-1 transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
          isVisible
            ? "opacity-0 -translate-y-1 blur-[6px] pointer-events-none select-none"
            : "opacity-100 translate-y-0 blur-0"
        }`}
      >
        <span className="opacity-70">{prefix}Rp</span>
        <span
          className={`tracking-[0.14em] rounded-md px-1.5 py-0.5 text-[0.82em] leading-none ${
            tone === "light"
              ? "bg-white/14 text-white/90"
              : "bg-[#141916]/[0.07] text-[#5A655E]"
          }`}
        >
          {dots}
        </span>
      </span>
    </span>
  );
}
