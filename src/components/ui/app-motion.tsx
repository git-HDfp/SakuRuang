"use client";

import { useEffect, useRef } from "react";
import { m } from "motion/react";
import { cn, formatIDR } from "@/lib/format";

export const APP_EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const APP_EASE_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const APP_SPRING = {
  type: "spring" as const,
  stiffness: 360,
  damping: 30,
};

export function PageSectionReveal({
  children,
  className,
  index = 0,
  delay,
}: {
  children: React.ReactNode;
  className?: string;
  index?: number;
  delay?: number;
}) {
  const resolvedDelay = delay ?? Math.min(index * 0.04, 0.24);

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: resolvedDelay,
        ease: APP_EASE_OUT,
      }}
      className={className}
    >
      {children}
    </m.div>
  );
}

/**
 * GPU-composited progress bar using scaleX instead of layout-reflowing width%.
 */
export function AnimatedProgressBar({
  percentage,
  colorClass = "bg-[#0D6E52]",
  barColor,
  trackClass = "bg-[#EFEFE9]",
  heightClass = "h-2",
  delay = 0.06,
  className,
}: {
  percentage: number;
  colorClass?: string;
  barColor?: string;
  trackClass?: string;
  heightClass?: string;
  delay?: number;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percentage));
  const targetScale = clamped / 100;

  return (
    <div
      className={cn(
        "w-full rounded-full overflow-hidden",
        heightClass,
        trackClass,
        className
      )}
    >
      <m.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: targetScale }}
        transition={{
          duration: 0.55,
          delay,
          ease: APP_EASE_EXPO,
        }}
        style={{
          transformOrigin: "left center",
          ...(barColor ? { backgroundColor: barColor } : undefined),
        }}
        className={cn(
          "h-full w-full rounded-full",
          barColor ? undefined : colorClass
        )}
      />
    </div>
  );
}

/**
 * Zero-rerender rolling financial counter using direct DOM textContent + rAF.
 */
export function AnimatedNumber({
  value,
  formatter = formatIDR,
  durationMs = 420,
  className,
}: {
  value: number;
  formatter?: (n: number) => string;
  durationMs?: number;
  className?: string;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const node = spanRef.current;
    if (!node) return;

    const from = prevValueRef.current;
    const to = value;
    prevValueRef.current = to;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || from === to) {
      node.textContent = formatter(to);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      if (spanRef.current) {
        spanRef.current.textContent = formatter(current);
      }
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, formatter, durationMs]);

  return (
    <span ref={spanRef} className={cn("font-mono tabular-nums", className)}>
      {formatter(value)}
    </span>
  );
}
