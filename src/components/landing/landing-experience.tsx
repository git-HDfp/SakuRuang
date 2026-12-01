"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  domMax,
  m,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowsLeftRight,
  Backspace,
  Calculator,
  ChartBar,
  Check,
  FileText,
  LockKey,
  Receipt,
  ShieldCheck,
  User,
  UsersThree,
  Vault,
  Wallet,
} from "@phosphor-icons/react";
import { evaluateMathExpression } from "@/lib/calculator/evaluator";
import { formatIDR } from "@/lib/format";
import {
  ClipReveal,
  CountUpMetric,
  DrawRule,
  EASE_OUT_EXPO,
  MagneticWrap,
  type ProgressRailSection,
  RedactReveal,
  ScrollWordScrub,
  SectionProgressRail,
  VelocityMarqueeRibbon,
  WordReveal,
} from "./motion-primitives";
import { FlowRoutingHub } from "./flow-routing-hub";

interface SpacePreviewData {
  id: "personal" | "family";
  label: string;
  subtitle: string;
  totalBalance: number;
  monthDeltaLabel: string;
  income: number;
  expense: number;
  wallets: Array<{
    name: string;
    kind: string;
    balance: number;
    share: number;
  }>;
  monthlyBars: Array<{
    month: string;
    income: number;
    expense: number;
    ratio: number;
  }>;
  transactions: Array<{
    id: string;
    title: string;
    meta: string;
    amount: number;
    type: "expense" | "income" | "transfer";
  }>;
}

const PREVIEW_SPACES: Record<"personal" | "family", SpacePreviewData> = {
  personal: {
    id: "personal",
    label: "Ruang pribadi",
    subtitle: "Buku kas harian · Oktober 2026",
    totalBalance: 14850000,
    monthDeltaLabel: "+8% vs September",
    income: 9500000,
    expense: 4120000,
    wallets: [
      { name: "BCA Utama", kind: "Bank", balance: 10200000, share: 69 },
      { name: "GoPay Harian", kind: "E-wallet", balance: 3150000, share: 21 },
      { name: "Dompet Tunai", kind: "Tunai", balance: 1500000, share: 10 },
    ],
    monthlyBars: [
      { month: "Mei", income: 8800000, expense: 4900000, ratio: 0.62 },
      { month: "Jun", income: 9200000, expense: 5300000, ratio: 0.68 },
      { month: "Jul", income: 9100000, expense: 4450000, ratio: 0.56 },
      { month: "Agu", income: 9500000, expense: 4820000, ratio: 0.64 },
      { month: "Sep", income: 9300000, expense: 4480000, ratio: 0.59 },
      { month: "Okt", income: 9500000, expense: 4120000, ratio: 0.84 },
    ],
    transactions: [
      {
        id: "p-1",
        title: "Makan siang & kopi",
        meta: "Makan · GoPay Harian · 14 Okt",
        amount: 68500,
        type: "expense",
      },
      {
        id: "p-2",
        title: "Pindah ke kantong tabungan",
        meta: "Transfer · BCA Utama → Tabungan · 12 Okt",
        amount: 1500000,
        type: "transfer",
      },
      {
        id: "p-3",
        title: "Proyek desain lepas",
        meta: "Pemasukan · BCA Utama · 10 Okt",
        amount: 2400000,
        type: "income",
      },
    ],
  },
  family: {
    id: "family",
    label: "Kas rumah · 2 anggota",
    subtitle: "Ruang keluarga · Oktober 2026",
    totalBalance: 22640000,
    monthDeltaLabel: "+14% vs September",
    income: 16000000,
    expense: 8360000,
    wallets: [
      { name: "Rekening Rumah", kind: "Bank", balance: 14200000, share: 63 },
      { name: "Kas Belanja", kind: "E-wallet", balance: 5940000, share: 26 },
      { name: "Amplop Tunai", kind: "Tunai", balance: 2500000, share: 11 },
    ],
    monthlyBars: [
      { month: "Mei", income: 14500000, expense: 8900000, ratio: 0.58 },
      { month: "Jun", income: 15200000, expense: 9100000, ratio: 0.66 },
      { month: "Jul", income: 15000000, expense: 8400000, ratio: 0.62 },
      { month: "Agu", income: 15800000, expense: 9450000, ratio: 0.72 },
      { month: "Sep", income: 15600000, expense: 8720000, ratio: 0.68 },
      { month: "Okt", income: 16000000, expense: 8360000, ratio: 0.92 },
    ],
    transactions: [
      {
        id: "f-1",
        title: "Belanja sayur & buah mingguan",
        meta: "Belanja rumah · Kas Belanja · oleh Nadia",
        amount: 342000,
        type: "expense",
      },
      {
        id: "f-2",
        title: "Token listrik & air bulanan",
        meta: "Tagihan · Rekening Rumah · oleh Raka",
        amount: 615000,
        type: "expense",
      },
      {
        id: "f-3",
        title: "Setoran kas bulanan berdua",
        meta: "Pemasukan · Rekening Rumah · 01 Okt",
        amount: 8000000,
        type: "income",
      },
    ],
  },
};

const CALC_PRESETS = [
  { label: "Belanja pasar", expr: "45000*2+18500" },
  { label: "Bagi tagihan 4 orang", expr: "340000/4" },
  { label: "Kopi + parkir", expr: "32000+28000+5000" },
];

const BUDGET_SAMPLES = [
  { name: "Makan & kopi harian", spent: 1280000, limit: 2000000, pct: 64 },
  { name: "Belanja kebutuhan rumah", spent: 2050000, limit: 2500000, pct: 82 },
  { name: "Transportasi & bensin", spent: 410000, limit: 1000000, pct: 41 },
];

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Buat akun dengan email",
    description:
      "Daftar dengan nama, email, dan kata sandi. Ruang pribadi, dompet utama, dan 10 kategori dasar langsung siap dipakai tanpa pengaturan rumit.",
  },
  {
    number: "02",
    title: "Atur kantong dan catat harian",
    description:
      "Masukkan saldo tiap rekening, e-wallet, atau tunai. Gunakan kalkulator langsung pada kolom nominal setiap kali mencatat belanja.",
  },
  {
    number: "03",
    title: "Tautkan ruang keluarga kapan saja",
    description:
      "Buat ruang bersama untuk kas rumah tangga dan bagikan kode 8 karakter ke pasangan. Catatan pribadi Anda tetap terpisah.",
  },
];

const EVERYDAY_MOMENTS = [
  {
    index: "01",
    title: "Catat di kasir.",
    body: "Jumlahkan beberapa belanjaan langsung di kolom nominal tanpa membuka aplikasi kalkulator terpisah.",
    tag: "Kalkulator nominal",
    metric: "Rp 108.500",
  },
  {
    index: "02",
    title: "Pisah kantong.",
    body: "Rekening bank, e-wallet, dan dompet tunai tercatat terpisah — transfer antar kantong tidak mengacaukan laporan.",
    tag: "Transfer murni",
    metric: "Beban Rp 0",
  },
  {
    index: "03",
    title: "Kas berdua.",
    body: "Bagikan ruang keluarga dengan kode 8 karakter. Tagihan rumah transparan, tabungan pribadi tetap milik sendiri.",
    tag: "Isolasi ruang",
    metric: "2 ruang terpisah",
  },
  {
    index: "04",
    title: "Patungan santai.",
    body: "Bagi rata atau persentase untuk makan bersama, lalu tandai siapa yang sudah lunas dalam satu tampilan rapi.",
    tag: "Split bill",
    metric: "Lunas terlacak",
  },
  {
    index: "05",
    title: "Tutup bulan.",
    body: "Pantau batas aman belanja harian sebelum gajian berikutnya dan ekspor arsip mutasi ke PDF, Excel, atau CSV.",
    tag: "Arsip laporan",
    metric: "PDF · XLS · CSV",
  },
];

const MARQUEE_ROW_A = [
  "BCA Utama · Bank",
  "GoPay Harian · E-Wallet",
  "Kas Rumah · Ruang Keluarga",
  "Kalkulator Nominal Langsung",
  "Transfer Murni · Beban Rp 0",
  "Batas Aman Harian",
  "Patungan Tagihan Otomatis",
  "Ekspor PDF · Excel · CSV",
];

const MARQUEE_ROW_B = [
  "100% Isolasi Ruang Pribadi",
  "Kode Undangan 8 Karakter",
  "Lampiran Foto Struk Belanja",
  "Arus Kas 6 Bulan Interaktif",
  "10+ Kategori Siap Pakai",
  "Tanpa Iklan & Tanpa Gangguan",
  "Multi-Kantong Real-Time",
  "Anggaran Per Kategori",
];

const PROGRESS_SECTIONS: ProgressRailSection[] = [
  { id: "beranda", number: "00", label: "Beranda" },
  { id: "manifesto", number: "01", label: "Kenapa SakuRuang" },
  { id: "ekosistem", number: "02", label: "Arsitektur" },
  { id: "fitur", number: "03", label: "Fungsi utama" },
  { id: "alur", number: "04", label: "Cara kerja" },
  { id: "privasi", number: "05", label: "Privasi ruang" },
];

export function LandingExperience({ isLoggedIn }: { isLoggedIn: boolean }) {
  const prefersReduced = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  const [isScrolled, setIsScrolled] = useState(false);
  const [showHeaderCta, setShowHeaderCta] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activeSpaceKey, setActiveSpaceKey] = useState<"personal" | "family">(
    "personal"
  );
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(5);
  const [calcExpr, setCalcExpr] = useState<string>("45000*2+18500");
  const [splitMethod, setSplitMethod] = useState<"equal" | "percentage">(
    "equal"
  );
  const [paidMembers, setPaidMembers] = useState<Record<string, boolean>>({
    Raka: true,
    Nadia: true,
    Bima: false,
  });
  const [activeStep, setActiveStep] = useState<number>(0);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 24);
    setShowHeaderCta(latest > 320);
  });

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const heroMainY = useTransform(heroProgress, [0, 1], [0, -28]);
  const heroFloatTopY = useTransform(heroProgress, [0, 1], [0, -56]);
  const heroFloatBottomY = useTransform(heroProgress, [0, 1], [0, -40]);

  const space = PREVIEW_SPACES[activeSpaceKey];
  const selectedBar =
    space.monthlyBars[selectedMonthIndex] ?? space.monthlyBars[5];

  const calcResult = useMemo(() => {
    const res = evaluateMathExpression(calcExpr);
    return res.valid ? res.value : 0;
  }, [calcExpr]);

  const splitTotal = 360000;
  const splitRows = useMemo(() => {
    if (splitMethod === "equal") {
      return [
        { name: "Raka", share: 120000, pct: 33 },
        { name: "Nadia", share: 120000, pct: 33 },
        { name: "Bima", share: 120000, pct: 34 },
      ];
    }
    return [
      { name: "Raka", share: 180000, pct: 50 },
      { name: "Nadia", share: 108000, pct: 30 },
      { name: "Bima", share: 72000, pct: 20 },
    ];
  }, [splitMethod]);

  function appendCalcToken(token: string) {
    setCalcExpr((prev) => {
      if (prev.length >= 24) return prev;
      return `${prev}${token}`;
    });
  }

  function backspaceCalc() {
    setCalcExpr((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
  }

  function togglePaid(name: string) {
    setPaidMembers((prev) => ({ ...prev, [name]: !prev[name] }));
  }

  function scrollCarousel(direction: "prev" | "next") {
    const el = carouselRef.current;
    if (!el) return;
    const distance = Math.min(420, el.clientWidth * 0.82);
    el.scrollBy({
      left: direction === "next" ? distance : -distance,
      behavior: "smooth",
    });
  }

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domMax}>
        <div className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col justify-between overflow-x-clip">
          {/* Desktop Editorial Section Progress Rail */}
          <SectionProgressRail sections={PROGRESS_SECTIONS} />

          {/* Smart Scroll-Aware Editorial Header */}
          <header
            className={`fixed inset-x-0 top-0 z-40 h-16 transition-[background-color,backdrop-filter,border-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isScrolled || mobileMenuOpen
                ? "bg-[#F6F7F4]/92 backdrop-blur-md border-b border-[#141916]/[0.08]"
                : "bg-transparent border-b border-transparent"
            }`}
          >
            <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
              <Link
                href="/"
                className="flex items-center gap-2.5 shrink-0"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center transition-transform duration-300 hover:scale-105">
                  <Vault size={18} weight="regular" />
                </div>
                <span className="text-base font-semibold tracking-tight text-[#141916]">
                  SakuRuang
                </span>
              </Link>

              <nav
                aria-label="Navigasi utama"
                className="hidden md:flex items-center gap-7 text-sm text-[#5A655E]"
              >
                <a
                  href="#manifesto"
                  className="ulink hover:text-[#141916]"
                >
                  Kenapa SakuRuang
                </a>
                <a
                  href="#ekosistem"
                  className="ulink hover:text-[#141916]"
                >
                  Arsitektur
                </a>
                <a href="#fitur" className="ulink hover:text-[#141916]">
                  Fitur
                </a>
                <a href="#alur" className="ulink hover:text-[#141916]">
                  Cara kerja
                </a>
                <a href="#privasi" className="ulink hover:text-[#141916]">
                  Privasi ruang
                </a>
              </nav>

              <div className="flex items-center gap-3">
                {isLoggedIn ? (
                  <Link
                    href="/dashboard"
                    className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium transition-[background-color,transform] duration-200"
                  >
                    <span>Buka dashboard</span>
                    <ArrowRight size={14} weight="regular" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="hidden sm:inline-block ulink text-sm font-medium text-[#5A655E] hover:text-[#141916]"
                    >
                      Masuk
                    </Link>
                    <div
                      className={`transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        showHeaderCta
                          ? "opacity-100 translate-y-0"
                          : "md:opacity-95 md:translate-y-0"
                      }`}
                    >
                      <Link
                        href="/register"
                        className={`min-h-[40px] inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-[background-color,color,transform,box-shadow] duration-300 active:scale-[0.98] ${
                          showHeaderCta
                            ? "bg-[#0D6E52] hover:bg-[#095740] text-white shadow-[0_6px_18px_rgba(13,110,82,0.2)]"
                            : "bg-[#141916] hover:bg-[#0D6E52] text-white"
                        }`}
                      >
                        <span>Mulai gratis</span>
                        <ArrowRight size={14} weight="regular" />
                      </Link>
                    </div>
                  </>
                )}

                {/* Mobile 2-line Morphing Menu Button */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
                  aria-expanded={mobileMenuOpen}
                  className="relative h-11 w-11 md:hidden flex items-center justify-center rounded-lg text-[#141916] cursor-pointer"
                >
                  <span
                    className={`absolute left-2.5 right-2.5 h-[1.5px] bg-[#141916] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      mobileMenuOpen
                        ? "top-1/2 -translate-y-1/2 rotate-45"
                        : "top-[17px]"
                    }`}
                  />
                  <span
                    className={`absolute left-2.5 right-2.5 h-[1.5px] bg-[#141916] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      mobileMenuOpen
                        ? "top-1/2 -translate-y-1/2 -rotate-45"
                        : "top-[25px]"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Mobile Dropdown Panel */}
            <AnimatePresence>
              {mobileMenuOpen && (
                <m.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="md:hidden bg-[#F6F7F4]/98 backdrop-blur-md border-b border-[#141916]/[0.08] px-4 py-4"
                >
                  <nav className="flex flex-col gap-1">
                    {[
                      { href: "#manifesto", label: "01 — Kenapa SakuRuang" },
                      { href: "#ekosistem", label: "02 — Arsitektur" },
                      { href: "#fitur", label: "03 — Fungsi utama" },
                      { href: "#alur", label: "04 — Cara kerja" },
                      { href: "#privasi", label: "05 — Privasi ruang" },
                    ].map((item) => (
                      <a
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[#141916] hover:bg-white transition-colors"
                      >
                        {item.label}
                      </a>
                    ))}
                    {!isLoggedIn && (
                      <Link
                        href="/login"
                        onClick={() => setMobileMenuOpen(false)}
                        className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[#0D6E52] hover:bg-white transition-colors"
                      >
                        Masuk ke akun →
                      </Link>
                    )}
                  </nav>
                </m.div>
              )}
            </AnimatePresence>
          </header>

          <main className="pt-16">
            {/* HERO: Asymmetric Editorial Split + Masked Word Rise + Redact Bar + Multi-Plane Parallax */}
            <section
              id="beranda"
              ref={heroRef}
              className="relative pt-10 pb-16 sm:pt-14 sm:pb-24 lg:pt-20 lg:pb-28 border-b border-[#141916]/[0.08]"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                {/* Left Editorial Copy */}
                <div className="lg:col-span-5 space-y-6">
                  <m.div
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.04, ease: EASE_OUT_EXPO }}
                    className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#5A655E]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0D6E52]" />
                    <span>00 — Buku kas pribadi &amp; keluarga</span>
                  </m.div>

                  <h1
                    className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.035em] leading-[1.04] text-[#141916]"
                    aria-label="Satu buku kas untuk uang pribadi dan rumah tangga."
                  >
                    <span className="block">
                      <WordReveal
                        text="Satu buku kas"
                        trigger="mount"
                        delay={0.08}
                        stagger={0.055}
                      />
                    </span>
                    <span className="block">
                      <WordReveal
                        text="untuk uang pribadi"
                        trigger="mount"
                        delay={0.22}
                        stagger={0.055}
                      />
                    </span>
                    <span className="block">
                      <WordReveal
                        text="dan"
                        trigger="mount"
                        delay={0.38}
                        stagger={0.055}
                      />{" "}
                      <RedactReveal
                        trigger="mount"
                        wordDelay={0.44}
                        barDelay={0.88}
                        barTone="emerald"
                        className="text-[#0D6E52]"
                      >
                        rumah tangga.
                      </RedactReveal>
                    </span>
                  </h1>

                  <m.p
                    initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.72,
                      delay: 0.62,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="text-base sm:text-[17px] text-[#5A655E] leading-relaxed max-w-[38ch]"
                  >
                    Catat multi-kantong, hitung belanja langsung di kolom
                    nominal, dan kelola kas keluarga bersama tanpa mencampur
                    saldo pribadi Anda.
                  </m.p>

                  <m.div
                    initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.72,
                      delay: 0.74,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-4"
                  >
                    <MagneticWrap>
                      {isLoggedIn ? (
                        <Link
                          href="/dashboard"
                          className="group min-h-[48px] inline-flex items-center gap-2.5 rounded-full bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-6 py-3 text-sm font-medium shadow-[0_10px_28px_rgba(13,110,82,0.22)] transition-[background-color,transform,box-shadow] duration-300"
                        >
                          <span>Buka dashboard</span>
                          <ArrowRight
                            size={16}
                            weight="regular"
                            className="transition-transform duration-300 group-hover:translate-x-0.5"
                          />
                        </Link>
                      ) : (
                        <Link
                          href="/register"
                          className="group min-h-[48px] inline-flex items-center gap-2.5 rounded-full bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-6 py-3 text-sm font-medium shadow-[0_10px_28px_rgba(13,110,82,0.22)] transition-[background-color,transform,box-shadow] duration-300"
                        >
                          <span>Buat akun gratis</span>
                          <ArrowRight
                            size={16}
                            weight="regular"
                            className="transition-transform duration-300 group-hover:translate-x-0.5"
                          />
                        </Link>
                      )}
                    </MagneticWrap>

                    <a
                      href="#manifesto"
                      className="group ulink min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-[#141916]"
                    >
                      <span>Lihat cara kerja</span>
                      <ArrowDown
                        size={15}
                        weight="regular"
                        className="transition-transform duration-300 group-hover:translate-y-0.5 text-[#0D6E52]"
                      />
                    </a>
                  </m.div>
                </div>

                {/* Right Column: Layered Multi-Plane Parallax Interactive Ledger */}
                <div className="lg:col-span-7 relative">
                  {/* Peripheral Floating Micro-Card (Top Right) */}
                  <m.div
                    style={prefersReduced ? undefined : { y: heroFloatTopY }}
                    initial={prefersReduced ? false : { opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.85,
                      delay: 0.56,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="hidden sm:block absolute -top-5 -right-2 lg:-right-5 z-20 pointer-events-none"
                  >
                    <div
                      className="media-float rounded-xl bg-white/96 backdrop-blur-sm border border-[#141916]/[0.09] px-3.5 py-2.5 shadow-[0_14px_32px_rgba(20,25,22,0.08)] flex items-center gap-2.5"
                      style={{ "--float-duration": "6.2s" } as React.CSSProperties}
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#E6F4EF] text-[#0D6E52] flex items-center justify-center">
                        <ArrowsLeftRight size={14} weight="regular" />
                      </span>
                      <div>
                        <p className="text-[11px] font-medium text-[#141916] leading-tight">
                          Transfer murni
                        </p>
                        <p className="font-mono text-[10px] text-[#0D6E52] tabular-nums">
                          Beban Rp 0
                        </p>
                      </div>
                    </div>
                  </m.div>

                  {/* Peripheral Floating Micro-Card (Bottom Left) */}
                  <m.div
                    style={prefersReduced ? undefined : { y: heroFloatBottomY }}
                    initial={prefersReduced ? false : { opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.85,
                      delay: 0.68,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="hidden sm:block absolute -bottom-5 -left-2 lg:-left-6 z-20 pointer-events-none"
                  >
                    <div
                      className="media-float rounded-xl bg-white/96 backdrop-blur-sm border border-[#141916]/[0.09] px-3.5 py-2.5 shadow-[0_14px_32px_rgba(20,25,22,0.08)] flex items-center gap-2.5"
                      style={{ "--float-duration": "7.4s" } as React.CSSProperties}
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#F6F7F4] text-[#141916] border border-[#141916]/[0.06] flex items-center justify-center">
                        <ShieldCheck size={15} weight="regular" className="text-[#0D6E52]" />
                      </span>
                      <div>
                        <p className="text-[11px] font-medium text-[#141916] leading-tight">
                          Batas aman harian
                        </p>
                        <p className="font-mono text-[10px] text-[#5A655E] tabular-nums">
                          {formatIDR(145000)} / hari
                        </p>
                      </div>
                    </div>
                  </m.div>

                  {/* Main Interactive Workspace Card with ClipReveal + Light Conic Glow Border */}
                  <m.div style={prefersReduced ? undefined : { y: heroMainY }}>
                    <ClipReveal trigger="mount" delay={0.32}>
                      <div className="glow-border-light rounded-2xl bg-white shadow-[0_18px_48px_rgba(20,25,22,0.07)] overflow-hidden">
                        {/* Preview Top Bar with Interactive Space Switcher */}
                        <div className="px-4 sm:px-5 py-3.5 border-b border-[#141916]/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#FAFAF8]">
                          <div className="inline-flex items-center rounded-lg bg-[#EFEFE9] p-1 border border-[#141916]/[0.06]">
                            {(["personal", "family"] as const).map((key) => {
                              const item = PREVIEW_SPACES[key];
                              const isActive = activeSpaceKey === key;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setActiveSpaceKey(key)}
                                  className={`relative z-10 min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors duration-150 cursor-pointer ${
                                    isActive
                                      ? "text-[#141916]"
                                      : "text-[#5A655E] hover:text-[#141916]"
                                  }`}
                                >
                                  {isActive && (
                                    <m.span
                                      layoutId="hero-space-switcher-pill"
                                      transition={{
                                        duration: 0.34,
                                        ease: EASE_OUT_EXPO,
                                      }}
                                      className="absolute inset-0 rounded-md bg-white border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.05)]"
                                    />
                                  )}
                                  <span className="relative z-10 flex items-center gap-1.5">
                                    {key === "family" ? (
                                      <UsersThree
                                        size={14}
                                        weight="regular"
                                        className={
                                          isActive
                                            ? "text-[#0D6E52]"
                                            : "text-[#768079]"
                                        }
                                      />
                                    ) : (
                                      <User
                                        size={14}
                                        weight="regular"
                                        className={
                                          isActive
                                            ? "text-[#0D6E52]"
                                            : "text-[#768079]"
                                        }
                                      />
                                    )}
                                    <span>{item.label}</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <span className="text-xs font-mono text-[#768079]">
                            Pratinjau interaktif
                          </span>
                        </div>

                        {/* Preview Body */}
                        <div className="p-4 sm:p-5 space-y-4">
                          <AnimatePresence mode="wait">
                            <m.div
                              key={space.id}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -8 }}
                              transition={{
                                duration: 0.32,
                                ease: EASE_OUT_EXPO,
                              }}
                              className="space-y-4"
                            >
                              {/* Primary Ledger Card */}
                              <div className="rounded-xl bg-[#103D2E] text-white p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-xs text-white/70">
                                      {space.subtitle}
                                    </p>
                                    <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-medium tracking-tight tabular-nums text-white">
                                      {formatIDR(space.totalBalance)}
                                    </p>
                                  </div>
                                  <span className="font-mono text-xs text-[#9CE7CB] tabular-nums">
                                    {space.monthDeltaLabel}
                                  </span>
                                </div>

                                <div className="mt-4 pt-4 border-t border-white/12 grid grid-cols-3 gap-3">
                                  {space.wallets.map((w) => (
                                    <div key={w.name} className="min-w-0">
                                      <p className="text-[11px] text-white/65 truncate">
                                        {w.name}
                                      </p>
                                      <p className="mt-0.5 font-mono text-xs sm:text-[13px] font-medium text-white tabular-nums truncate">
                                        {formatIDR(w.balance)}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Lower Preview Row: 6-Month Cashflow Bars + Recent Ledger */}
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                                <div className="sm:col-span-5 rounded-xl bg-[#F6F7F4] p-4 border border-[#141916]/[0.06] flex flex-col justify-between">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <div>
                                      <p className="text-xs text-[#5A655E]">
                                        Arus kas · {selectedBar.month}
                                      </p>
                                      <p
                                        key={`${space.id}-${selectedBar.month}`}
                                        className="value-swap font-mono text-sm font-medium text-[#141916] tabular-nums mt-0.5"
                                      >
                                        {formatIDR(
                                          selectedBar.income -
                                            selectedBar.expense
                                        )}
                                      </p>
                                    </div>
                                    <span className="font-mono text-[11px] text-[#0D6E52] tabular-nums">
                                      bersih
                                    </span>
                                  </div>

                                  <div
                                    className="mt-4 h-24 flex items-end gap-2"
                                    role="group"
                                    aria-label="Pilih bulan arus kas"
                                  >
                                    {space.monthlyBars.map((bar, idx) => {
                                      const isSelected =
                                        idx === selectedMonthIndex;
                                      return (
                                        <button
                                          key={bar.month}
                                          type="button"
                                          onClick={() =>
                                            setSelectedMonthIndex(idx)
                                          }
                                          className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                                        >
                                          <div className="w-full flex-1 flex items-end">
                                            <m.div
                                              initial={{ scaleY: 0 }}
                                              animate={{ scaleY: bar.ratio }}
                                              transition={{
                                                duration: 0.5,
                                                delay: idx * 0.04,
                                                ease: EASE_OUT_EXPO,
                                              }}
                                              style={{
                                                transformOrigin: "bottom",
                                              }}
                                              className={`w-full h-full rounded-md transition-colors duration-200 ${
                                                isSelected
                                                  ? "bg-[#0D6E52]"
                                                  : "bg-[#DCE1DA] group-hover:bg-[#BFC9BF]"
                                              }`}
                                            />
                                          </div>
                                          <span
                                            className={`font-mono text-[11px] ${
                                              isSelected
                                                ? "text-[#141916] font-medium"
                                                : "text-[#768079]"
                                            }`}
                                          >
                                            {bar.month}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="sm:col-span-7 rounded-xl bg-white p-4 border border-[#141916]/[0.08]">
                                  <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-medium text-[#141916]">
                                      Mutasi terbaru
                                    </span>
                                    <span className="text-xs font-mono text-[#768079]">
                                      3 catatan
                                    </span>
                                  </div>

                                  <div className="divide-y divide-[#141916]/[0.06]">
                                    {space.transactions.map((tx, idx) => (
                                      <m.div
                                        key={tx.id}
                                        initial={
                                          prefersReduced
                                            ? false
                                            : { opacity: 0, x: -6 }
                                        }
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{
                                          duration: 0.35,
                                          delay: idx * 0.05,
                                          ease: EASE_OUT_EXPO,
                                        }}
                                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                                      >
                                        <div className="min-w-0">
                                          <p className="text-xs font-medium text-[#141916] truncate">
                                            {tx.title}
                                          </p>
                                          <p className="text-[11px] text-[#768079] truncate mt-0.5">
                                            {tx.meta}
                                          </p>
                                        </div>
                                        <span
                                          className={`font-mono text-xs font-medium tabular-nums shrink-0 ${
                                            tx.type === "income"
                                              ? "text-[#0D6E52]"
                                              : tx.type === "expense"
                                              ? "text-[#C83E37]"
                                              : "text-[#5A655E]"
                                          }`}
                                        >
                                          {tx.type === "income"
                                            ? `+${formatIDR(tx.amount)}`
                                            : tx.type === "expense"
                                            ? `-${formatIDR(tx.amount)}`
                                            : formatIDR(tx.amount)}
                                        </span>
                                      </m.div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </m.div>
                          </AnimatePresence>
                        </div>
                      </div>
                    </ClipReveal>
                  </m.div>
                </div>
              </div>
            </section>

            {/* SECTION 01: Scroll-Scrubbed Reading Manifesto + Count-Up Proof Metrics + Dual Marquee */}
            <section
              id="manifesto"
              className="py-16 sm:py-24 lg:py-28 bg-white border-b border-[#141916]/[0.08] scroll-mt-16"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#0D6E52]">
                  01 — Kenapa SakuRuang
                </p>

                <ScrollWordScrub
                  text="Setiap rupiah punya tempatnya sendiri — gaji bulanan, belanja dapur, patungan teman, hingga kas bersama pasangan, semuanya tercatat rapi tanpa saling mencampuri."
                  highlightWords={[
                    "tempatnya",
                    "sendiri",
                    "tercatat",
                    "rapi",
                    "mencampuri",
                  ]}
                  className="mt-7 max-w-[26ch] text-2xl sm:text-4xl lg:text-[46px] font-medium tracking-[-0.025em] leading-[1.18]"
                />

                <DrawRule className="mt-12 sm:mt-16" />

                {/* 4-Column Count-Up Editorial Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8 pt-8 sm:pt-10">
                  {[
                    {
                      target: 100,
                      suffix: "%",
                      label: "Pemisahan ruang pribadi & keluarga",
                    },
                    {
                      target: 0,
                      prefix: "Rp ",
                      label: "Beban saat transfer antar kantong",
                    },
                    {
                      target: 3,
                      suffix: " format",
                      label: "Ekspor laporan (PDF, Excel, CSV)",
                    },
                    {
                      target: 10,
                      suffix: "+",
                      label: "Kategori dasar siap pakai langsung",
                    },
                  ].map((stat, idx) => (
                    <m.div
                      key={stat.label}
                      initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.35 }}
                      transition={{
                        duration: 0.65,
                        delay: idx * 0.08,
                        ease: EASE_OUT_EXPO,
                      }}
                      className="space-y-2"
                    >
                      <p className="text-3xl sm:text-4xl lg:text-[44px] font-medium tracking-[-0.03em] text-[#0D6E52]">
                        <CountUpMetric
                          target={stat.target}
                          prefix={stat.prefix}
                          suffix={stat.suffix}
                        />
                      </p>
                      <p className="text-xs sm:text-[13px] text-[#5A655E] leading-snug max-w-[24ch]">
                        {stat.label}
                      </p>
                    </m.div>
                  ))}
                </div>
              </div>

              {/* Dual-Row Pause-on-Hover Editorial Marquee */}
              <div
                className="marquee-hover mt-14 sm:mt-18 border-y border-[#141916]/[0.08] py-6 sm:py-7 bg-[#F6F7F4]/65 overflow-hidden space-y-3"
                style={{
                  maskImage:
                    "linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)",
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)",
                }}
              >
                <div
                  className="marquee-track"
                  style={
                    { "--marquee-duration": "48s" } as React.CSSProperties
                  }
                >
                  {[0, 1].map((dup) => (
                    <div
                      key={dup}
                      className="flex shrink-0 items-center gap-3 pr-3"
                      aria-hidden={dup === 1}
                    >
                      {MARQUEE_ROW_A.map((item) => (
                        <span
                          key={`${dup}-${item}`}
                          className="inline-flex items-center gap-2 rounded-full bg-white border border-[#141916]/[0.08] px-4 py-2 font-mono text-xs text-[#5A655E] hover:border-[#0D6E52]/40 hover:text-[#141916] transition-colors duration-200"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#0D6E52]/70" />
                          {item}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>

                <div
                  className="marquee-track marquee-reverse"
                  style={
                    { "--marquee-duration": "58s" } as React.CSSProperties
                  }
                >
                  {[0, 1].map((dup) => (
                    <div
                      key={dup}
                      className="flex shrink-0 items-center gap-3 pr-3"
                      aria-hidden={dup === 1}
                    >
                      {MARQUEE_ROW_B.map((item) => (
                        <span
                          key={`${dup}-${item}`}
                          className="inline-flex items-center gap-2 rounded-full bg-white border border-[#141916]/[0.08] px-4 py-2 font-mono text-xs text-[#5A655E] hover:border-[#0D6E52]/40 hover:text-[#141916] transition-colors duration-200"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#141916]/25" />
                          {item}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* SECTION 02: Animated SVG Bezier Flow Routing Architecture */}
            <section
              id="ekosistem"
              className="py-16 sm:py-24 bg-[#F6F7F4] border-b border-[#141916]/[0.08] scroll-mt-16"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                  <div className="lg:col-span-7">
                    <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#0D6E52] mb-3">
                      02 — Arsitektur terhubung
                    </p>
                    <WordReveal
                      as="h2"
                      text="Satu inti pencatatan, mengalir ke semua kebutuhan harian."
                      outlineWords={["harian."]}
                      className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-[-0.03em] leading-[1.08] text-[#141916]"
                    />
                  </div>
                  <m.p
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={{
                      duration: 0.65,
                      delay: 0.15,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="lg:col-span-5 text-sm sm:text-[15px] text-[#5A655E] leading-relaxed max-w-[44ch] lg:justify-self-end"
                  >
                    Setiap mutasi yang Anda catat otomatis memperbarui saldo
                    kantong, progres anggaran, dan rekap laporan tanpa input
                    berulang. Pilih tiap cabang di bawah untuk melihat perannya.
                  </m.p>
                </div>

                <FlowRoutingHub />
              </div>
            </section>

            {/* SECTION 03: Interactive Feature Workbench (Asymmetric 2-Band Editorial Grid) */}
            <section
              id="fitur"
              className="py-16 sm:py-24 bg-white border-b border-[#141916]/[0.08] scroll-mt-16"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="max-w-2xl">
                  <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#0D6E52] mb-3">
                    03 — Fungsi utama
                  </p>
                  <WordReveal
                    as="h2"
                    text="Dirancang untuk pencatatan harian yang cepat tanpa pindah aplikasi."
                    outlineWords={["aplikasi."]}
                    className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#141916]"
                  />
                </div>

                <DrawRule />

                {/* Band A: Interactive Calculator (7 cols) + Multi-Kantong (5 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Interactive Live Calculator Showcase */}
                  <ClipReveal className="lg:col-span-7">
                    <div className="h-full rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
                      <div className="space-y-1.5 max-w-md">
                        <div className="flex items-center gap-2 text-[#5A655E]">
                          <Calculator size={16} weight="regular" />
                          <span className="text-xs font-medium">
                            Kalkulator nominal bawaan
                          </span>
                        </div>
                        <h3 className="text-lg font-medium tracking-tight text-[#141916]">
                          Hitung total belanja langsung di kolom nominal
                        </h3>
                        <p className="text-sm text-[#5A655E] leading-relaxed">
                          Ketik penjumlahan, pengurangan, perkalian, atau bagi
                          rata tanpa membuka kalkulator terpisah. Coba klik
                          contoh atau tombol operasi di bawah.
                        </p>
                      </div>

                      {/* Real Interactive Mini Calculator */}
                      <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {CALC_PRESETS.map((preset) => {
                            const isCurrent = calcExpr === preset.expr;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => setCalcExpr(preset.expr)}
                                className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-200 cursor-pointer ${
                                  isCurrent
                                    ? "bg-[#0D6E52] text-white"
                                    : "bg-[#F6F7F4] text-[#5A655E] hover:text-[#141916] border border-[#141916]/[0.06]"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="rounded-lg bg-[#F6F7F4] px-4 py-3 border border-[#141916]/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="font-mono text-xs text-[#5A655E] break-all">
                            {calcExpr
                              .replaceAll("*", " × ")
                              .replaceAll("/", " ÷ ")}
                          </span>
                          <span
                            key={calcResult}
                            className="value-swap font-mono text-xl font-medium text-[#141916] tabular-nums"
                          >
                            {formatIDR(calcResult)}
                          </span>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5">
                          {["+10000", "+25000", "*2", "/2"].map((op) => (
                            <button
                              key={op}
                              type="button"
                              onClick={() => appendCalcToken(op)}
                              className="min-h-[44px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.96] text-xs font-mono font-medium text-[#141916] border border-[#141916]/[0.07] transition-[background-color,transform] duration-150 cursor-pointer"
                            >
                              {op.replace("*", "×").replace("/", "÷")}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={backspaceCalc}
                            aria-label="Hapus satu karakter"
                            className="min-h-[44px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.96] text-[#5A655E] border border-[#141916]/[0.07] flex items-center justify-center transition-[background-color,transform] duration-150 cursor-pointer"
                          >
                            <Backspace size={16} weight="regular" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </ClipReveal>

                  {/* Multi-Kantong & Transfer */}
                  <ClipReveal className="lg:col-span-5" delay={0.08}>
                    <div className="h-full rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[#5A655E]">
                          <Wallet size={16} weight="regular" />
                          <span className="text-xs font-medium">
                            Multi-kantong &amp; transfer
                          </span>
                        </div>
                        <h3 className="text-lg font-medium tracking-tight text-[#141916]">
                          Saldo tiap kantong selalu cocok dengan kondisi nyata
                        </h3>
                        <p className="text-sm text-[#5A655E] leading-relaxed">
                          Pindahkan dana dari rekening bank ke e-wallet sebagai
                          transfer murni agar tidak terhitung sebagai
                          pengeluaran ganda.
                        </p>
                      </div>

                      <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-3.5">
                        {PREVIEW_SPACES.personal.wallets.map((w, idx) => (
                          <div key={w.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[#141916]">
                                {w.name}
                              </span>
                              <span className="font-mono text-[#5A655E] tabular-nums">
                                {formatIDR(w.balance)}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#EFEFE9] overflow-hidden">
                              <m.div
                                initial={{ scaleX: 0 }}
                                whileInView={{ scaleX: w.share / 100 }}
                                viewport={{ once: true, amount: 0.4 }}
                                transition={{
                                  duration: 0.72,
                                  delay: 0.14 + idx * 0.08,
                                  ease: EASE_OUT_EXPO,
                                }}
                                style={{ transformOrigin: "left" }}
                                className={`h-full rounded-full ${
                                  idx === 0 ? "bg-[#0D6E52]" : "bg-[#98A39B]"
                                }`}
                              />
                            </div>
                          </div>
                        ))}

                        <div className="pt-2.5 border-t border-[#141916]/[0.06] flex items-center justify-between text-xs text-[#5A655E]">
                          <span className="inline-flex items-center gap-1.5">
                            <ArrowsLeftRight size={14} weight="regular" />
                            Transfer antar kantong
                          </span>
                          <span className="font-mono text-[#0D6E52]">
                            Beban Rp 0
                          </span>
                        </div>
                      </div>
                    </div>
                  </ClipReveal>
                </div>

                {/* Band B: Budgets (5 cols) + Interactive Split Bill & Reports (7 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Monthly Budgets */}
                  <ClipReveal className="lg:col-span-5">
                    <div className="h-full rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[#5A655E]">
                          <ChartBar size={16} weight="regular" />
                          <span className="text-xs font-medium">
                            Batas anggaran bulanan
                          </span>
                        </div>
                        <h3 className="text-lg font-medium tracking-tight text-[#141916]">
                          Tahu batas belanja harian sebelum akhir bulan
                        </h3>
                        <p className="text-sm text-[#5A655E] leading-relaxed">
                          Tetapkan plafon per kategori dan pantau sisa jatah
                          aman harian secara otomatis dari mutasi yang tercatat.
                        </p>
                      </div>

                      <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-3.5">
                        {BUDGET_SAMPLES.map((b, idx) => (
                          <div key={b.name} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#141916] truncate">
                                {b.name}
                              </span>
                              <span className="font-mono text-[#5A655E] tabular-nums shrink-0">
                                {b.pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#EFEFE9] overflow-hidden">
                              <m.div
                                initial={{ scaleX: 0 }}
                                whileInView={{ scaleX: b.pct / 100 }}
                                viewport={{ once: true, amount: 0.4 }}
                                transition={{
                                  duration: 0.72,
                                  delay: 0.12 + idx * 0.08,
                                  ease: EASE_OUT_EXPO,
                                }}
                                style={{ transformOrigin: "left" }}
                                className={`h-full rounded-full ${
                                  b.pct >= 80 ? "bg-[#C4781A]" : "bg-[#0D6E52]"
                                }`}
                              />
                            </div>
                          </div>
                        ))}

                        <div className="pt-2.5 border-t border-[#141916]/[0.06] flex items-center justify-between text-xs">
                          <span className="text-[#5A655E]">
                            Batas aman harian
                          </span>
                          <span className="font-mono font-medium text-[#0D6E52] tabular-nums">
                            {formatIDR(145000)} / hari
                          </span>
                        </div>
                      </div>
                    </div>
                  </ClipReveal>

                  {/* Interactive Split Bill + Export */}
                  <ClipReveal className="lg:col-span-7" delay={0.08}>
                    <div className="h-full rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
                      <div className="space-y-1.5 max-w-md">
                        <div className="flex items-center gap-2 text-[#5A655E]">
                          <Receipt size={16} weight="regular" />
                          <span className="text-xs font-medium">
                            Patungan tagihan &amp; arsip laporan
                          </span>
                        </div>
                        <h3 className="text-lg font-medium tracking-tight text-[#141916]">
                          Bagi tagihan bersama dan unduh rekap kapan saja
                        </h3>
                        <p className="text-sm text-[#5A655E] leading-relaxed">
                          Pilih bagi rata, nominal tetap, atau persentase,
                          tandai siapa yang sudah lunas, lalu ekspor rekap
                          mutasi ke PDF, Excel, atau CSV.
                        </p>
                      </div>

                      <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium text-[#141916]">
                              Makan malam keluarga
                            </p>
                            <p className="font-mono text-xs text-[#5A655E] tabular-nums mt-0.5">
                              Total {formatIDR(splitTotal)}
                            </p>
                          </div>

                          <div className="inline-flex rounded-lg bg-[#F6F7F4] p-0.5 border border-[#141916]/[0.06]">
                            {(
                              [
                                { id: "equal", label: "Bagi rata" },
                                { id: "percentage", label: "Persentase" },
                              ] as const
                            ).map((opt) => {
                              const isActive = splitMethod === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setSplitMethod(opt.id)}
                                  className={`relative z-10 min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                                    isActive
                                      ? "text-[#141916]"
                                      : "text-[#5A655E] hover:text-[#141916]"
                                  }`}
                                >
                                  {isActive && (
                                    <m.span
                                      layoutId="landing-split-method"
                                      transition={{
                                        duration: 0.28,
                                        ease: EASE_OUT_EXPO,
                                      }}
                                      className="absolute inset-0 rounded-md bg-white border border-[#141916]/[0.08]"
                                    />
                                  )}
                                  <span className="relative z-10">
                                    {opt.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="divide-y divide-[#141916]/[0.06]">
                          {splitRows.map((row) => {
                            const isPaid = Boolean(paidMembers[row.name]);
                            return (
                              <div
                                key={row.name}
                                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="w-7 h-7 rounded-lg bg-[#F6F7F4] border border-[#141916]/[0.06] text-xs font-medium text-[#141916] flex items-center justify-center">
                                    {row.name[0]}
                                  </span>
                                  <div>
                                    <p className="text-xs font-medium text-[#141916]">
                                      {row.name}
                                    </p>
                                    <p className="font-mono text-[11px] text-[#768079] tabular-nums">
                                      Porsi {row.pct}%
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3">
                                  <span
                                    key={`${row.name}-${row.share}`}
                                    className="value-swap font-mono text-xs font-medium text-[#141916] tabular-nums"
                                  >
                                    {formatIDR(row.share)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => togglePaid(row.name)}
                                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer ${
                                      isPaid
                                        ? "bg-[#E6F4EF] text-[#0D6E52]"
                                        : "bg-[#F6F7F4] text-[#5A655E] border border-[#141916]/[0.08] hover:text-[#141916]"
                                    }`}
                                  >
                                    {isPaid && (
                                      <Check size={12} weight="regular" />
                                    )}
                                    <span>{isPaid ? "Lunas" : "Belum"}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="pt-3 border-t border-[#141916]/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A655E]">
                          <span className="inline-flex items-center gap-1.5">
                            <FileText size={14} weight="regular" />
                            Ekspor rekap mutasi
                          </span>
                          <div className="flex items-center gap-2 font-mono text-[11px] text-[#5A655E]">
                            <span className="px-2 py-0.5 rounded bg-[#F6F7F4] border border-[#141916]/[0.06]">
                              PDF
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#F6F7F4] border border-[#141916]/[0.06]">
                              Excel
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#F6F7F4] border border-[#141916]/[0.06]">
                              CSV
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </ClipReveal>
                </div>
              </div>
            </section>

            {/* KINETIC SCROLL-SCRUBBED DUAL DISPLAY RIBBON */}
            <VelocityMarqueeRibbon
              topText="Satu buku kas — kendali penuh — tanpa campur aduk —"
              bottomText="pribadi tetap rapi — kas keluarga selalu cocok —"
            />

            {/* SECTION 04: Horizontal Snap Everyday Moments + 3-Step Interactive Workflow */}
            <section
              id="alur"
              className="py-16 sm:py-24 bg-[#F6F7F4] border-b border-[#141916]/[0.08] scroll-mt-16"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
                  <div className="max-w-xl">
                    <p className="font-mono text-xs uppercase tracking-[0.06em] text-[#0D6E52] mb-3">
                      04 — Cara mulai &amp; ritme harian
                    </p>
                    <WordReveal
                      as="h2"
                      text="Dari transaksi pertama sampai tutup bulan yang tenang."
                      outlineWords={["tenang."]}
                      className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#141916]"
                    />
                  </div>

                  {/* Horizontal Snap Navigation Controls */}
                  <div className="flex items-center gap-2.5 self-start sm:self-end">
                    <button
                      type="button"
                      onClick={() => scrollCarousel("prev")}
                      aria-label="Geser kartu sebelumnya"
                      className="h-11 w-11 rounded-full bg-white border border-[#141916]/[0.12] hover:border-[#0D6E52] hover:text-[#0D6E52] text-[#141916] flex items-center justify-center transition-colors duration-200 cursor-pointer"
                    >
                      <ArrowLeft size={16} weight="regular" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollCarousel("next")}
                      aria-label="Geser kartu berikutnya"
                      className="h-11 w-11 rounded-full bg-white border border-[#141916]/[0.12] hover:border-[#0D6E52] hover:text-[#0D6E52] text-[#141916] flex items-center justify-center transition-colors duration-200 cursor-pointer"
                    >
                      <ArrowRight size={16} weight="regular" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Horizontal Snap Editorial Story Strip */}
              <div
                ref={carouselRef}
                className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:px-6 lg:px-[max(2rem,calc((100vw-72rem)/2+2rem))] pb-4"
              >
                {EVERYDAY_MOMENTS.map((card, idx) => (
                  <m.article
                    key={card.index}
                    initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.65,
                      delay: idx * 0.06,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="group snap-start shrink-0 w-[82vw] sm:w-[360px] lg:w-[390px] rounded-2xl bg-white border border-[#141916]/[0.08] hover:border-[#0D6E52]/35 p-6 sm:p-7 flex flex-col justify-between gap-10 transition-[border-color,box-shadow,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(20,25,22,0.06)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs text-[#0D6E52] tabular-nums">
                        {card.index} · {card.tag}
                      </span>
                      <span className="font-mono text-[11px] rounded-full bg-[#F6F7F4] border border-[#141916]/[0.06] px-2.5 py-1 text-[#5A655E] tabular-nums">
                        {card.metric}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.025em] text-[#141916] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[#5A655E] leading-relaxed">
                        {card.body}
                      </p>
                    </div>
                  </m.article>
                ))}
              </div>

              {/* 3-Step Interactive Onboarding */}
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 sm:mt-16">
                <DrawRule className="mb-10" />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {WORKFLOW_STEPS.map((item, idx) => {
                    const isActive = activeStep === idx;
                    return (
                      <m.button
                        key={item.number}
                        type="button"
                        onClick={() => setActiveStep(idx)}
                        onMouseEnter={() => setActiveStep(idx)}
                        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{
                          duration: 0.65,
                          delay: idx * 0.08,
                          ease: EASE_OUT_EXPO,
                        }}
                        className="relative text-left rounded-2xl bg-white p-6 border border-[#141916]/[0.08] flex flex-col justify-between gap-4 cursor-pointer transition-[border-color,box-shadow] duration-300 hover:border-[#141916]/[0.18] hover:shadow-[0_12px_30px_rgba(20,25,22,0.05)]"
                      >
                        {isActive && (
                          <m.span
                            layoutId="landing-step-accent"
                            transition={{
                              duration: 0.36,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="absolute top-0 inset-x-6 h-[2.5px] bg-[#0D6E52] rounded-b-full"
                          />
                        )}

                        <div>
                          <span
                            className={`font-mono text-xs tabular-nums transition-colors duration-200 ${
                              isActive
                                ? "text-[#0D6E52] font-medium"
                                : "text-[#768079]"
                            }`}
                          >
                            Langkah {item.number}
                          </span>
                          <h3 className="text-base font-medium text-[#141916] mt-3">
                            {item.title}
                          </h3>
                          <p className="text-sm text-[#5A655E] mt-2 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </m.button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* SECTION 05: Privacy Assurance & Closing CTA with Light Conic Glow Border */}
            <section
              id="privasi"
              className="py-16 sm:py-24 bg-white scroll-mt-16"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <ClipReveal>
                  <div className="glow-border-light rounded-2xl bg-[#F6F7F4] p-7 sm:p-12 shadow-[0_18px_48px_rgba(20,25,22,0.05)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-7 space-y-4">
                      <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.06em] text-[#0D6E52]">
                        <LockKey size={15} weight="regular" />
                        <span>05 — Pemisahan ruang kerja penuh</span>
                      </div>
                      <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#141916]">
                        <WordReveal
                          text="Siap merapikan catatan keuangan"
                          trigger="inView"
                          delay={0.05}
                        />{" "}
                        <RedactReveal
                          trigger="inView"
                          wordDelay={0.25}
                          barDelay={0.62}
                          barTone="emerald"
                          className="text-[#0D6E52]"
                        >
                          bulan ini.
                        </RedactReveal>
                      </h2>
                      <p className="text-sm sm:text-[15px] text-[#5A655E] leading-relaxed max-w-[52ch]">
                        Akun baru dimulai dari buku kas yang bersih. Saldo
                        pribadi tidak pernah terlihat oleh anggota ruang
                        keluarga kecuali transaksi yang memang dicatat di ruang
                        bersama.
                      </p>
                    </div>

                    <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end items-stretch sm:items-center gap-3.5">
                      {isLoggedIn ? (
                        <MagneticWrap>
                          <Link
                            href="/dashboard"
                            className="group min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-6 py-3 text-sm font-medium shadow-[0_10px_28px_rgba(13,110,82,0.22)] transition-[background-color,transform] duration-200"
                          >
                            <span>Buka dashboard</span>
                            <ArrowRight
                              size={16}
                              weight="regular"
                              className="transition-transform duration-300 group-hover:translate-x-0.5"
                            />
                          </Link>
                        </MagneticWrap>
                      ) : (
                        <>
                          <MagneticWrap>
                            <Link
                              href="/register"
                              className="group min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-6 py-3 text-sm font-medium shadow-[0_10px_28px_rgba(13,110,82,0.22)] transition-[background-color,transform] duration-200"
                            >
                              <span>Buat akun gratis</span>
                              <ArrowRight
                                size={16}
                                weight="regular"
                                className="transition-transform duration-300 group-hover:translate-x-0.5"
                              />
                            </Link>
                          </MagneticWrap>
                          <Link
                            href="/login"
                            className="min-h-[48px] inline-flex items-center justify-center rounded-full bg-white hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.12] px-6 py-3 text-sm font-medium transition-colors duration-200"
                          >
                            Masuk akun
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </ClipReveal>
              </div>
            </section>
          </main>

          {/* Minimal Editorial Footer */}
          <footer className="border-t border-[#141916]/[0.08] bg-[#F6F7F4] py-8">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5A655E]">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-md bg-[#0D6E52] text-white flex items-center justify-center">
                  <Vault size={13} weight="regular" />
                </div>
                <span className="font-medium text-[#141916]">SakuRuang</span>
                <span className="text-[#768079]">
                  · Buku kas pribadi &amp; keluarga
                </span>
              </div>

              <div className="flex items-center gap-5">
                <a href="#manifesto" className="ulink hover:text-[#141916]">
                  Kenapa SakuRuang
                </a>
                <a href="#fitur" className="ulink hover:text-[#141916]">
                  Fitur
                </a>
                <a href="#alur" className="ulink hover:text-[#141916]">
                  Cara kerja
                </a>
                <Link href="/login" className="ulink hover:text-[#141916]">
                  Masuk
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </LazyMotion>
    </MotionConfig>
  );
}
