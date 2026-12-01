"use client";

import { useMemo, useState } from "react";
import { m } from "motion/react";
import {
  ArrowsLeftRight,
  Backspace,
  Calculator,
  ChartBar,
  Check,
  FileText,
  Receipt,
  Wallet,
} from "@phosphor-icons/react";
import { evaluateMathExpression } from "@/lib/calculator/evaluator";
import { formatIDR } from "@/lib/format";
import { ClipReveal, DrawRule, EASE_OUT_EXPO, WordReveal } from "./motion-primitives";

const CALC_PRESETS = [
  { label: "Belanja pasar", expr: "45000*2+18500" },
  { label: "Bagi tagihan 4 orang", expr: "340000/4" },
  { label: "Kopi + parkir", expr: "32000+28000+5000" },
];

const SAMPLE_WALLETS = [
  { name: "BCA Utama", balance: 10200000, share: 69 },
  { name: "GoPay Harian", balance: 3150000, share: 21 },
  { name: "Dompet Tunai", balance: 1500000, share: 10 },
];

const BUDGET_SAMPLES = [
  { name: "Makan & kopi harian", spent: 1280000, limit: 2000000, pct: 64 },
  { name: "Belanja kebutuhan rumah", spent: 2050000, limit: 2500000, pct: 82 },
  { name: "Transportasi & bensin", spent: 410000, limit: 1000000, pct: 41 },
];

export function LandingWorkbench() {
  const [calcExpr, setCalcExpr] = useState<string>("45000*2+18500");
  const [splitMethod, setSplitMethod] = useState<"equal" | "percentage">("equal");
  const [paidMembers, setPaidMembers] = useState<Record<string, boolean>>({
    Raka: true,
    Nadia: true,
    Bima: false,
  });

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
          <ClipReveal className="lg:col-span-7">
            <div className="h-full rounded-2xl bg-[#F6F7F4] p-5 sm:p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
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
                  Ketik penjumlahan, pengurangan, perkalian, atau bagi rata
                  tanpa membuka kalkulator terpisah. Coba klik contoh atau
                  tombol operasi di bawah.
                </p>
              </div>

              <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {CALC_PRESETS.map((preset) => {
                    const isCurrent = calcExpr === preset.expr;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCalcExpr(preset.expr)}
                        className={`min-h-[44px] sm:min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-200 cursor-pointer ${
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
                  <span
                    key={calcResult}
                    className="value-swap font-mono text-xl font-medium text-[#141916] tabular-nums"
                  >
                    {formatIDR(calcResult)}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-1.5">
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
                    className="col-span-2 sm:col-span-1 min-h-[44px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.96] text-[#5A655E] border border-[#141916]/[0.07] flex items-center justify-center gap-1.5 transition-[background-color,transform] duration-150 cursor-pointer"
                  >
                    <Backspace size={16} weight="regular" />
                    <span className="sm:hidden text-xs font-medium">Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          </ClipReveal>

          {/* Multi-Kantong & Transfer */}
          <ClipReveal className="lg:col-span-5" delay={0.08}>
            <div className="h-full rounded-2xl bg-[#F6F7F4] p-5 sm:p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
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
                  Pindahkan dana dari rekening bank ke e-wallet sebagai transfer
                  murni agar tidak terhitung sebagai pengeluaran ganda.
                </p>
              </div>

              <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-3.5">
                {SAMPLE_WALLETS.map((w, idx) => (
                  <div key={w.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[#141916] truncate">
                        {w.name}
                      </span>
                      <span className="font-mono text-[#5A655E] tabular-nums shrink-0">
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
                  <span className="font-mono text-[#0D6E52]">Beban Rp 0</span>
                </div>
              </div>
            </div>
          </ClipReveal>
        </div>

        {/* Band B: Budgets (5 cols) + Interactive Split Bill & Reports (7 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <ClipReveal className="lg:col-span-5">
            <div className="h-full rounded-2xl bg-[#F6F7F4] p-5 sm:p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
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
                  Tetapkan plafon per kategori dan pantau sisa jatah aman harian
                  secara otomatis dari mutasi yang tercatat.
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
                  <span className="text-[#5A655E]">Batas aman harian</span>
                  <span className="font-mono font-medium text-[#0D6E52] tabular-nums">
                    {formatIDR(145000)} / hari
                  </span>
                </div>
              </div>
            </div>
          </ClipReveal>

          <ClipReveal className="lg:col-span-7" delay={0.08}>
            <div className="h-full rounded-2xl bg-[#F6F7F4] p-5 sm:p-6 border border-[#141916]/[0.08] hover:border-[#141916]/[0.16] transition-colors duration-300 flex flex-col justify-between gap-6">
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
                  Pilih bagi rata, nominal tetap, atau persentase, tandai siapa
                  yang sudah lunas, lalu ekspor rekap mutasi ke PDF, Excel, atau
                  CSV.
                </p>
              </div>

              <div className="rounded-xl bg-white p-4 border border-[#141916]/[0.08] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                          className={`relative z-10 min-h-[40px] sm:min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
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
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-[#F6F7F4] border border-[#141916]/[0.06] text-xs font-medium text-[#141916] flex items-center justify-center shrink-0">
                            {row.name[0]}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#141916] truncate">
                              {row.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#768079] tabular-nums">
                              Porsi {row.pct}%
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            key={`${row.name}-${row.share}`}
                            className="value-swap font-mono text-xs font-medium text-[#141916] tabular-nums"
                          >
                            {formatIDR(row.share)}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePaid(row.name)}
                            className={`min-h-[40px] sm:min-h-[34px] rounded-lg px-3 py-1 text-[11px] font-medium inline-flex items-center gap-1 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                              isPaid
                                ? "bg-[#E6F4EF] text-[#0D6E52]"
                                : "bg-[#F6F7F4] text-[#5A655E] border border-[#141916]/[0.08] hover:text-[#141916]"
                            }`}
                          >
                            {isPaid && <Check size={12} weight="bold" />}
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
  );
}
