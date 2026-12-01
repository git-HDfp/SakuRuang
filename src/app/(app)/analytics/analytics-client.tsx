"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ArrowCounterClockwise, DownloadSimple } from "@phosphor-icons/react";
import { BezelCard } from "@/components/ui/bezel-card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SkeletonBlock } from "@/components/ui/empty-state";
import { formatDateID, formatIDR, formatMonthLabel } from "@/lib/format";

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

const DailySpendAreaChart = dynamic(
  () =>
    import("@/components/analytics/charts").then(
      (mod) => mod.DailySpendAreaChart
    ),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[260px] w-full" />,
  }
);

const WalletDistributionBarChart = dynamic(
  () =>
    import("@/components/analytics/charts").then(
      (mod) => mod.WalletDistributionBarChart
    ),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[260px] w-full" />,
  }
);

const ReportDownloadModal = dynamic(
  () =>
    import("@/components/reports/report-download-modal").then(
      (mod) => mod.ReportDownloadModal
    ),
  { ssr: false }
);
import type {
  AppSessionContext,
  CategorySpendPoint,
  DailySpendPoint,
  MonthlyCashflowPoint,
  TransactionWithRelations,
} from "@/lib/types/database";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AnalyticsClient({
  session,
  selectedMonth,
  analytics,
  transactions = [],
}: {
  session: AppSessionContext;
  selectedMonth: string;
  analytics: {
    monthlyCashflow: MonthlyCashflowPoint[];
    dailySpend: DailySpendPoint[];
    categoryBreakdown: CategorySpendPoint[];
    monthIncome: number;
    monthExpense: number;
    monthNet: number;
    savingsRate: number;
  };
  transactions?: TransactionWithRelations[];
}) {
  const router = useRouter();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const orderedCategoryBreakdown = useMemo(() => {
    if (!selectedCategoryId) return analytics.categoryBreakdown;
    const focused = analytics.categoryBreakdown.find(
      (c) => c.category_id === selectedCategoryId
    );
    if (!focused) return analytics.categoryBreakdown;
    const rest = analytics.categoryBreakdown.filter(
      (c) => c.category_id !== selectedCategoryId
    );
    return [focused, ...rest];
  }, [analytics.categoryBreakdown, selectedCategoryId]);

  const focusedCategoryTransactions = useMemo(() => {
    if (!selectedCategoryId) return [];
    return transactions
      .filter(
        (tx) =>
          tx.type === "expense" &&
          tx.occurred_at.startsWith(selectedMonth) &&
          (tx.category_id ?? "uncategorized") === selectedCategoryId
      )
      .slice(0, 5);
  }, [transactions, selectedCategoryId, selectedMonth]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A655E]">
            {session.activeSpace.name} · {formatMonthLabel(selectedMonth)}
          </p>
          <h1 className="mt-1 text-2xl md:text-3xl font-medium tracking-[-0.02em] text-[#141916]">
            Analisis arus kas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <input
            type="month"
            aria-label="Pilih bulan analisis"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) {
                router.push(`/analytics?month=${e.target.value}`);
              }
            }}
            className="min-h-[40px] rounded-lg bg-white px-3.5 py-2 text-xs font-mono text-[#141916] border border-[#141916]/[0.12] focus:outline-none focus:border-[#0D6E52] focus:ring-2 focus:ring-[#0D6E52]/20"
          />

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-medium flex items-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <DownloadSimple size={15} weight="regular" />
            <span>Unduh laporan</span>
          </button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BezelCard innerClassName="p-4">
          <p className="text-xs text-[#768079]">
            Pemasukan · {formatMonthLabel(selectedMonth)}
          </p>
          <p className="mt-1.5 font-mono text-xl font-medium text-[#0D6E52] tabular-nums">
            +{formatIDR(analytics.monthIncome)}
          </p>
        </BezelCard>

        <BezelCard innerClassName="p-4">
          <p className="text-xs text-[#768079]">
            Pengeluaran · {formatMonthLabel(selectedMonth)}
          </p>
          <p className="mt-1.5 font-mono text-xl font-medium text-[#C83E37] tabular-nums">
            -{formatIDR(analytics.monthExpense)}
          </p>
        </BezelCard>

        <BezelCard innerClassName="p-4">
          <p className="text-xs text-[#768079]">Arus kas bersih</p>
          <p className="mt-1.5 font-mono text-xl font-medium text-[#141916] tabular-nums">
            {formatIDR(analytics.monthNet)}
          </p>
        </BezelCard>

        <BezelCard innerClassName="p-4">
          <p className="text-xs text-[#768079]">Rasio tabungan</p>
          <p className="mt-1.5 font-mono text-xl font-medium text-[#0D6E52] tabular-nums">
            {analytics.savingsRate}%
          </p>
        </BezelCard>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BezelCard className="lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-medium tracking-tight text-[#141916]">
              Arus kas 6 bulan
            </h2>
            <p className="text-xs text-[#768079]">
              Klik bulan untuk melihat rincian pemasukan dan pengeluaran
            </p>
          </div>
          <CashflowTrendChart data={analytics.monthlyCashflow} />
        </BezelCard>

        <BezelCard className="lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-medium tracking-tight text-[#141916]">
              Komposisi kategori
            </h2>
            <p className="text-xs text-[#768079]">
              Tersinkron dengan daftar rincian di bawah
            </p>
          </div>
          <CategoryDonutChart
            data={analytics.categoryBreakdown}
            totalExpense={analytics.monthExpense}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
          />
        </BezelCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <BezelCard className="lg:col-span-6">
          <div className="mb-4">
            <h2 className="text-base font-medium tracking-tight text-[#141916]">
              Ritme pengeluaran harian
            </h2>
            <p className="text-xs text-[#768079]">
              Distribusi pengeluaran sepanjang {formatMonthLabel(selectedMonth)}
            </p>
          </div>
          <DailySpendAreaChart data={analytics.dailySpend} />
        </BezelCard>

        <BezelCard className="lg:col-span-6">
          <div className="mb-4">
            <h2 className="text-base font-medium tracking-tight text-[#141916]">
              Distribusi saldo kantong
            </h2>
            <p className="text-xs text-[#768079]">
              Porsi dana pada tiap kantong aktif
            </p>
          </div>
          <WalletDistributionBarChart wallets={session.wallets} />
        </BezelCard>
      </div>

      {/* Category Breakdown List */}
      <BezelCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-medium tracking-tight text-[#141916]">
              Rincian kategori pengeluaran
            </h2>
            <p className="text-xs text-[#768079]">
              Pilih kategori untuk melihat daftar transaksinya
            </p>
          </div>

          {selectedCategoryId && (
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer self-start sm:self-auto"
            >
              <ArrowCounterClockwise size={13} weight="regular" />
              <span>Tampilkan semua</span>
            </button>
          )}
        </div>

        {orderedCategoryBreakdown.length === 0 ? (
          <p className="text-xs text-[#5A655E] py-6 text-center">
            Belum ada catatan pengeluaran pada periode ini.
          </p>
        ) : (
          <LayoutGroup id="analytics-category-detail-list">
            <div className="space-y-2">
              {orderedCategoryBreakdown.map((cat) => {
                const avgTx = Math.round(
                  cat.amount / Math.max(1, cat.transaction_count)
                );
                const isSelected = selectedCategoryId === cat.category_id;
                const isDimmed = selectedCategoryId !== null && !isSelected;

                return (
                  <motion.div
                    layout
                    key={cat.category_id}
                    transition={{
                      layout: { duration: 0.26, ease: EASE_OUT },
                    }}
                    className={`w-full rounded-xl transition-colors duration-150 ${
                      isSelected
                        ? "bg-[#EFF5F2] border border-[#0D6E52]/25"
                        : isDimmed
                        ? "bg-[#F6F7F4]/70 opacity-60 hover:opacity-100 border border-transparent"
                        : "bg-[#F6F7F4] hover:bg-[#EFEFE9] border border-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedCategoryId((prev) =>
                          prev === cat.category_id ? null : cat.category_id
                        )
                      }
                      className="w-full p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-lg bg-white border border-[#141916]/[0.06] text-[#5A655E] flex items-center justify-center shrink-0">
                          <CategoryIcon
                            name={cat.icon}
                            size={16}
                            weight="regular"
                          />
                        </span>
                        <div>
                          <p className="text-sm font-medium text-[#141916]">
                            {cat.name}
                          </p>
                          <p className="text-xs text-[#768079] mt-0.5">
                            {cat.transaction_count} transaksi · Rata-rata{" "}
                            <span className="font-mono tabular-nums text-[#5A655E]">
                              {formatIDR(avgTx)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:min-w-[260px] justify-end">
                        <div className="w-28 h-1.5 rounded-full overflow-hidden hidden sm:block bg-[#E5E8E2]">
                          <div
                            style={{
                              width: `${Math.min(100, cat.percentage)}%`,
                              backgroundColor: isSelected
                                ? "#0D6E52"
                                : cat.color,
                            }}
                            className="h-full rounded-full"
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums w-11 text-right text-[#5A655E]">
                          {cat.percentage}%
                        </span>
                        <span className="font-mono text-sm font-medium tabular-nums min-w-[115px] text-right text-[#141916]">
                          {formatIDR(cat.amount)}
                        </span>
                      </div>
                    </button>

                    <AnimatePresence>
                      {isSelected && focusedCategoryTransactions.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.2, ease: EASE_OUT }}
                          className="px-4 pb-4 pt-3 border-t border-[#0D6E52]/[0.12] space-y-2"
                        >
                          <p className="text-xs text-[#5A655E]">
                            Transaksi terbaru di {cat.name}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {focusedCategoryTransactions.map((tx) => (
                              <div
                                key={tx.id}
                                className="rounded-lg bg-white px-3 py-2 border border-[#141916]/[0.08] flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-[#141916] truncate">
                                    {tx.note || tx.category_name}
                                  </p>
                                  <p className="text-[11px] text-[#768079] truncate">
                                    {formatDateID(tx.occurred_at)} ·{" "}
                                    {tx.wallet_name} · {tx.creator_name}
                                  </p>
                                </div>
                                <span className="font-mono font-medium text-[#141916] tabular-nums shrink-0">
                                  {formatIDR(tx.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </LayoutGroup>
        )}
      </BezelCard>

      {reportModalOpen && (
        <ReportDownloadModal
          open={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          accountName={session.user.full_name}
          accountEmail={session.user.email}
          spaceName={session.activeSpace.name}
          spaceType={session.activeSpace.type}
          transactions={transactions}
          wallets={session.wallets}
          defaultMonth={selectedMonth}
        />
      )}
    </div>
  );
}
