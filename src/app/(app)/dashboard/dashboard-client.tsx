"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { LayoutGroup, m } from "motion/react";
import {
  ArrowCounterClockwise,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowsLeftRight,
  Calculator,
  ChartPieSlice,
  HandCoins,
  PencilSimple,
  Plus,
  Receipt,
  ShieldCheck,
  Sparkle,
  UsersThree,
  Wallet as WalletIcon,
} from "@phosphor-icons/react";
import {
  BalanceToggleButton,
  MaskedMoney,
} from "@/components/ui/balance-visibility";
import {
  AnimatedProgressBar,
  PageSectionReveal,
} from "@/components/ui/app-motion";
import { BezelCard } from "@/components/ui/bezel-card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { EmptyState, SkeletonBlock } from "@/components/ui/empty-state";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { useToast } from "@/components/ui/toast";

const TransactionForm = dynamic(
  () =>
    import("@/components/transactions/transaction-form").then(
      (mod) => mod.TransactionForm
    ),
  {
    loading: () => <SkeletonBlock className="h-[360px] w-full" />,
  }
);

const CashflowTrendChart = dynamic(
  () =>
    import("@/components/analytics/charts").then(
      (mod) => mod.CashflowTrendChart
    ),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[290px] w-full" />,
  }
);

const CategoryDonutChart = dynamic(
  () =>
    import("@/components/analytics/charts").then(
      (mod) => mod.CategoryDonutChart
    ),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[240px] w-full" />,
  }
);

const ReceiptPreviewModal = dynamic(
  () =>
    import("@/components/transactions/receipt-preview-modal").then(
      (mod) => mod.ReceiptPreviewModal
    ),
  { ssr: false }
);
import {
  formatDateID,
  formatIDR,
  formatMonthLabel,
  getDaysRemainingInMonth,
} from "@/lib/format";
import type {
  AppSessionContext,
  BudgetWithProgress,
  CategorySpendPoint,
  DailySpendPoint,
  DebtRecord,
  MonthlyCashflowPoint,
  NeedsWantsBreakdown,
  SplitBillWithParticipants,
  TransactionType,
  TransactionWithRelations,
} from "@/lib/types/database";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function DashboardClient({
  session,
  currentMonth,
  recentTransactions,
  budgets,
  splitBills,
  debts = [],
  analytics,
}: {
  session: AppSessionContext;
  currentMonth: string;
  recentTransactions: TransactionWithRelations[];
  budgets: BudgetWithProgress[];
  splitBills: SplitBillWithParticipants[];
  debts?: DebtRecord[];
  analytics: {
    monthlyCashflow: MonthlyCashflowPoint[];
    dailySpend: DailySpendPoint[];
    categoryBreakdown: CategorySpendPoint[];
    needsWants: NeedsWantsBreakdown;
    monthIncome: number;
    monthExpense: number;
    monthNet: number;
    savingsRate: number;
  };
}) {
  const { showToast } = useToast();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] =
    useState<TransactionType>("expense");
  const [editingTx, setEditingTx] =
    useState<TransactionWithRelations | null>(null);
  const [focusedWalletId, setFocusedWalletId] = useState<string | null>(null);
  const [focusedBudgetId, setFocusedBudgetId] = useState<string | null>(null);
  const [previewReceiptTx, setPreviewReceiptTx] =
    useState<TransactionWithRelations | null>(null);

  const totalBalance = session.wallets.reduce((acc, w) => acc + w.balance, 0);
  const totalBudgetLimit = budgets.reduce((acc, b) => acc + b.amount_limit, 0);
  const totalBudgetSpent = budgets.reduce((acc, b) => acc + b.spent, 0);
  const remainingBudget = Math.max(0, totalBudgetLimit - totalBudgetSpent);
  const daysLeft = getDaysRemainingInMonth(currentMonth);
  const safeDailySpend = Math.round(remainingBudget / Math.max(1, daysLeft));

  const openSplitBills = splitBills.filter((sb) => sb.status === "open");
  const totalOutstandingSplit = openSplitBills.reduce(
    (acc, sb) => acc + sb.outstanding_amount,
    0
  );

  const activeDebts = debts.filter((d) => d.status !== "settled");
  const totalPayableOutstanding = activeDebts
    .filter((d) => d.type === "payable")
    .reduce((acc, d) => acc + d.remaining_amount, 0);
  const totalReceivableOutstanding = activeDebts
    .filter((d) => d.type === "receivable")
    .reduce((acc, d) => acc + d.remaining_amount, 0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueDebtsCount = activeDebts.filter(
    (d) => d.due_date && d.due_date.slice(0, 10) < todayStr
  ).length;

  const orderedWallets = useMemo(() => {
    const base = session.wallets.slice(0, 4);
    if (!focusedWalletId) return base;
    const selected = session.wallets.find((w) => w.id === focusedWalletId);
    if (!selected) return base;
    const others = base.filter((w) => w.id !== focusedWalletId);
    return [selected, ...others];
  }, [session.wallets, focusedWalletId]);

  const orderedBudgets = useMemo(() => {
    const base = budgets.slice(0, 4);
    if (!focusedBudgetId) return base;
    const selected = budgets.find((b) => b.id === focusedBudgetId);
    if (!selected) return base;
    const others = base.filter((b) => b.id !== focusedBudgetId);
    return [selected, ...others];
  }, [budgets, focusedBudgetId]);

  function openQuickTransaction(type: TransactionType) {
    setTxDefaultType(type);
    setTxModalOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A655E]">
            {session.activeSpace.type === "family"
              ? `Ruang keluarga · ${session.activeSpace.member_count} anggota`
              : "Ruang pribadi"}{" "}
            · {formatMonthLabel(currentMonth)}
          </p>
          <h1 className="mt-1 text-2xl md:text-3xl font-medium tracking-[-0.02em] text-[#141916]">
            {session.activeSpace.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickTransaction("transfer")}
            className="min-h-[40px] rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] border border-[#141916]/[0.1] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <ArrowsLeftRight
              size={15}
              weight="regular"
              className="text-[#5A655E]"
            />
            <span>Transfer kantong</span>
          </button>

          <button
            type="button"
            onClick={() => openQuickTransaction("expense")}
            className="min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium flex items-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <Calculator size={15} weight="regular" />
            <span>Catat transaksi</span>
          </button>
        </div>
      </div>

      {/* Row 1: Balance Hero (7 cols) + Multi-Kantong (5 cols) */}
      <PageSectionReveal index={0} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BezelCard variant="teal-hero" className="lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/75">
                  Total saldo aktif ·{" "}
                  <span className="font-mono tabular-nums">
                    {session.wallets.length}
                  </span>{" "}
                  kantong
                </span>
                <BalanceToggleButton variant="hero" />
              </div>
              <Link
                href="/family"
                className="rounded-lg bg-white/10 hover:bg-white/16 px-3 py-1.5 text-xs font-medium text-white flex items-center gap-1.5 transition-colors duration-150"
              >
                <UsersThree size={15} weight="regular" />
                <span>
                  {session.activeSpace.type === "family"
                    ? "Kelola anggota"
                    : "Tautkan ruang keluarga"}
                </span>
              </Link>
            </div>

            <p className="mt-4 font-mono text-3xl md:text-5xl font-medium tracking-tight text-white tabular-nums">
              <MaskedMoney amount={totalBalance} tone="light" maskLength={7} />
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-white/12 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/[0.08] p-3.5 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-white/75">
                <ArrowDownLeft
                  size={14}
                  weight="regular"
                  className="text-[#9CE7CB]"
                />
                <span>Pemasukan</span>
              </div>
              <p className="mt-1.5 font-mono text-base font-medium text-[#9CE7CB] tabular-nums">
                <MaskedMoney
                  amount={analytics.monthIncome}
                  prefix="+"
                  tone="light"
                />
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.08] p-3.5 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-white/75">
                <ArrowUpRight
                  size={14}
                  weight="regular"
                  className="text-[#FFB8B1]"
                />
                <span>Pengeluaran</span>
              </div>
              <p className="mt-1.5 font-mono text-base font-medium text-[#FFB8B1] tabular-nums">
                <MaskedMoney
                  amount={analytics.monthExpense}
                  prefix="-"
                  tone="light"
                />
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.08] p-3.5 border border-white/10">
              <div className="flex items-center justify-between text-xs text-white/75">
                <span>Rasio tabungan</span>
                <span className="font-mono text-[#9CE7CB] tabular-nums">
                  {analytics.savingsRate}%
                </span>
              </div>
              <p className="mt-1.5 font-mono text-base font-medium text-white tabular-nums">
                <MaskedMoney amount={analytics.monthNet} tone="light" />
              </p>
            </div>
          </div>
        </BezelCard>

        {/* Col 5: Multi-Kantong List */}
        <BezelCard
          className="lg:col-span-5"
          innerClassName="flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-medium tracking-tight text-[#141916]">
                  Kantong & dompet
                </h2>
                <p className="text-xs text-[#768079]">
                  Proporsi saldo per kantong aktif
                </p>
              </div>
              <div className="flex items-center gap-2">
                {focusedWalletId && (
                  <button
                    type="button"
                    onClick={() => setFocusedWalletId(null)}
                    className="inline-flex items-center gap-1 rounded-md bg-[#F6F7F4] text-[#5A655E] hover:text-[#141916] px-2 py-1 text-xs font-medium cursor-pointer"
                  >
                    <ArrowCounterClockwise size={11} weight="regular" />
                    <span>Reset</span>
                  </button>
                )}
                <Link
                  href="/wallets"
                  className="text-xs font-medium text-[#0D6E52] hover:underline flex items-center gap-1"
                >
                  <span>Kelola</span>
                  <ArrowRight size={13} weight="regular" />
                </Link>
              </div>
            </div>

            {session.wallets.length === 0 ? (
              <p className="text-xs text-[#5A655E] py-6 text-center">
                Belum ada kantong. Tambahkan kantong pertama Anda.
              </p>
            ) : (
              <LayoutGroup id="dashboard-wallets-stack">
                <div className="space-y-1.5">
                  {orderedWallets.map((w) => {
                    const isSelected = focusedWalletId === w.id;
                    const isDimmed = focusedWalletId !== null && !isSelected;
                    const pct =
                      totalBalance > 0
                        ? Math.max(
                            0,
                            Math.round((w.balance / totalBalance) * 100)
                          )
                        : 0;

                    return (
                      <m.button
                        layout
                        key={w.id}
                        type="button"
                        onClick={() =>
                          setFocusedWalletId((prev) =>
                            prev === w.id ? null : w.id
                          )
                        }
                        transition={{
                          layout: { duration: 0.24, ease: EASE_OUT },
                        }}
                        className={`w-full rounded-xl px-3 py-2.5 text-left flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? "bg-[#E6F4EF] text-[#141916] border border-[#0D6E52]/25"
                            : isDimmed
                            ? "bg-[#F6F7F4]/70 text-[#768079] opacity-60 hover:opacity-100 border border-transparent"
                            : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-white border border-[#141916]/[0.06] text-[#5A655E] flex items-center justify-center shrink-0">
                            <CategoryIcon
                              name={w.icon}
                              size={16}
                              weight="regular"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">
                              {w.name}
                            </p>
                            <p className="text-[11px] capitalize text-[#768079]">
                              {w.type} · {pct}% saldo
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-medium tabular-nums shrink-0 text-[#141916]">
                          <MaskedMoney amount={w.balance} maskLength={5} />
                        </span>
                      </m.button>
                    );
                  })}
                </div>
              </LayoutGroup>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#141916]/[0.08] flex items-center justify-between">
            <Link
              href="/wallets"
              className="text-xs text-[#5A655E] hover:text-[#141916] flex items-center gap-1.5 transition-colors"
            >
              <WalletIcon size={15} weight="regular" />
              <span>Tambah atau atur kantong</span>
            </Link>
            <Link
              href="/wallets"
              className="rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-3 py-1.5 text-xs font-medium transition-colors"
            >
              Tambah
            </Link>
          </div>
        </BezelCard>
      </PageSectionReveal>

      {/* Row 2: Main Cashflow Chart (7 cols) + Category Breakdown (5 cols) */}
      <PageSectionReveal index={1} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BezelCard className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-medium tracking-tight text-[#141916]">
                Arus kas 6 bulan terakhir
              </h2>
              <p className="text-xs text-[#768079]">
                Perbandingan pemasukan dan pengeluaran bulanan
              </p>
            </div>
            <Link
              href="/analytics"
              className="text-xs font-medium text-[#0D6E52] hover:underline flex items-center gap-1"
            >
              <span>Detail analisis</span>
              <ArrowRight size={13} weight="regular" />
            </Link>
          </div>

          <CashflowTrendChart data={analytics.monthlyCashflow} />
        </BezelCard>

        <BezelCard className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-medium tracking-tight text-[#141916]">
                Distribusi kategori
              </h2>
              <p className="text-xs text-[#768079]">
                Pengeluaran bulan {formatMonthLabel(currentMonth)}
              </p>
            </div>
            <Link
              href="/analytics"
              className="text-xs font-medium text-[#0D6E52] hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          <CategoryDonutChart
            data={analytics.categoryBreakdown}
            totalExpense={analytics.monthExpense}
          />
        </BezelCard>
      </PageSectionReveal>

      {/* Row 3: Recent Transactions (7 cols) + Budgets & Split Bill (5 cols) */}
      <PageSectionReveal index={2} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BezelCard className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-medium tracking-tight text-[#141916]">
                Transaksi terbaru
              </h2>
              <p className="text-xs text-[#768079]">
                Aktivitas mutasi di {session.activeSpace.name}
              </p>
            </div>
            <Link
              href="/transactions"
              className="text-xs font-medium text-[#0D6E52] hover:underline flex items-center gap-1"
            >
              <span>Semua transaksi</span>
              <ArrowRight size={13} weight="regular" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <EmptyState
              icon="Receipt"
              title="Belum ada transaksi"
              description="Gunakan kalkulator bawaan untuk mencatat pengeluaran atau pemasukan pertama."
              action={
                <button
                  type="button"
                  onClick={() => openQuickTransaction("expense")}
                  className="rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2 text-xs font-medium transition-colors cursor-pointer"
                >
                  Catat transaksi pertama
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-[#141916]/[0.07]">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-lg bg-[#F6F7F4] border border-[#141916]/[0.06] text-[#5A655E] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                      <CategoryIcon
                        name={tx.category_icon}
                        size={16}
                        weight="regular"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <p className="text-xs font-medium text-[#141916] truncate">
                            {tx.note || tx.category_name}
                          </p>
                          {tx.type === "expense" && tx.expense_nature && (
                            <span
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                tx.expense_nature === "want"
                                  ? "bg-[#C4781A]/15 text-[#9C5C0E]"
                                  : "bg-[#E6F4EF] text-[#0D6E52]"
                              }`}
                            >
                              {tx.expense_nature === "want"
                                ? "Keinginan"
                                : "Kebutuhan"}
                            </span>
                          )}
                          {tx.type === "transfer" && tx.admin_fee > 0 && (
                            <span className="shrink-0 rounded-full bg-[#2B5B84]/12 text-[#2B5B84] px-1.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums">
                              Admin {formatIDR(tx.admin_fee)}
                            </span>
                          )}
                        </div>
                        <span
                          className={`sm:hidden font-mono text-xs font-semibold tabular-nums shrink-0 ${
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
                      <p className="text-[11px] text-[#768079] truncate mt-0.5">
                        {tx.category_name} · {tx.wallet_name}
                        {tx.destination_wallet_name
                          ? ` → ${tx.destination_wallet_name}`
                          : ""}{" "}
                        · {formatDateID(tx.occurred_at)} · {tx.creator_name}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 shrink-0 pl-12 sm:pl-0">
                    {tx.receipt_path && (
                      <button
                        type="button"
                        onClick={() => setPreviewReceiptTx(tx)}
                        title={tx.receipt_note || "Lihat foto nota"}
                        className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1 rounded-lg sm:rounded-md bg-[#E6F4EF] hover:bg-[#D5ECE4] text-[#0D6E52] px-2.5 sm:px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        <Receipt size={12} weight="regular" />
                        <span>Nota</span>
                      </button>
                    )}
                    <span
                      className={`hidden sm:inline font-mono text-xs font-medium tabular-nums shrink-0 ${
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
                    <button
                      type="button"
                      onClick={() => setEditingTx(tx)}
                      title="Ubah transaksi"
                      aria-label="Ubah transaksi"
                      className="min-w-[40px] min-h-[36px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.95] text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-[background-color,color,transform] cursor-pointer"
                    >
                      <PencilSimple size={14} weight="regular" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </BezelCard>

        {/* Col 5: Needs vs Wants + Budgets + Split Bill */}
        <div className="lg:col-span-5 space-y-5">
          {/* Needs vs Wants Compact Card (50/30/20 Guide) */}
          <BezelCard>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  size={16}
                  weight="duotone"
                  className="text-[#0D6E52]"
                />
                <h2 className="text-base font-medium tracking-tight text-[#141916]">
                  Kebutuhan vs Keinginan
                </h2>
              </div>
              <Link
                href="/analytics"
                className="text-xs font-medium text-[#0D6E52] hover:underline flex items-center gap-1"
              >
                <span>Detail 50/30/20</span>
                <ArrowRight size={12} weight="regular" />
              </Link>
            </div>

            {analytics.needsWants.needsAmount +
              analytics.needsWants.wantsAmount ===
            0 ? (
              <p className="text-xs text-[#5A655E] py-2">
                Belum ada pengeluaran bulan ini. Setiap pengeluaran otomatis
                dipetakan menjadi Kebutuhan atau Keinginan.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[#E6F4EF]/65 p-3 border border-[#0D6E52]/15">
                    <div className="flex items-center justify-between text-[11px] text-[#0D6E52]">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <ShieldCheck size={13} weight="duotone" />
                        <span>Kebutuhan</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {analytics.needsWants.hasIncomeBase
                          ? `${analytics.needsWants.needsPctOfIncome}%`
                          : `${analytics.needsWants.needsShareOfExpense}%`}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#141916] tabular-nums">
                      <MaskedMoney
                        amount={analytics.needsWants.needsAmount}
                        maskLength={5}
                      />
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#C4781A]/[0.09] p-3 border border-[#C4781A]/20">
                    <div className="flex items-center justify-between text-[11px] text-[#9C5C0E]">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Sparkle size={13} weight="duotone" />
                        <span>Keinginan</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {analytics.needsWants.hasIncomeBase
                          ? `${analytics.needsWants.wantsPctOfIncome}%`
                          : `${analytics.needsWants.wantsShareOfExpense}%`}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#141916] tabular-nums">
                      <MaskedMoney
                        amount={analytics.needsWants.wantsAmount}
                        maskLength={5}
                      />
                    </p>
                  </div>
                </div>

                {/* Stacked ratio bar */}
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-[#EFEFE9] overflow-hidden flex">
                    <div
                      style={{
                        width: `${analytics.needsWants.needsShareOfExpense}%`,
                      }}
                      className="h-full bg-[#0D6E52] transition-[width] duration-300"
                    />
                    <div
                      style={{
                        width: `${analytics.needsWants.wantsShareOfExpense}%`,
                      }}
                      className="h-full bg-[#C4781A] transition-[width] duration-300"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#768079]">
                    <span>
                      Acuan sehat: 50% Kebutuhan · 30% Keinginan · 20% Tabungan
                    </span>
                    {analytics.needsWants.hasIncomeBase && (
                      <span className="font-mono font-medium text-[#0D6E52] tabular-nums shrink-0 ml-2">
                        Tabungan {analytics.needsWants.savingsPctOfIncome}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </BezelCard>

          <BezelCard>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ChartPieSlice
                  size={16}
                  weight="regular"
                  className="text-[#5A655E]"
                />
                <h2 className="text-base font-medium tracking-tight text-[#141916]">
                  Anggaran bulanan
                </h2>
              </div>
              <Link
                href="/budgets"
                className="text-xs font-medium text-[#0D6E52] hover:underline"
              >
                Atur anggaran
              </Link>
            </div>

            {budgets.length === 0 ? (
              <p className="text-xs text-[#5A655E] py-3">
                Belum ada batas anggaran bulan ini.{" "}
                <Link
                  href="/budgets"
                  className="text-[#0D6E52] font-medium underline"
                >
                  Buat anggaran sekarang
                </Link>
              </p>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#F6F7F4] p-3.5 border border-[#141916]/[0.06] flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[#768079]">
                      Batas aman harian ({daysLeft} hari tersisa)
                    </p>
                    <p className="font-mono text-sm font-medium text-[#0D6E52] tabular-nums mt-0.5">
                      <MaskedMoney
                        amount={safeDailySpend}
                        suffix=" / hari"
                        maskLength={5}
                      />
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-[#768079]">Sisa anggaran</p>
                    <p className="font-mono text-xs font-medium text-[#141916] tabular-nums mt-0.5">
                      <MaskedMoney amount={remainingBudget} maskLength={5} />
                    </p>
                  </div>
                </div>

                <LayoutGroup id="dashboard-budget-bars">
                  <div className="space-y-1.5">
                    {orderedBudgets.map((b) => {
                      const isSelected = focusedBudgetId === b.id;
                      const isDimmed =
                        focusedBudgetId !== null && !isSelected;
                      const barColor =
                        b.status === "over"
                          ? "bg-[#C83E37]"
                          : b.status === "warning"
                          ? "bg-[#C4781A]"
                          : "bg-[#0D6E52]";

                      return (
                        <m.button
                          layout
                          key={b.id}
                          type="button"
                          onClick={() =>
                            setFocusedBudgetId((prev) =>
                              prev === b.id ? null : b.id
                            )
                          }
                          transition={{
                            layout: { duration: 0.24, ease: EASE_OUT },
                          }}
                          className={`w-full rounded-xl p-2.5 text-left space-y-1.5 transition-colors duration-150 cursor-pointer ${
                            isSelected
                              ? "bg-[#E6F4EF] border border-[#0D6E52]/25"
                              : isDimmed
                              ? "bg-[#F6F7F4]/70 opacity-60 hover:opacity-100 border border-transparent"
                              : "bg-[#F6F7F4] hover:bg-[#EFEFE9] border border-transparent"
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#141916]">
                              {b.category_name}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-[#5A655E]">
                              {formatIDR(b.spent)} / {formatIDR(b.amount_limit)}{" "}
                              ({b.percentage}%)
                            </span>
                          </div>
                          <AnimatedProgressBar
                            percentage={b.percentage}
                            colorClass={barColor}
                            trackClass="bg-[#E5E8E2]"
                            heightClass="h-1.5"
                          />
                        </m.button>
                      );
                    })}
                  </div>
                </LayoutGroup>
              </div>
            )}
          </BezelCard>

          <BezelCard>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <HandCoins
                  size={16}
                  weight="duotone"
                  className="text-[#0D6E52]"
                />
                <h2 className="text-base font-medium tracking-tight text-[#141916]">
                  Utang & piutang
                </h2>
              </div>
              <Link
                href="/debts"
                className="text-xs font-medium text-[#0D6E52] hover:underline flex items-center gap-1"
              >
                <span>Kelola</span>
                <ArrowRight size={12} weight="regular" />
              </Link>
            </div>

            {activeDebts.length === 0 ? (
              <p className="text-xs text-[#5A655E] py-1">
                Tidak ada utang atau piutang aktif.{" "}
                <Link
                  href="/debts"
                  className="text-[#0D6E52] font-medium underline"
                >
                  Catat sekarang
                </Link>
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[#C83E37]/[0.06] border border-[#C83E37]/15 p-3">
                    <p className="text-[11px] text-[#9B2C26]">Sisa utang</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#C83E37] tabular-nums">
                      <MaskedMoney
                        amount={totalPayableOutstanding}
                        maskLength={5}
                      />
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#E6F4EF]/70 border border-[#0D6E52]/15 p-3">
                    <p className="text-[11px] text-[#0D6E52]">Sisa piutang</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#0D6E52] tabular-nums">
                      <MaskedMoney
                        amount={totalReceivableOutstanding}
                        maskLength={5}
                      />
                    </p>
                  </div>
                </div>

                {overdueDebtsCount > 0 && (
                  <p className="text-[11px] font-medium text-[#C83E37] bg-[#C83E37]/[0.08] rounded-lg px-2.5 py-1.5">
                    {overdueDebtsCount} catatan sudah melewati tanggal jatuh tempo.
                  </p>
                )}
              </div>
            )}
          </BezelCard>

          <BezelCard variant="teal-tinted">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Receipt size={16} weight="regular" className="text-[#5A655E]" />
                <h2 className="text-base font-medium tracking-tight text-[#141916]">
                  Patungan tagihan
                </h2>
              </div>
              <Link
                href="/split-bill"
                className="text-xs font-medium text-[#0D6E52] hover:underline flex items-center gap-1"
              >
                <Plus size={12} weight="regular" />
                <span>Buat patungan</span>
              </Link>
            </div>

            <div className="rounded-xl bg-white p-3.5 border border-[#141916]/[0.08] flex items-center justify-between">
              <div>
                <p className="text-[11px] text-[#768079]">
                  Belum terkumpul ({openSplitBills.length} tagihan aktif)
                </p>
                <p className="font-mono text-base font-medium text-[#C4781A] tabular-nums mt-0.5">
                  <MaskedMoney amount={totalOutstandingSplit} maskLength={5} />
                </p>
              </div>
              <Link
                href="/split-bill"
                className="rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-3.5 py-1.5 text-xs font-medium transition-colors"
              >
                Kelola
              </Link>
            </div>
          </BezelCard>
        </div>
      </PageSectionReveal>

      {/* Transaction Modal */}
      <ModalSheet
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={`Catat transaksi · ${session.activeSpace.name}`}
        subtitle="Gunakan keypad kalkulator untuk menghitung total belanja secara langsung."
      >
        {txModalOpen && (
          <TransactionForm
            spaceId={session.activeSpace.id}
            wallets={session.wallets}
            categories={session.categories}
            defaultType={txDefaultType}
            onSuccess={() => {
              setTxModalOpen(false);
              showToast("Transaksi berhasil dicatat");
            }}
          />
        )}
      </ModalSheet>
      {/* Edit Transaction Modal */}
      <ModalSheet
        open={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        title={`Ubah transaksi · ${session.activeSpace.name}`}
        subtitle="Ubah nominal, kantong, kategori, kebutuhan/keinginan, catatan, atau foto nota."
      >
        {editingTx && (
          <TransactionForm
            key={`dashboard-edit-${editingTx.id}`}
            spaceId={session.activeSpace.id}
            wallets={session.wallets}
            categories={session.categories}
            initialTransaction={editingTx}
            onSuccess={() => {
              setEditingTx(null);
              showToast("Perubahan transaksi disimpan");
            }}
          />
        )}
      </ModalSheet>

      {previewReceiptTx && (
        <ReceiptPreviewModal
          transaction={previewReceiptTx}
          onClose={() => setPreviewReceiptTx(null)}
        />
      )}
    </div>
  );
}
