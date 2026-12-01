"use client";

import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type MotionValue,
  m,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";

export const EASE_OUT_EXPO: [number, number, number, number] = [
  0.16, 1, 0.3, 1,
];

/**
 * Lightweight IntersectionObserver hook to pause infinite CSS animations offscreen.
 */
export function useOffscreenPause<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setPaused(!entry.isIntersecting);
        }
      },
      { rootMargin: "120px 0px", threshold: 0 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, paused };
}

interface WordRevealProps {
  text: string;
  className?: string;
  trigger?: "mount" | "inView";
  delay?: number;
  stagger?: number;
  outlineWords?: string[];
  accentWords?: string[];
  as?: "h1" | "h2" | "h3" | "p" | "span";
}

export function WordReveal({
  text,
  className = "",
  trigger = "inView",
  delay = 0,
  stagger = 0.036,
  outlineWords = [],
  accentWords = [],
  as = "span",
}: WordRevealProps) {
  const words = useMemo(() => text.split(" "), [text]);

  const outlineSet = useMemo(
    () => new Set(outlineWords.map((w) => w.toLowerCase())),
    [outlineWords]
  );
  const accentSet = useMemo(
    () => new Set(accentWords.map((w) => w.toLowerCase())),
    [accentWords]
  );

  const content = (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => {
          const normalized = word.toLowerCase();
          const isOutline = outlineSet.has(normalized);
          const isAccent = accentSet.has(normalized);
          const wordClass = isOutline
            ? "text-outline-light"
            : isAccent
            ? "text-[#0D6E52]"
            : "";

          return (
            <span
              key={`${word}-${index}`}
              className="inline-block overflow-hidden align-top pb-[0.12em] -mb-[0.12em]"
            >
              <m.span
                initial={{ y: "105%" }}
                {...(trigger === "mount"
                  ? { animate: { y: "0%" } }
                  : {
                      whileInView: { y: "0%" },
                      viewport: { once: true, amount: 0.35 },
                    })}
                transition={{
                  duration: 0.62,
                  delay: delay + index * stagger,
                  ease: EASE_OUT_EXPO,
                }}
                className={`inline-block ${wordClass}`}
              >
                {word}
              </m.span>
              {index < words.length - 1 ? "\u00A0" : ""}
            </span>
          );
        })}
      </span>
    </>
  );

  if (as === "h1") return <h1 className={className}>{content}</h1>;
  if (as === "h2") return <h2 className={className}>{content}</h2>;
  if (as === "h3") return <h3 className={className}>{content}</h3>;
  if (as === "p") return <p className={className}>{content}</p>;
  return <span className={className}>{content}</span>;
}

interface RedactRevealProps {
  children: ReactNode;
  trigger?: "mount" | "inView";
  wordDelay?: number;
  barDelay?: number;
  barTone?: "emerald" | "ink";
  className?: string;
}

export function RedactReveal({
  children,
  trigger = "mount",
  wordDelay = 0.16,
  barDelay = 0.48,
  barTone = "emerald",
  className = "",
}: RedactRevealProps) {
  const prefersReduced = useReducedMotion();
  const barColor = barTone === "emerald" ? "bg-[#0D6E52]" : "bg-[#141916]";

  return (
    <span className={`relative inline-block align-top ${className}`}>
      <span className="inline-block overflow-hidden align-top pb-[0.12em] -mb-[0.12em]">
        <m.span
          initial={{ y: "105%" }}
          {...(trigger === "mount"
            ? { animate: { y: "0%" } }
            : {
                whileInView: { y: "0%" },
                viewport: { once: true, amount: 0.4 },
              })}
          transition={{
            duration: 0.65,
            delay: wordDelay,
            ease: EASE_OUT_EXPO,
          }}
          className="inline-block"
        >
          {children}
        </m.span>
      </span>
      {!prefersReduced && (
        <m.span
          aria-hidden="true"
          initial={{ scaleX: 1 }}
          {...(trigger === "mount"
            ? { animate: { scaleX: 0 } }
            : {
                whileInView: { scaleX: 0 },
                viewport: { once: true, amount: 0.4 },
              })}
          transition={{
            duration: 0.56,
            delay: barDelay,
            ease: EASE_OUT_EXPO,
          }}
          style={{ transformOrigin: "right center" }}
          className={`pointer-events-none absolute -inset-x-[0.06em] top-[0.02em] bottom-[0.04em] rounded-[3px] ${barColor}`}
        />
      )}
    </span>
  );
}

interface DrawRuleProps {
  className?: string;
  delay?: number;
}

export function DrawRule({ className = "", delay = 0 }: DrawRuleProps) {
  return (
    <div className={`w-full overflow-hidden ${className}`}>
      <m.div
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{
          duration: 0.85,
          delay,
          ease: EASE_OUT_EXPO,
        }}
        style={{ transformOrigin: "left center" }}
        className="h-px w-full bg-[#141916]/[0.12]"
      />
    </div>
  );
}

interface ClipRevealProps {
  children: ReactNode;
  className?: string;
  trigger?: "mount" | "inView";
  delay?: number;
}

export function ClipReveal({
  children,
  className = "",
  trigger = "inView",
  delay = 0,
}: ClipRevealProps) {
  return (
    <m.div
      initial={{ opacity: 0, y: 16 }}
      {...(trigger === "mount"
        ? { animate: { opacity: 1, y: 0 } }
        : {
            whileInView: {
              opacity: 1,
              y: 0,
            },
            viewport: { once: true, amount: 0.14 },
          })}
      transition={{
        duration: 0.65,
        delay,
        ease: EASE_OUT_EXPO,
      }}
      className={className}
    >
      {children}
    </m.div>
  );
}

interface MagneticWrapProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

export function MagneticWrap({
  children,
  className = "",
  strength = 0.2,
}: MagneticWrapProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 20, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 260, damping: 20, mass: 0.4 });

  function handlePointerEnter(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReduced || e.pointerType === "touch") return;
    if (ref.current) {
      rectRef.current = ref.current.getBoundingClientRect();
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReduced || e.pointerType === "touch") return;
    const rect = rectRef.current;
    if (!rect) return;
    const offsetX = e.clientX - (rect.left + rect.width / 2);
    const offsetY = e.clientY - (rect.top + rect.height / 2);
    rawX.set(offsetX * strength);
    rawY.set(offsetY * strength);
  }

  function handlePointerLeave() {
    rectRef.current = null;
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <m.div
      ref={ref}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={prefersReduced ? undefined : { x, y }}
      className={`inline-block ${className}`}
    >
      {children}
    </m.div>
  );
}

/**
 * Subtle GPU-composited 3D pointer tilt for desktop showcase cards (zero React re-render).
 */
export function TiltCard({
  children,
  className = "",
  maxTilt = 2.2,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.4 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.4 });

  function handlePointerEnter(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReduced || e.pointerType === "touch") return;
    if (ref.current) {
      rectRef.current = ref.current.getBoundingClientRect();
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReduced || e.pointerType === "touch") return;
    const rect = rectRef.current;
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateY.set(px * maxTilt * 2);
    rawRotateX.set(-py * maxTilt * 2);
  }

  function handlePointerLeave() {
    rectRef.current = null;
    rawRotateX.set(0);
    rawRotateY.set(0);
  }

  return (
    <div style={{ perspective: 1100 }} className={className}>
      <m.div
        ref={ref}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={prefersReduced ? undefined : { rotateX, rotateY }}
      >
        {children}
      </m.div>
    </div>
  );
}

interface ScrubWordProps {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  isHighlight: boolean;
}

function ScrubWord({ word, progress, range, isHighlight }: ScrubWordProps) {
  const opacity = useTransform(progress, range, [0.18, 1]);

  return (
    <m.span
      style={{ opacity }}
      className={isHighlight ? "text-[#0D6E52]" : "text-[#141916]"}
    >
      {word}{" "}
    </m.span>
  );
}

interface ScrollWordScrubProps {
  text: string;
  highlightWords?: string[];
  className?: string;
}

export function ScrollWordScrub({
  text,
  highlightWords = [],
  className = "",
}: ScrollWordScrubProps) {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 0.86", "end 0.46"],
  });

  const words = useMemo(() => text.split(" "), [text]);
  const highlightSet = useMemo(
    () => new Set(highlightWords.map((w) => w.toLowerCase())),
    [highlightWords]
  );

  if (prefersReduced) {
    return (
      <p ref={containerRef} className={className}>
        {words.map((word, idx) => {
          const clean = word.replace(/[.,—–]/g, "").toLowerCase();
          return (
            <span
              key={`${word}-${idx}`}
              className={
                highlightSet.has(clean) ? "text-[#0D6E52]" : "text-[#141916]"
              }
            >
              {word}{" "}
            </span>
          );
        })}
      </p>
    );
  }

  return (
    <p ref={containerRef} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, idx) => {
          const start = idx / words.length;
          const end = Math.min(1, start + 1.8 / words.length);
          const clean = word.replace(/[.,—–]/g, "").toLowerCase();
          return (
            <ScrubWord
              key={`${word}-${idx}`}
              word={word}
              progress={scrollYProgress}
              range={[start, end]}
              isHighlight={highlightSet.has(clean)}
            />
          );
        })}
      </span>
    </p>
  );
}

interface VelocityMarqueeRibbonProps {
  topText: string;
  bottomText: string;
}

export function VelocityMarqueeRibbon({
  topText,
  bottomText,
}: VelocityMarqueeRibbonProps) {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress, scrollY } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const scrollVelocity = useVelocity(scrollY);
  const smoothSkew = useSpring(
    useTransform(scrollVelocity, [-2400, 0, 2400], [-3.5, 0, 3.5]),
    { stiffness: 180, damping: 26, mass: 0.4 }
  );

  // w-max ensures percentage translates smoothly relative to full text width (even at 360px)
  const topX = useTransform(scrollYProgress, [0, 1], ["-18%", "2%"]);
  const bottomX = useTransform(scrollYProgress, [0, 1], ["2%", "-18%"]);

  return (
    <div
      ref={containerRef}
      className="overflow-hidden py-10 sm:py-16 select-none border-y border-[#141916]/[0.08] bg-[#F6F7F4]"
      aria-label={`${topText} ${bottomText}`}
      role="img"
    >
      <m.p
        aria-hidden="true"
        style={prefersReduced ? undefined : { x: topX, skewX: smoothSkew }}
        className="w-max whitespace-nowrap font-semibold tracking-[-0.035em] leading-[1.02] text-[clamp(36px,7.2vw,104px)] text-[#141916]"
      >
        {topText} &nbsp; {topText}
      </m.p>
      <m.p
        aria-hidden="true"
        style={prefersReduced ? undefined : { x: bottomX, skewX: smoothSkew }}
        className="mt-1 w-max whitespace-nowrap font-semibold tracking-[-0.035em] leading-[1.02] text-[clamp(36px,7.2vw,104px)] text-outline-light"
      >
        {bottomText} &nbsp; {bottomText}
      </m.p>
    </div>
  );
}

interface CountUpMetricProps {
  target: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Zero-rerender count-up metric using direct DOM textContent updates via rAF.
 */
export function CountUpMetric({
  target,
  prefix = "",
  suffix = "",
  durationMs = 950,
  className = "",
}: CountUpMetricProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.6 });

  useEffect(() => {
    const node = ref.current;
    if (!node || !isInView) return;
    if (prefersReduced || target === 0) {
      node.textContent = `${prefix}${target}${suffix}`;
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (ref.current) {
        ref.current.textContent = `${prefix}${Math.round(target * eased)}${suffix}`;
      }
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isInView, prefersReduced, target, prefix, suffix, durationMs]);

  return (
    <span ref={ref} className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {target}
      {suffix}
    </span>
  );
}

export interface ProgressRailSection {
  id: string;
  number: string;
  label: string;
}

interface SectionProgressRailProps {
  sections: ProgressRailSection[];
}

function DesktopProgressRailInner({ sections }: SectionProgressRailProps) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? "");
  const { scrollYProgress } = useScroll();
  const scaleY = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    mass: 0.3,
  });

  useEffect(() => {
    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-30% 0px -45% 0px",
        threshold: [0.1, 0.35, 0.6],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="Page progress"
      className="hidden xl:flex fixed left-5 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-4"
    >
      <div className="relative h-24 w-px bg-[#141916]/[0.12] rounded-full overflow-hidden">
        <m.div
          style={{ scaleY, transformOrigin: "top center" }}
          className="absolute inset-0 bg-[#0D6E52]"
        />
      </div>
      <ul className="flex flex-col gap-2.5">
        {sections.map((sec) => {
          const isActive = activeId === sec.id;
          return (
            <li key={sec.id}>
              <a
                href={`#${sec.id}`}
                title={`${sec.number} — ${sec.label}`}
                aria-current={isActive ? "true" : undefined}
                className={`group flex items-center gap-2 font-mono text-[10px] tabular-nums transition-colors duration-200 ${
                  isActive
                    ? "text-[#0D6E52] font-medium"
                    : "text-[#768079] hover:text-[#141916]"
                }`}
              >
                <span
                  className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                    isActive
                      ? "w-4 bg-[#0D6E52]"
                      : "w-1.5 bg-[#141916]/20 group-hover:bg-[#141916]/50"
                  }`}
                />
                <span>{sec.number}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Only mounts scroll & intersection observers on xl+ screens (>=1280px).
 */
export function SectionProgressRail({ sections }: SectionProgressRailProps) {
  const [isXl, setIsXl] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    setIsXl(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsXl(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  if (!isXl) return null;
  return <DesktopProgressRailInner sections={sections} />;
}
