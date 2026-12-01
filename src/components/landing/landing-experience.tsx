"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, LazyMotion, MotionConfig, domMax, m } from "motion/react";
import {
  ArrowRight,
  ArrowsLeftRight,
  Backspace,
  Calculator,
  ChartBar,
  Check,
  FileText,
  LockKey,
  Receipt,
  User,
  UsersThree,
  Vault,
  Wallet,
} from "@phosphor-icons/react";
import { evaluateMathExpression } from "@/lib/calculator/evaluator";
import { formatIDR } from "@/lib/format";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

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

export function LandingExperience({ isLoggedIn }: { isLoggedIn: boolean }) {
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

  return (
    <MotionConfig reducedMotion="user"><LazyMotion features={domMax}>
      <div className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col justify-between">
        {/* Quiet Top Navigation */}
        <header className="sticky top-0 z-30 h-16 bg-[#F6F7F4]/95 border-b border-[#141916]/[0.08]">
          <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center">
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
                href="#fitur"
                className="hover:text-[#141916] transition-colors duration-150"
              >
                Fitur
              </a>
              <a
                href="#alur"
                className="hover:text-[#141916] transition-colors duration-150"
              >
                Cara kerja
              </a>
              <a
                href="#privasi"
                className="hover:text-[#141916] transition-colors duration-150"
              >
                Privasi ruang
              </a>
            </nav>

            <div className="flex items-center gap-4">
              {isLoggedIn ? (
                <Link
                  href="/dashboard"
                  className="min-h-[38px] inline-flex items-center gap-2 rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium transition-[background-color,transform] duration-150"
                >
                  <span>Buka dashboard</span>
                  <ArrowRight size={14} weight="regular" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="text-sm font-medium text-[#5A655E] hover:text-[#141916] transition-colors duration-150"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/register"
                    className="min-h-[38px] inline-flex items-center gap-2 rounded-lg bg-[#141916] hover:bg-[#0D6E52] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium transition-[background-color,transform] duration-150"
                  >
                    <span>Mulai gratis</span>
                    <ArrowRight size={14} weight="regular" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>

        <main>
          {/* Hero: Asymmetric Editorial Split + Live Interactive Ledger Preview */}
          <section className="pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 border-b border-[#141916]/[0.08]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy Column */}
              <div className="lg:col-span-5 space-y-6">
                <m.h1
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, ease: EASE_OUT }}
                  className="text-4xl sm:text-5xl lg:text-[52px] font-medium tracking-[-0.03em] leading-[1.06] text-[#141916]"
                >
                  Satu buku kas untuk uang pribadi dan rumah tangga
                </m.h1>

                <m.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: 0.06, ease: EASE_OUT }}
                  className="text-base sm:text-[17px] text-[#5A655E] leading-relaxed max-w-[36ch]"
                >
                  Catat multi-kantong, hitung belanja langsung di kolom nominal,
                  dan kelola kas keluarga bersama tanpa mencampur saldo pribadi
                  Anda.
                </m.p>

                <m.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: 0.12, ease: EASE_OUT }}
                  className="pt-1 flex flex-wrap items-center gap-3"
                >
                  {isLoggedIn ? (
                    <Link
                      href="/dashboard"
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-150"
                    >
                      <span>Buka dashboard</span>
                      <ArrowRight size={16} weight="regular" />
                    </Link>
                  ) : (
                    <Link
                      href="/register"
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-150"
                    >
                      <span>Buat akun gratis</span>
                      <ArrowRight size={16} weight="regular" />
                    </Link>
                  )}

                  <a
                    href="#fitur"
                    className="min-h-[44px] inline-flex items-center rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] px-5 py-2.5 text-sm font-medium border border-[#141916]/[0.1] transition-[background-color,transform] duration-150"
                  >
                    Lihat cara kerja
                  </a>
                </m.div>
              </div>

              {/* Right Column: Live Interactive SakuRuang Workspace Preview */}
              <m.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.14, ease: EASE_OUT }}
                className="lg:col-span-7"
              >
                <div className="rounded-2xl bg-white border border-[#141916]/[0.1] shadow-[0_12px_36px_rgba(20,25,22,0.06)] overflow-hidden">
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
                            className={`relative z-10 min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors duration-150 cursor-pointer ${
                              isActive
                                ? "text-[#141916]"
                                : "text-[#5A655E] hover:text-[#141916]"
                            }`}
                          >
                            {isActive && (
                              <m.span
                                layoutId="hero-space-switcher-pill"
                                transition={{ duration: 0.24, ease: EASE_OUT }}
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
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.24, ease: EASE_OUT }}
                        className="space-y-4"
                      >
                        {/* Primary Ledger Card (One rich surface in the hero) */}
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

                        {/* Lower Preview Row: Interactive 6-Month Cashflow Bars + Recent Ledger */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                          {/* Mini Interactive Cashflow Chart */}
                          <div className="sm:col-span-5 rounded-xl bg-[#F6F7F4] p-4 border border-[#141916]/[0.06] flex flex-col justify-between">
                            <div className="flex items-baseline justify-between gap-2">
                              <div>
                                <p className="text-xs text-[#5A655E]">
                                  Arus kas · {selectedBar.month}
                                </p>
                                <p className="font-mono text-sm font-medium text-[#141916] tabular-nums mt-0.5">
                                  {formatIDR(
                                    selectedBar.income - selectedBar.expense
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
                                const isSelected = idx === selectedMonthIndex;
                                return (
                                  <button
                                    key={bar.month}
                                    type="button"
                                    onClick={() => setSelectedMonthIndex(idx)}
                                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                                  >
                                    <div className="w-full flex-1 flex items-end">
                                      <m.div
                                        initial={{ scaleY: 0 }}
                                        animate={{ scaleY: bar.ratio }}
                                        transition={{
                                          duration: 0.36,
                                          delay: idx * 0.03,
                                          ease: EASE_OUT,
                                        }}
                                        style={{ transformOrigin: "bottom" }}
                                        className={`w-full h-full rounded-md transition-colors duration-150 ${
                                          isSelected
                                            ? "bg-[#0D6E52]"
                                            : "bg-[#DCE1DA] group-hover:bg-[#C3CCC3]"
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

                          {/* Recent Ledger Rows */}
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
                              {space.transactions.map((tx) => (
                                <div
                                  key={tx.id}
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
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </m.div>
                    </AnimatePresence>
                  </div>
                </div>
              </m.div>
            </div>
          </section>

          {/* Interactive Feature Showcase (Asymmetric 2-Band Editorial Grid) */}
          <section
            id="fitur"
            className="py-16 sm:py-24 bg-white border-b border-[#141916]/[0.08] scroll-mt-16"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <m.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
                className="max-w-2xl"
              >
                <p className="text-xs font-mono text-[#0D6E52] mb-2">
                  Fungsi utama
                </p>
                <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#141916]">
                  Dirancang untuk pencatatan harian yang cepat tanpa pindah
                  aplikasi
                </h2>
              </m.div>

              {/* Band A: Interactive Calculator (7 cols) + Multi-Kantong (5 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Interactive Live Calculator Showcase */}
                <m.div
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.42, ease: EASE_OUT }}
                  className="lg:col-span-7 rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] flex flex-col justify-between gap-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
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
                        rata tanpa membuka kalkulator terpisah. Coba klik contoh
                        atau tombol angka di bawah.
                      </p>
                    </div>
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
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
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
                        {calcExpr.replaceAll("*", " × ").replaceAll("/", " ÷ ")}
                      </span>
                      <m.span
                        key={calcResult}
                        initial={{ opacity: 0.5, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="font-mono text-xl font-medium text-[#141916] tabular-nums"
                      >
                        {formatIDR(calcResult)}
                      </m.span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {["+10000", "+25000", "*2", "/2"].map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => appendCalcToken(op)}
                          className="min-h-[40px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.97] text-xs font-mono font-medium text-[#141916] border border-[#141916]/[0.07] transition-[background-color,transform] duration-150 cursor-pointer"
                        >
                          {op.replace("*", "×").replace("/", "÷")}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={backspaceCalc}
                        aria-label="Hapus satu karakter"
                        className="min-h-[40px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.97] text-[#5A655E] border border-[#141916]/[0.07] flex items-center justify-center transition-[background-color,transform] duration-150 cursor-pointer"
                      >
                        <Backspace size={16} weight="regular" />
                      </button>
                    </div>
                  </div>
                </m.div>

                {/* Multi-Kantong & Transfer */}
                <m.div
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.42, delay: 0.06, ease: EASE_OUT }}
                  className="lg:col-span-5 rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] flex flex-col justify-between gap-6"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[#5A655E]">
                      <Wallet size={16} weight="regular" />
                      <span className="text-xs font-medium">
                        Multi-kantong & transfer
                      </span>
                    </div>
                    <h3 className="text-lg font-medium tracking-tight text-[#141916]">
                      Saldo tiap kantong selalu cocok dengan kondisi nyata
                    </h3>
                    <p className="text-sm text-[#5A655E] leading-relaxed">
                      Pindahkan dana dari rekening bank ke e-wallet sebagai
                      transfer murni agar tidak terhitung sebagai pengeluaran
                      ganda.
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
                              duration: 0.48,
                              delay: 0.1 + idx * 0.06,
                              ease: EASE_OUT,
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
                </m.div>
              </div>

              {/* Band B: Budgets (5 cols) + Interactive Split Bill & Reports (7 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Monthly Budgets */}
                <m.div
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.42, ease: EASE_OUT }}
                  className="lg:col-span-5 rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] flex flex-col justify-between gap-6"
                >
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
                      Tetapkan plafon per kategori dan pantau sisa jatah aman
                      harian secara otomatis dari mutasi yang tercatat.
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
                              duration: 0.48,
                              delay: 0.08 + idx * 0.06,
                              ease: EASE_OUT,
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
                      <span className="text-[#5A655E]">Batas aman harian</span>
                      <span className="font-mono font-medium text-[#0D6E52] tabular-nums">
                        {formatIDR(145000)} / hari
                      </span>
                    </div>
                  </div>
                </m.div>

                {/* Interactive Split Bill + Export */}
                <m.div
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.42, delay: 0.06, ease: EASE_OUT }}
                  className="lg:col-span-7 rounded-2xl bg-[#F6F7F4] p-6 border border-[#141916]/[0.08] flex flex-col justify-between gap-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-md">
                      <div className="flex items-center gap-2 text-[#5A655E]">
                        <Receipt size={16} weight="regular" />
                        <span className="text-xs font-medium">
                          Patungan tagihan & arsip laporan
                        </span>
                      </div>
                      <h3 className="text-lg font-medium tracking-tight text-[#141916]">
                        Bagi tagihan bersama dan unduh rekap kapan saja
                      </h3>
                      <p className="text-sm text-[#5A655E] leading-relaxed">
                        Pilih bagi rata, nominal tetap, atau persentase, tandai
                        siapa yang sudah lunas, lalu ekspor rekap mutasi ke PDF,
                        Excel, atau CSV.
                      </p>
                    </div>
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
                              className={`relative z-10 px-3 py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                                isActive
                                  ? "text-[#141916]"
                                  : "text-[#5A655E] hover:text-[#141916]"
                              }`}
                            >
                              {isActive && (
                                <m.span
                                  layoutId="landing-split-method"
                                  transition={{
                                    duration: 0.2,
                                    ease: EASE_OUT,
                                  }}
                                  className="absolute inset-0 rounded-md bg-white border border-[#141916]/[0.08]"
                                />
                              )}
                              <span className="relative z-10">{opt.label}</span>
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
                              <span className="font-mono text-xs font-medium text-[#141916] tabular-nums">
                                {formatIDR(row.share)}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePaid(row.name)}
                                className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer ${
                                  isPaid
                                    ? "bg-[#E6F4EF] text-[#0D6E52]"
                                    : "bg-[#F6F7F4] text-[#5A655E] border border-[#141916]/[0.08] hover:text-[#141916]"
                                }`}
                              >
                                {isPaid && <Check size={12} weight="regular" />}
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
                </m.div>
              </div>
            </div>
          </section>

          {/* 3-Step Interactive Workflow */}
          <section
            id="alur"
            className="py-16 sm:py-24 border-b border-[#141916]/[0.08] scroll-mt-16"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <m.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
                className="max-w-xl mb-10"
              >
                <p className="text-xs font-mono text-[#0D6E52] mb-2">
                  Cara mulai
                </p>
                <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#141916]">
                  Mulai dari buku kas bersih milik Anda sendiri
                </h2>
              </m.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {WORKFLOW_STEPS.map((item, idx) => {
                  const isActive = activeStep === idx;
                  return (
                    <m.button
                      key={item.number}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      onMouseEnter={() => setActiveStep(idx)}
                      initial={{ opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{
                        duration: 0.4,
                        delay: idx * 0.06,
                        ease: EASE_OUT,
                      }}
                      className="relative text-left rounded-2xl bg-white p-6 border border-[#141916]/[0.08] flex flex-col justify-between gap-4 cursor-pointer transition-colors duration-150 hover:border-[#141916]/[0.16]"
                    >
                      {isActive && (
                        <m.span
                          layoutId="landing-step-accent"
                          transition={{ duration: 0.26, ease: EASE_OUT }}
                          className="absolute top-0 inset-x-6 h-[2px] bg-[#0D6E52] rounded-b-full"
                        />
                      )}

                      <div>
                        <span
                          className={`font-mono text-xs tabular-nums transition-colors duration-150 ${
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

          {/* Privacy Assurance & Closing CTA */}
          <section id="privasi" className="py-16 sm:py-20 bg-white scroll-mt-16">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <m.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.42, ease: EASE_OUT }}
                className="rounded-2xl bg-[#F6F7F4] p-6 sm:p-10 border border-[#141916]/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <div className="lg:col-span-7 space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0D6E52]">
                    <LockKey size={15} weight="regular" />
                    <span>Pemisahan ruang kerja secara penuh</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#141916]">
                    Siap merapikan catatan keuangan bulan ini
                  </h2>
                  <p className="text-sm text-[#5A655E] leading-relaxed max-w-[52ch]">
                    Akun baru dimulai dari buku kas yang bersih. Saldo pribadi
                    tidak pernah terlihat oleh anggota ruang keluarga kecuali
                    transaksi yang memang dicatat di ruang bersama.
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end items-stretch sm:items-center gap-3">
                  {isLoggedIn ? (
                    <Link
                      href="/dashboard"
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-150"
                    >
                      <span>Buka dashboard</span>
                      <ArrowRight size={16} weight="regular" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/register"
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-5 py-2.5 text-sm font-medium transition-[background-color,transform] duration-150"
                      >
                        <span>Buat akun gratis</span>
                        <ArrowRight size={16} weight="regular" />
                      </Link>
                      <Link
                        href="/login"
                        className="min-h-[44px] inline-flex items-center justify-center rounded-lg bg-white hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.1] px-5 py-2.5 text-sm font-medium transition-colors duration-150"
                      >
                        Masuk akun
                      </Link>
                    </>
                  )}
                </div>
              </m.div>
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
                · Buku kas pribadi & keluarga
              </span>
            </div>

            <div className="flex items-center gap-5">
              <a
                href="#fitur"
                className="hover:text-[#141916] transition-colors"
              >
                Fitur
              </a>
              <a href="#alur" className="hover:text-[#141916] transition-colors">
                Cara kerja
              </a>
              <Link
                href="/login"
                className="hover:text-[#141916] transition-colors"
              >
                Masuk
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </LazyMotion></MotionConfig>
  );
}
