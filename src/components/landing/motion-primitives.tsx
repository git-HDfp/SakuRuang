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
} from "motion/react";

export const EASE_OUT_EXPO: [number, number, number, number] = [
  0.16, 1, 0.3, 1,
];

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
  stagger = 0.042,
  outlineWords = [],
  accentWords = [],
  as = "span",
}: WordRevealProps) {
  const prefersReduced = useReducedMotion();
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
                initial={prefersReduced ? false : { y: "108%" }}
                {...(trigger === "mount"
                  ? { animate: { y: "0%" } }
                  : {
                      whileInView: { y: "0%" },
                      viewport: { once: true, amount: 0.35 },
                    })}
                transition={{
                  duration: 0.78,
                  delay: delay + index * stagger,
                  ease: EASE_OUT_EXPO,
                }}
                className={`inline-block will-change-transform ${wordClass}`}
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
  wordDelay = 0.28,
  barDelay = 0.78,
  barTone = "emerald",
  className = "",
}: RedactRevealProps) {
  const prefersReduced = useReducedMotion();
  const barColor = barTone === "emerald" ? "bg-[#0D6E52]" : "bg-[#141916]";

  return (
    <span className={`relative inline-block align-top ${className}`}>
      <span className="inline-block overflow-hidden align-top pb-[0.12em] -mb-[0.12em]">
        <m.span
          initial={prefersReduced ? false : { y: "108%" }}
          {...(trigger === "mount"
            ? { animate: { y: "0%" } }
            : {
                whileInView: { y: "0%" },
                viewport: { once: true, amount: 0.4 },
              })}
          transition={{
            duration: 0.82,
            delay: wordDelay,
            ease: EASE_OUT_EXPO,
          }}
          className="inline-block will-change-transform"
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
            duration: 0.65,
            delay: barDelay,
            ease: EASE_OUT_EXPO,
          }}
          style={{ transformOrigin: "right center" }}
          className={`pointer-events-none absolute -inset-x-[0.06em] top-[0.02em] bottom-[0.04em] rounded-[3px] will-change-transform ${barColor}`}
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
  const prefersReduced = useReducedMotion();

  return (
    <div className={`w-full overflow-hidden ${className}`}>
      <m.div
        initial={prefersReduced ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{
          duration: 0.95,
          delay,
          ease: EASE_OUT_EXPO,
        }}
        style={{ transformOrigin: "left center" }}
        className="h-px w-full bg-[#141916]/[0.12] will-change-transform"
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
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      initial={{ clipPath: "inset(16% 0% 0% 0%)", opacity: 0, y: 18 }}
      {...(trigger === "mount"
        ? { animate: { clipPath: "inset(0% 0% 0% 0%)", opacity: 1, y: 0 } }
        : {
            whileInView: {
              clipPath: "inset(0% 0% 0% 0%)",
              opacity: 1,
              y: 0,
            },
            viewport: { once: true, amount: 0.16 },
          })}
      transition={{
        duration: 0.95,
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
  strength = 0.22,
}: MagneticWrapProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 20, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 260, damping: 20, mass: 0.4 });

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReduced || e.pointerType === "touch") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const offsetX = e.clientX - (rect.left + rect.width / 2);
    const offsetY = e.clientY - (rect.top + rect.height / 2);
    rawX.set(offsetX * strength);
    rawY.set(offsetY * strength);
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <m.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={prefersReduced ? undefined : { x, y }}
      className={`inline-block will-change-transform ${className}`}
    >
      {children}
    </m.div>
  );
}

interface ScrubWordProps {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  isHighlight: boolean;
}

function ScrubWord({ word, progress, range, isHighlight }: ScrubWordProps) {
  const opacity = useTransform(progress, range, [0.16, 1]);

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
    offset: ["start 0.86", "end 0.44"],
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
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const topX = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);
  const bottomX = useTransform(scrollYProgress, [0, 1], ["6%", "-8%"]);

  return (
    <div
      ref={containerRef}
      className="overflow-hidden py-10 sm:py-16 select-none border-y border-[#141916]/[0.08] bg-[#F6F7F4]"
      aria-label={`${topText} ${bottomText}`}
      role="img"
    >
      <m.p
        aria-hidden="true"
        style={prefersReduced ? undefined : { x: topX }}
        className="whitespace-nowrap font-semibold tracking-[-0.035em] leading-[1.02] text-[clamp(38px,7.2vw,108px)] text-[#141916] will-change-transform"
      >
        {topText} &nbsp; {topText}
      </m.p>
      <m.p
        aria-hidden="true"
        style={prefersReduced ? undefined : { x: bottomX }}
        className="mt-1 whitespace-nowrap font-semibold tracking-[-0.035em] leading-[1.02] text-[clamp(38px,7.2vw,108px)] text-outline-light will-change-transform"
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

export function CountUpMetric({
  target,
  prefix = "",
  suffix = "",
  durationMs = 1100,
  className = "",
}: CountUpMetricProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.6 });
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReduced ? target : 0
  );

  useEffect(() => {
    if (!isInView) return;
    if (prefersReduced || target === 0) {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(target * eased));

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isInView, prefersReduced, target, durationMs]);

  return (
    <span ref={ref} className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {displayValue}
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

export function SectionProgressRail({ sections }: SectionProgressRailProps) {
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
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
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
