"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import {
  Calculator,
  DownloadSimple,
  Funnel,
  MagnifyingGlass,
  PencilSimple,
  Receipt,
  SlidersHorizontal,
  Tag,
  Trash,
} from "@phosphor-icons/react";
import { APP_EASE_OUT, PageSectionReveal } from "@/components/ui/app-motion";
import { BezelCard } from "@/components/ui/bezel-card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from "@/components/ui/empty-state";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { useToast } from "@/components/ui/toast";
import { deleteTransactionAction } from "@/actions/transactions";

const CategoryManagerModal = dynamic(
  () =>
    import("@/components/categories/category-manager-modal").then(
      (mod) => mod.CategoryManagerModal
    ),
  { ssr: false }
);

const ReceiptPreviewModal = dynamic(
  () =>
    import("@/components/transactions/receipt-preview-modal").then(
      (mod) => mod.ReceiptPreviewModal
    ),
  { ssr: false }
);

const TransactionForm = dynamic(
  () =>
    import("@/components/transactions/transaction-form").then(
      (mod) => mod.TransactionForm
    ),
  {
    loading: () => <SkeletonBlock className="h-[360px] w-full" />,
  }
);

const ReportDownloadModal = dynamic(
  () =>
    import("@/components/reports/report-download-modal").then(
      (mod) => mod.ReportDownloadModal
    ),
  { ssr: false }
);
import {
  formatDateID,
  formatIDR,
  formatRelativeDateHeading,
} from "@/lib/format";
import type {
  AppSessionContext,
  DebtRecord,
  TransactionWithRelations,
} from "@/lib/types/database";

export function TransactionsClient({
  session,
  initialTransactions,
  debts = [],
  currentMonth,
}: {
  session: AppSessionContext;
  initialTransactions: TransactionWithRelations[];
  debts?: DebtRecord[];
  currentMonth: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(30);
  const [editingTx, setEditingTx] =
    useState<TransactionWithRelations | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [previewReceiptTx, setPreviewReceiptTx] =
    useState<TransactionWithRelations | null>(null);
  const [deletingTx, setDeletingTx] =
    useState<TransactionWithRelations | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [natureFilter, setNatureFilter] = useState<string>("all");
  const [walletFilter, setWalletFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const activeFilterCount =
    (monthFilter !== "all" ? 1 : 0) +
    (typeFilter !== "all" ? 1 : 0) +
    (natureFilter !== "all" ? 1 : 0) +
    (walletFilter !== "all" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const tx of initialTransactions) {
      set.add(tx.occurred_at.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [initialTransactions, currentMonth]);

  const filtered = useMemo(() => {
    return initialTransactions.filter((tx) => {
      if (monthFilter !== "all" && !tx.occurred_at.startsWith(monthFilter)) {
        return false;
      }
      if (typeFilter !== "all" && tx.type !== typeFilter) {
        return false;
      }
      if (natureFilter !== "all") {
        if (tx.type !== "expense" || tx.expense_nature !== natureFilter) {
          return false;
        }
      }
      if (
        walletFilter !== "all" &&
        tx.wallet_id !== walletFilter &&
        tx.destination_wallet_id !== walletFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && tx.category_id !== categoryFilter) {
        return false;
      }
      if (deferredSearch.trim()) {
        const q = deferredSearch.trim().toLowerCase();
        const matchNote = (tx.note ?? "").toLowerCase().includes(q);
        const matchCat = (tx.category_name ?? "").toLowerCase().includes(q);
        const matchWallet = tx.wallet_name.toLowerCase().includes(q);
        const matchCreator = tx.creator_name.toLowerCase().includes(q);
        if (!matchNote && !matchCat && !matchWallet && !matchCreator) {
          return false;
        }
      }
      return true;
    });
  }, [
    initialTransactions,
    monthFilter,
    typeFilter,
    natureFilter,
    walletFilter,
    categoryFilter,
    deferredSearch,
  ]);

  const visibleTransactions = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  const hasMoreTransactions = filtered.length > visibleLimit;

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, TransactionWithRelations[]>();
    for (const tx of visibleTransactions) {
      const dateKey = tx.occurred_at.slice(0, 10);
      const list = groups.get(dateKey) ?? [];
      list.push(tx);
      groups.set(dateKey, list);
    }
    return Array.from(groups.entries());
  }, [visibleTransactions]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === "income") income += tx.amount;
      else if (tx.type === "expense") expense += tx.amount;
      else if (tx.type === "transfer" && tx.admin_fee > 0) {
        expense += tx.admin_fee;
      }
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  function handleConfirmDelete() {
    if (!deletingTx) return;
    const targetId = deletingTx.id;
    setErrorMessage(null);
    startTransition(async () => {
      const res = await deleteTransactionAction(targetId);
      if (!res.ok) {
        setErrorMessage(res.error);
        setDeletingTx(null);
        showToast(res.error, "error");
        return;
      }
      setDeletingTx(null);
      showToast("Transaksi dihapus & saldo dikembalikan");
      router.refresh();
    });
  }

  function resetFilters() {
    setSearch("");
    setMonthFilter("all");
    setTypeFilter("all");
    setNatureFilter("all");
    setWalletFilter("all");
    setCategoryFilter("all");
    setVisibleLimit(30);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#141916]">
            Riwayat Transaksi
          </h1>
          <p className="text-xs text-[#5A655E] mt-1">
            Seluruh pemasukan, pengeluaran, dan transfer di{" "}
            <span className="font-semibold text-[#141916]">
              {session.activeSpace.name}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="min-h-[40px] rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 ring-1 ring-[#141916]/12 transition-[background-color,border-color,color,transform,opacity] duration-150 cursor-pointer"
          >
            <Tag size={15} weight="duotone" className="text-[#0D6E52]" />
            <span>Kategori</span>
          </button>

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="min-h-[40px] rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ring-1 ring-[#141916]/12 transition-[background-color,border-color,color,transform,opacity] duration-150 cursor-pointer"
          >
            <DownloadSimple
              size={16}
              weight="bold"
              className="text-[#0D6E52]"
            />
            <span>Unduh Laporan</span>
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2 shadow-xs transition-[background-color,border-color,color,transform,opacity] duration-150 cursor-pointer"
          >
            <Calculator size={16} weight="duotone" />
            <span>+ Catat Transaksi Baru</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <ErrorBanner
          message={errorMessage}
          onRetry={() => setErrorMessage(null)}
        />
      )}

      {/* Filter Bar + Filtered Summary */}
      <PageSectionReveal index={0}>
        <BezelCard innerClassName="space-y-4">
          {/* Top Row: Search always visible + Mobile Filter Toggle */}
          <div className="flex items-center gap-2 lg:hidden">
            <div className="relative flex-1 min-w-0">
              <MagnifyingGlass
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A655E]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari catatan, kategori, kantong..."
                aria-label="Cari transaksi"
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] pl-9 pr-3.5 py-2 text-xs text-[#141916] placeholder:text-[#5A655E]/70 ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              />
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
              className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 ring-1 transition-colors cursor-pointer ${
                mobileFiltersOpen || activeFilterCount > 0
                  ? "bg-[#E6F4EF] text-[#0D6E52] ring-[#0D6E52]/30"
                  : "bg-[#F6F7F4] text-[#141916] ring-[#141916]/10"
              }`}
            >
              <SlidersHorizontal size={15} weight="duotone" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#0D6E52] text-white px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Mobile Collapsible Filter Grid */}
          <AnimatePresence initial={false}>
            {mobileFiltersOpen && (
              <m.div
                key="mobile-filters"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: APP_EASE_OUT }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:hidden"
              >
                <select
                  aria-label="Filter bulan"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
                >
                  <option value="all">Semua Bulan</option>
                  {availableMonths.map((mKey) => (
                    <option key={mKey} value={mKey}>
                      Bulan {mKey}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter tipe transaksi"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
                >
                  <option value="all">Semua Tipe</option>
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                  <option value="transfer">Transfer</option>
                </select>

                <select
                  aria-label="Filter kebutuhan atau keinginan"
                  value={natureFilter}
                  onChange={(e) => setNatureFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
                >
                  <option value="all">Semua Sifat (Kebutuhan &amp; Keinginan)</option>
                  <option value="need">Hanya Kebutuhan</option>
                  <option value="want">Hanya Keinginan</option>
                </select>

                <select
                  aria-label="Filter kantong"
                  value={walletFilter}
                  onChange={(e) => setWalletFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
                >
                  <option value="all">Semua Kantong</option>
                  {session.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter kategori"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="sm:col-span-2 min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
                >
                  <option value="all">Semua Kategori</option>
                  {session.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </m.div>
            )}
          </AnimatePresence>

          {/* Desktop Always-Visible Filter Grid */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 relative">
              <MagnifyingGlass
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A655E]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari catatan, kategori, kantong..."
                aria-label="Cari transaksi"
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] pl-9 pr-3.5 py-2 text-xs text-[#141916] placeholder:text-[#5A655E]/70 ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter bulan"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              >
                <option value="all">Semua Bulan</option>
                {availableMonths.map((mKey) => (
                  <option key={mKey} value={mKey}>
                    Bulan {mKey}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter tipe transaksi"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              >
                <option value="all">Semua Tipe</option>
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
                <option value="transfer">Transfer</option>
              </select>
            </div>

            <div className="lg:col-span-4">
              <select
                aria-label="Filter kebutuhan atau keinginan"
                value={natureFilter}
                onChange={(e) => setNatureFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              >
                <option value="all">Semua Sifat (Kebutuhan &amp; Keinginan)</option>
                <option value="need">Hanya Kebutuhan</option>
                <option value="want">Hanya Keinginan</option>
              </select>
            </div>

            <div className="lg:col-span-6">
              <select
                aria-label="Filter kantong"
                value={walletFilter}
                onChange={(e) => setWalletFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              >
                <option value="all">Semua Kantong</option>
                {session.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-6">
              <select
                aria-label="Filter kategori"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              >
                <option value="all">Semua Kategori</option>
                {session.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="pt-3 border-t border-[#141916]/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#5A655E]">
              <Funnel size={14} weight="duotone" className="text-[#0D6E52]" />
              <span>Menampilkan {filtered.length} transaksi</span>
              {(search || activeFilterCount > 0) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[#0D6E52] font-semibold hover:underline cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
              <span>
                Masuk:{" "}
                <strong className="text-[#0D6E52]">
                  +{formatIDR(summary.income)}
                </strong>
              </span>
              <span>
                Keluar:{" "}
                <strong className="text-[#C83E37]">
                  -{formatIDR(summary.expense)}
                </strong>
              </span>
              <span>
                Selisih:{" "}
                <strong className="text-[#141916]">
                  {formatIDR(summary.net)}
                </strong>
              </span>
            </div>
          </div>
        </BezelCard>
      </PageSectionReveal>

      {/* Grouped Transaction List */}
      {groupedByDate.length === 0 ? (
        <EmptyState
          icon="Receipt"
          title="Tidak Ada Transaksi Ditemukan"
          description="Belum ada transaksi yang cocok dengan filter pencarian ini, atau ruang ini belum memiliki catatan."
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full bg-[#EFEFE9] text-[#141916] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Reset Filter
              </button>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                + Catat Transaksi
              </button>
            </div>
          }
        />
      ) : (
        <PageSectionReveal index={1} className="space-y-4">
          {groupedByDate.map(([dateKey, items]) => {
            const dailyDelta = items.reduce((acc, tx) => {
              if (tx.type === "income") return acc + tx.amount;
              if (tx.type === "expense") return acc - tx.amount;
              if (tx.type === "transfer" && tx.admin_fee > 0) {
                return acc - tx.admin_fee;
              }
              return acc;
            }, 0);

            return (
              <BezelCard key={dateKey} innerClassName="p-4 md:p-5">
                <div className="pb-3 mb-3 border-b border-[#141916]/[0.07] flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141916]">
                    {formatRelativeDateHeading(dateKey)}
                  </span>
                  <span className="font-mono text-xs font-medium text-[#5A655E] tabular-nums shrink-0">
                    {dailyDelta >= 0 ? "+" : ""}
                    {formatIDR(dailyDelta)}
                  </span>
                </div>

                <div className="divide-y divide-[#141916]/[0.06]">
                  {items.map((tx) => (
                    <div
                      key={tx.id}
                      className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span
                          style={{
                            backgroundColor: `${tx.category_color ?? "#0D6E52"}18`,
                            color: tx.category_color ?? "#0D6E52",
                          }}
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 sm:mt-0"
                        >
                          <CategoryIcon
                            name={tx.category_icon}
                            size={19}
                            weight="duotone"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <p className="text-sm font-semibold text-[#141916] truncate">
                                {tx.note || tx.category_name}
                              </p>
                              {tx.type === "expense" && tx.expense_nature && (
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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
                                <span className="shrink-0 rounded-full bg-[#2B5B84]/12 text-[#2B5B84] px-2 py-0.5 text-[10px] font-mono font-semibold tabular-nums">
                                  Admin {formatIDR(tx.admin_fee)}
                                </span>
                              )}
                            </div>

                            <span
                              className={`sm:hidden font-mono text-sm font-semibold tabular-nums shrink-0 ${
                                tx.type === "income"
                                  ? "text-[#0D6E52]"
                                  : tx.type === "expense"
                                  ? "text-[#C83E37]"
                                  : "text-[#2B5B84]"
                              }`}
                            >
                              {tx.type === "income"
                                ? `+${formatIDR(tx.amount)}`
                                : tx.type === "expense"
                                ? `-${formatIDR(tx.amount)}`
                                : formatIDR(tx.amount)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5A655E] mt-0.5">
                            <span className="font-medium text-[#141916]/80">
                              {tx.category_name}
                            </span>
                            <span>·</span>
                            <span>
                              {tx.wallet_name}
                              {tx.destination_wallet_name
                                ? ` → ${tx.destination_wallet_name}`
                                : ""}
                            </span>
                            <span>·</span>
                            <span>Dicatat oleh {tx.creator_name}</span>
                            {tx.receipt_path && (
                              <>
                                <span>·</span>
                                <button
                                  type="button"
                                  onClick={() => setPreviewReceiptTx(tx)}
                                  className="min-h-[32px] sm:min-h-0 inline-flex items-center gap-1 rounded-md bg-[#E6F4EF] hover:bg-[#D5ECE4] text-[#0D6E52] px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer"
                                >
                                  <Receipt size={12} weight="regular" />
                                  <span>
                                    {tx.receipt_note ? "Nota · lihat" : "Lihat nota"}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                          {tx.receipt_note && (
                            <p className="text-[11px] text-[#768079] truncate mt-0.5">
                              Bukti: {tx.receipt_note}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 pl-13 sm:pl-0">
                        <span
                          className={`hidden sm:inline font-mono text-sm font-semibold tabular-nums mr-1 ${
                            tx.type === "income"
                              ? "text-[#0D6E52]"
                              : tx.type === "expense"
                              ? "text-[#C83E37]"
                              : "text-[#2B5B84]"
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
                          disabled={isPending}
                          onClick={() => setEditingTx(tx)}
                          title="Ubah transaksi"
                          aria-label="Ubah transaksi"
                          className="min-w-[44px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.95] text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-[background-color,color,transform] cursor-pointer"
                        >
                          <PencilSimple size={15} />
                        </button>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setDeletingTx(tx)}
                          title="Hapus transaksi & kembalikan saldo"
                          aria-label="Hapus transaksi"
                          className="min-w-[44px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#F6F7F4] hover:bg-[#C83E37]/10 active:scale-[0.95] text-[#5A655E] hover:text-[#C83E37] flex items-center justify-center transition-[background-color,color,transform] cursor-pointer"
                        >
                          <Trash size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </BezelCard>
            );
          })}

          {hasMoreTransactions && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 30)}
                className="min-h-[44px] rounded-full bg-white hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] border border-[#141916]/[0.12] px-5 py-2 text-xs font-semibold transition-[background-color,transform] cursor-pointer"
              >
                Tampilkan lebih banyak ({filtered.length - visibleLimit} tersisa)
              </button>
            </div>
          )}
        </PageSectionReveal>
      )}

      <ModalSheet
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={`Catat Transaksi · ${session.activeSpace.name}`}
        subtitle="Kalkulator nominal built-in aktif."
      >
        {addModalOpen && (
          <TransactionForm
            spaceId={session.activeSpace.id}
            wallets={session.wallets}
            categories={session.categories}
            onSuccess={() => {
              setAddModalOpen(false);
              showToast("Transaksi berhasil dicatat");
            }}
          />
        )}
      </ModalSheet>

      <ModalSheet
        open={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        title={`Ubah Transaksi · ${session.activeSpace.name}`}
        subtitle="Ubah nominal, tipe, kantong, kategori, kebutuhan/keinginan, catatan, atau foto nota."
      >
        {editingTx && (
          <TransactionForm
            key={`tx-edit-${editingTx.id}`}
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

      {categoryModalOpen && (
        <CategoryManagerModal
          open={categoryModalOpen}
          onClose={() => setCategoryModalOpen(false)}
          spaceId={session.activeSpace.id}
          spaceName={session.activeSpace.name}
          categories={session.categories}
        />
      )}

      {reportModalOpen && (
        <ReportDownloadModal
          open={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          accountName={session.user.full_name}
          accountEmail={session.user.email}
          spaceName={session.activeSpace.name}
          spaceType={session.activeSpace.type}
          transactions={initialTransactions}
          wallets={session.wallets}
          debts={debts}
          defaultMonth={monthFilter !== "all" ? monthFilter : currentMonth}
        />
      )}
      {previewReceiptTx && (
        <ReceiptPreviewModal
          transaction={previewReceiptTx}
          onClose={() => setPreviewReceiptTx(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Transaksi Ini?"
        description="Tindakan ini akan menghapus catatan transaksi secara permanen."
        confirmLabel="Ya, Hapus Transaksi"
        isPending={isPending}
        detailItems={
          deletingTx
            ? [
                {
                  label: "Keterangan",
                  value:
                    deletingTx.note ||
                    deletingTx.category_name ||
                    "Transaksi",
                },
                {
                  label: "Nominal",
                  value:
                    deletingTx.type === "income"
                      ? `+${formatIDR(deletingTx.amount)}`
                      : deletingTx.type === "expense"
                      ? `-${formatIDR(deletingTx.amount)}`
                      : formatIDR(deletingTx.amount),
                  mono: true,
                  tone:
                    deletingTx.type === "income"
                      ? "positive"
                      : deletingTx.type === "expense"
                      ? "danger"
                      : "default",
                },
                ...(deletingTx.type === "transfer" && deletingTx.admin_fee > 0
                  ? [
                      {
                        label: "Biaya admin",
                        value: formatIDR(deletingTx.admin_fee),
                        mono: true,
                        tone: "danger" as const,
                      },
                    ]
                  : []),
                {
                  label: "Kantong",
                  value: deletingTx.destination_wallet_name
                    ? `${deletingTx.wallet_name} → ${deletingTx.destination_wallet_name}`
                    : deletingTx.wallet_name,
                },
                {
                  label: "Tanggal",
                  value: formatDateID(deletingTx.occurred_at),
                },
              ]
            : undefined
        }
        warningNote={
          deletingTx?.receipt_path
            ? "Saldo kantong akan otomatis dikembalikan dan foto nota yang terlampir akan ikut terhapus permanen."
            : "Saldo kantong terkait akan otomatis dikembalikan seperti sebelum transaksi ini dicatat."
        }
      />
    </div>
  );
}
