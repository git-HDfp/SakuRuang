"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarBlank,
  Check,
  CheckCircle,
  Clock,
  Coins,
  DownloadSimple,
  HandCoins,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  Warning,
  WarningCircle,
} from "@phosphor-icons/react";
import { AmountCalculator } from "@/components/calculator/amount-calculator";
import { MaskedMoney } from "@/components/ui/balance-visibility";
import { BezelCard } from "@/components/ui/bezel-card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorBanner } from "@/components/ui/empty-state";
import { ModalSheet } from "@/components/ui/modal-sheet";
import {
  createDebtAction,
  deleteDebtAction,
  recordDebtPaymentAction,
  updateDebtAction,
} from "@/actions/debts";
import { formatDateID, formatIDR, getTodayISO } from "@/lib/format";
import type {
  AppSessionContext,
  DebtRecord,
  DebtType,
  TransactionWithRelations,
} from "@/lib/types/database";

const ReportDownloadModal = dynamic(
  () =>
    import("@/components/reports/report-download-modal").then(
      (mod) => mod.ReportDownloadModal
    ),
  { ssr: false }
);

function getDaysUntilDue(dueDate: string | null): number | null {
  if (!dueDate) return null;
  const today = getTodayISO();
  const [ty, tm, td] = today.split("-").map(Number);
  const [dy, dm, dd] = dueDate.slice(0, 10).split("-").map(Number);
  const todayMs = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const dueMs = Date.UTC(dy, (dm || 1) - 1, dd || 1);
  return Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function DebtsClient({
  session,
  debts,
  transactions,
  currentMonth,
}: {
  session: AppSessionContext;
  debts: DebtRecord[];
  transactions: TransactionWithRelations[];
  currentMonth: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<"all" | "payable" | "receivable" | "settled">(
    "all"
  );
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtRecord | null>(null);
  const [payingDebt, setPayingDebt] = useState<DebtRecord | null>(null);
  const [deletingDebt, setDeletingDebt] = useState<DebtRecord | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [modalKey, setModalKey] = useState(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Create / Edit Form State
  const [type, setType] = useState<DebtType>("payable");
  const [personName, setPersonName] = useState("");
  const [title, setTitle] = useState("");
  const [totalAmount, setTotalAmount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");

  // Payment / Settlement Form State
  const [payAmount, setPayAmount] = useState(0);
  const [recordToWallet, setRecordToWallet] = useState(false);
  const [payWalletId, setPayWalletId] = useState(session.wallets[0]?.id ?? "");
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNote, setPayNote] = useState("");

  const stats = useMemo(() => {
    let totalPayable = 0;
    let totalReceivable = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;

    for (const d of debts) {
      if (d.status === "settled") continue;
      if (d.type === "payable") totalPayable += d.remaining_amount;
      else totalReceivable += d.remaining_amount;

      const diff = getDaysUntilDue(d.due_date);
      if (diff !== null) {
        if (diff < 0) overdueCount += 1;
        else if (diff <= 3) dueSoonCount += 1;
      }
    }

    return {
      totalPayable,
      totalReceivable,
      netPosition: totalReceivable - totalPayable,
      overdueCount,
      dueSoonCount,
    };
  }, [debts]);

  const filtered = useMemo(() => {
    return debts.filter((d) => {
      if (tab === "payable" && (d.type !== "payable" || d.status === "settled")) {
        return false;
      }
      if (
        tab === "receivable" &&
        (d.type !== "receivable" || d.status === "settled")
      ) {
        return false;
      }
      if (tab === "settled" && d.status !== "settled") {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchPerson = d.person_name.toLowerCase().includes(q);
        const matchTitle = d.title.toLowerCase().includes(q);
        const matchNote = (d.note ?? "").toLowerCase().includes(q);
        if (!matchPerson && !matchTitle && !matchNote) return false;
      }
      return true;
    });
  }, [debts, tab, search]);

  function openCreateModal(defaultType: DebtType = "payable") {
    setEditingDebt(null);
    setType(defaultType);
    setPersonName("");
    setTitle("");
    setTotalAmount(0);
    setPaidAmount(0);
    setDueDate("");
    setNote("");
    setErrorMsg(null);
    setModalKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEditModal(debt: DebtRecord) {
    setEditingDebt(debt);
    setType(debt.type);
    setPersonName(debt.person_name);
    setTitle(debt.title);
    setTotalAmount(debt.total_amount);
    setPaidAmount(debt.paid_amount);
    setDueDate(debt.due_date ? debt.due_date.slice(0, 10) : "");
    setNote(debt.note ?? "");
    setErrorMsg(null);
    setModalKey((k) => k + 1);
    setFormOpen(true);
  }

  function openPaymentModal(debt: DebtRecord, fullSettlement: boolean) {
    setPayingDebt(debt);
    setPayAmount(fullSettlement ? debt.remaining_amount : 0);
    setRecordToWallet(false);
    setPayWalletId(session.wallets[0]?.id ?? "");
    setPayDate(getTodayISO());
    setPayNote("");
    setErrorMsg(null);
    setModalKey((k) => k + 1);
  }

  function handleSaveDebt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setPageError(null);
    setNoticeMsg(null);

    startTransition(async () => {
      if (editingDebt) {
        const res = await updateDebtAction({
          id: editingDebt.id,
          spaceId: session.activeSpace.id,
          type,
          personName,
          title,
          totalAmount,
          paidAmount,
          dueDate: dueDate || null,
          note,
        });
        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }
        setFormOpen(false);
        setEditingDebt(null);
        setNoticeMsg(`Catatan "${title.trim()}" berhasil diperbarui.`);
        router.refresh();
      } else {
        const res = await createDebtAction({
          spaceId: session.activeSpace.id,
          type,
          personName,
          title,
          totalAmount,
          paidAmount,
          dueDate: dueDate || null,
          note,
        });
        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }
        setFormOpen(false);
        setNoticeMsg(
          `Catatan ${type === "payable" ? "utang" : "piutang"} "${title.trim()}" berhasil ditambahkan.`
        );
        router.refresh();
      }
    });
  }

  function handleSubmitPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!payingDebt) return;
    setErrorMsg(null);
    setPageError(null);
    setNoticeMsg(null);

    const target = payingDebt;
    startTransition(async () => {
      const res = await recordDebtPaymentAction({
        debtId: target.id,
        spaceId: session.activeSpace.id,
        amount: payAmount,
        recordToWallet,
        walletId: recordToWallet ? payWalletId : null,
        occurredAt: payDate,
        note: payNote.trim() || undefined,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setPayingDebt(null);
      if (res.data.status === "settled") {
        setNoticeMsg(
          `"${target.title}" (${target.person_name}) telah ditandai LUNAS${
            res.data.transactionId ? " dan dicatat ke kantong." : "."
          }`
        );
      } else {
        setNoticeMsg(
          `Cicilan ${formatIDR(payAmount)} untuk "${target.title}" berhasil dicatat. Sisa: ${formatIDR(
            res.data.remainingAmount
          )}.`
        );
      }
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deletingDebt) return;
    const target = deletingDebt;
    setPageError(null);
    setNoticeMsg(null);

    startTransition(async () => {
      const res = await deleteDebtAction(target.id, session.activeSpace.id);
      if (!res.ok) {
        setPageError(res.error);
        setDeletingDebt(null);
        return;
      }
      setDeletingDebt(null);
      setNoticeMsg(`Catatan "${target.title}" berhasil dihapus.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#141916]">
            Utang & Piutang
          </h1>
          <p className="text-xs text-[#5A655E] mt-1">
            Lacak tanggungan utang dan piutang di{" "}
            <span className="font-semibold text-[#141916]">
              {session.activeSpace.name}
            </span>{" "}
            beserta cicilan dan jatuh temponya agar tidak ada yang terlewat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="min-h-[40px] rounded-lg bg-white hover:bg-[#EFEFE9] active:scale-[0.98] text-[#141916] px-4 py-2 text-xs font-semibold flex items-center gap-1.5 ring-1 ring-[#141916]/12 transition-colors cursor-pointer"
          >
            <DownloadSimple size={15} weight="bold" className="text-[#0D6E52]" />
            <span>Unduh Laporan</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal("payable")}
            className="min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <Plus size={15} weight="bold" />
            <span>Catat Utang / Piutang</span>
          </button>
        </div>
      </div>

      {pageError && (
        <ErrorBanner message={pageError} onRetry={() => setPageError(null)} />
      )}

      {noticeMsg && (
        <div
          role="status"
          className="rounded-xl bg-[#E6F4EF] border border-[#0D6E52]/20 px-4 py-3 text-xs font-medium text-[#0D6E52] flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <Check size={15} weight="bold" className="shrink-0" />
            <span>{noticeMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="text-[11px] font-semibold text-[#0D6E52] hover:underline cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Overdue / Due Soon Alert */}
      {(stats.overdueCount > 0 || stats.dueSoonCount > 0) && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3 text-xs border flex items-start sm:items-center gap-2.5 ${
            stats.overdueCount > 0
              ? "bg-[#C83E37]/[0.08] border-[#C83E37]/25 text-[#9B2C26]"
              : "bg-[#C4781A]/[0.1] border-[#C4781A]/25 text-[#8F560E]"
          }`}
        >
          <Warning size={17} weight="duotone" className="shrink-0 mt-0.5 sm:mt-0" />
          <span>
            {stats.overdueCount > 0 && (
              <strong>{stats.overdueCount} catatan sudah melewati jatuh tempo. </strong>
            )}
            {stats.dueSoonCount > 0 && (
              <span>
                {stats.dueSoonCount} catatan akan jatuh tempo dalam 3 hari ke depan.
              </span>
            )}
          </span>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <BezelCard innerClassName="p-4">
          <div className="flex items-center gap-1.5 text-xs text-[#5A655E]">
            <ArrowUpRight size={14} weight="bold" className="text-[#C83E37]" />
            <span>Sisa Utang Saya</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#C83E37] tabular-nums">
            <MaskedMoney amount={stats.totalPayable} maskLength={6} />
          </p>
          <p className="mt-1 text-[11px] text-[#768079]">
            Kewajiban yang perlu dibayar ke pihak lain
          </p>
        </BezelCard>

        <BezelCard innerClassName="p-4">
          <div className="flex items-center gap-1.5 text-xs text-[#5A655E]">
            <ArrowDownLeft size={14} weight="bold" className="text-[#0D6E52]" />
            <span>Sisa Piutang (Ditagih)</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0D6E52] tabular-nums">
            <MaskedMoney amount={stats.totalReceivable} maskLength={6} />
          </p>
          <p className="mt-1 text-[11px] text-[#768079]">
            Dana yang belum dikembalikan oleh pihak lain
          </p>
        </BezelCard>

        <BezelCard innerClassName="p-4">
          <div className="flex items-center gap-1.5 text-xs text-[#5A655E]">
            <HandCoins size={14} weight="duotone" className="text-[#141916]" />
            <span>Posisi Bersih (Piutang − Utang)</span>
          </div>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              stats.netPosition >= 0 ? "text-[#0D6E52]" : "text-[#C83E37]"
            }`}
          >
            <MaskedMoney
              amount={Math.abs(stats.netPosition)}
              prefix={stats.netPosition < 0 ? "-" : "+"}
              maskLength={6}
            />
          </p>
          <p className="mt-1 text-[11px] text-[#768079]">
            {stats.netPosition >= 0
              ? "Piutang lebih besar atau seimbang"
              : "Total utang lebih besar dari piutang"}
          </p>
        </BezelCard>
      </div>

      {/* Filter Tabs + Search */}
      <BezelCard innerClassName="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `Semua (${debts.length})` },
            {
              id: "payable",
              label: `Utang Aktif (${
                debts.filter((d) => d.type === "payable" && d.status !== "settled")
                  .length
              })`,
            },
            {
              id: "receivable",
              label: `Piutang Aktif (${
                debts.filter(
                  (d) => d.type === "receivable" && d.status !== "settled"
                ).length
              })`,
            },
            {
              id: "settled",
              label: `Lunas (${debts.filter((d) => d.status === "settled").length})`,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setTab(item.id as "all" | "payable" | "receivable" | "settled")
              }
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === item.id
                  ? "bg-[#0D6E52] text-white"
                  : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <MagnifyingGlass
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5A655E]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pihak atau keperluan..."
            aria-label="Cari catatan utang atau piutang"
            className="min-h-[40px] w-full rounded-xl bg-[#F6F7F4] pl-9 pr-3 py-1.5 text-xs text-[#141916] ring-1 ring-[#141916]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
          />
        </div>
      </BezelCard>

      {/* Debts List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon="HandCoins"
          title="Belum Ada Catatan Utang / Piutang"
          description="Catat utang maupun piutang beserta tanggal jatuh temponya di sini. Saat nanti dicicil atau dilunasi, kamu bisa langsung memperbarui progresnya atau mencatat ke kantong."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => openCreateModal("payable")}
                className="rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                + Catat Utang
              </button>
              <button
                type="button"
                onClick={() => openCreateModal("receivable")}
                className="rounded-lg bg-[#EFEFE9] hover:bg-[#E4E5DD] text-[#141916] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                + Catat Piutang
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((d) => {
            const isSettled = d.status === "settled";
            const isPayable = d.type === "payable";
            const daysUntil = isSettled ? null : getDaysUntilDue(d.due_date);
            const isOverdue = daysUntil !== null && daysUntil < 0;
            const isDueSoon = daysUntil !== null && daysUntil >= 0 && daysUntil <= 3;

            return (
              <BezelCard
                key={d.id}
                innerClassName={`flex flex-col justify-between space-y-4 ${
                  isSettled ? "opacity-80" : ""
                }`}
              >
                <div className="space-y-3">
                  {/* Top Row: Badges + Edit/Delete */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isPayable
                              ? "bg-[#C83E37]/12 text-[#C83E37]"
                              : "bg-[#E6F4EF] text-[#0D6E52]"
                          }`}
                        >
                          {isPayable ? (
                            <>
                              <ArrowUpRight size={12} weight="bold" />
                              <span>Utang Saya</span>
                            </>
                          ) : (
                            <>
                              <ArrowDownLeft size={12} weight="bold" />
                              <span>Piutang</span>
                            </>
                          )}
                        </span>

                        {isSettled ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EF] text-[#0D6E52] px-2.5 py-0.5 text-[11px] font-semibold">
                            <CheckCircle size={12} weight="fill" />
                            <span>Lunas</span>
                          </span>
                        ) : isOverdue ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C83E37] text-white px-2.5 py-0.5 text-[11px] font-semibold">
                            <Warning size={12} weight="fill" />
                            <span>Terlambat {Math.abs(daysUntil)} hr</span>
                          </span>
                        ) : isDueSoon ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C4781A]/15 text-[#9C5C0E] px-2.5 py-0.5 text-[11px] font-semibold">
                            <Clock size={12} weight="fill" />
                            <span>
                              {daysUntil === 0
                                ? "Jatuh tempo hari ini"
                                : `Jatuh tempo H-${daysUntil}`}
                            </span>
                          </span>
                        ) : d.status === "partial" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#2B5B84]/12 text-[#2B5B84] px-2.5 py-0.5 text-[11px] font-semibold">
                            <span>Cicil · {d.progress_percentage}%</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EFEFE9] text-[#5A655E] px-2.5 py-0.5 text-[11px] font-semibold">
                            <span>Belum Lunas</span>
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-semibold tracking-tight text-[#141916] truncate">
                        {d.title}
                      </h2>
                      <p className="text-xs text-[#5A655E]">
                        {isPayable ? "Kepada" : "Dari"}:{" "}
                        <strong className="text-[#141916]">
                          {d.person_name}
                        </strong>
                        {d.due_date && (
                          <>
                            {" "}
                            ·{" "}
                            <span className="inline-flex items-center gap-1">
                              <CalendarBlank size={12} />
                              <span>Jatuh tempo {formatDateID(d.due_date)}</span>
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(d)}
                        title="Ubah catatan"
                        aria-label={`Ubah ${d.title}`}
                        className="min-w-[34px] min-h-[34px] rounded-xl bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <PencilSimple size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setDeletingDebt(d)}
                        title="Hapus catatan"
                        aria-label={`Hapus ${d.title}`}
                        className="min-w-[34px] min-h-[34px] rounded-xl bg-[#F6F7F4] hover:bg-[#C83E37]/10 text-[#5A655E] hover:text-[#C83E37] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  </div>

                  {d.note && (
                    <p className="text-xs text-[#5A655E] bg-[#F6F7F4] rounded-xl px-3 py-2 border border-[#141916]/[0.05]">
                      {d.note}
                    </p>
                  )}

                  {/* Amounts & Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
                      <div>
                        <span className="block font-sans text-[11px] text-[#5A655E]">
                          {isSettled ? "Total Lunas" : "Sisa Tagihan"}
                        </span>
                        <span
                          className={`text-xl font-semibold ${
                            isSettled
                              ? "text-[#0D6E52]"
                              : isPayable
                              ? "text-[#C83E37]"
                              : "text-[#0D6E52]"
                          }`}
                        >
                          {formatIDR(isSettled ? d.total_amount : d.remaining_amount)}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="block font-sans text-[11px] text-[#5A655E]">
                          Terbayar / Total
                        </span>
                        <span className="text-xs font-medium text-[#5A655E]">
                          {formatIDR(d.paid_amount)} / {formatIDR(d.total_amount)}
                        </span>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-[#EFEFE9] overflow-hidden">
                      <div
                        style={{ width: `${d.progress_percentage}%` }}
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          isSettled
                            ? "bg-[#0D6E52]"
                            : isPayable
                            ? "bg-[#C4781A]"
                            : "bg-[#0D6E52]"
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                {!isSettled && (
                  <div className="pt-3 border-t border-[#141916]/[0.07] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => openPaymentModal(d, false)}
                      className="min-h-[40px] flex-1 rounded-xl bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.08] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Coins size={15} weight="duotone" className="text-[#0D6E52]" />
                      <span>Bayar Cicilan</span>
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => openPaymentModal(d, true)}
                      className="min-h-[40px] flex-1 rounded-xl bg-[#0D6E52] hover:bg-[#095740] text-white px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check size={15} weight="bold" />
                      <span>Lunasi Semua</span>
                    </button>
                  </div>
                )}
              </BezelCard>
            );
          })}
        </div>
      )}

      {/* Create / Edit Debt Modal */}
      <ModalSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingDebt(null);
        }}
        title={
          editingDebt
            ? `Ubah Catatan · ${editingDebt.title}`
            : "Catat Utang / Piutang Baru"
        }
        subtitle="Mencatat di sini tidak mengubah saldo dompet. Opsi catat ke kantong tersedia saat pembayaran/pelunasan."
      >
        <form onSubmit={handleSaveDebt} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37] flex items-center gap-2"
            >
              <WarningCircle size={16} weight="fill" className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Type Selector */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EFEFE9] p-1">
            <button
              type="button"
              onClick={() => setType("payable")}
              className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                type === "payable"
                  ? "bg-white text-[#C83E37] shadow-[0_1px_2px_rgba(20,25,22,0.06)]"
                  : "text-[#5A655E] hover:text-[#141916]"
              }`}
            >
              <ArrowUpRight size={15} weight="bold" />
              <span>Utang Saya</span>
            </button>

            <button
              type="button"
              onClick={() => setType("receivable")}
              className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                type === "receivable"
                  ? "bg-white text-[#0D6E52] shadow-[0_1px_2px_rgba(20,25,22,0.06)]"
                  : "text-[#5A655E] hover:text-[#141916]"
              }`}
            >
              <ArrowDownLeft size={15} weight="bold" />
              <span>Piutang (Orang Berutang)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="debt-person"
                className="text-xs font-medium text-[#141916]"
              >
                {type === "payable" ? "Berutang Kepada" : "Nama Peminjam"}
              </label>
              <input
                id="debt-person"
                type="text"
                required
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder={
                  type === "payable"
                    ? "Contoh: Budi / PayLater / Kakak"
                    : "Contoh: Rina / Rekan Kantor"
                }
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="debt-due"
                className="text-xs font-medium text-[#141916]"
              >
                Tanggal Jatuh Tempo (opsional)
              </label>
              <input
                id="debt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 font-mono text-xs text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="debt-title"
              className="text-xs font-medium text-[#141916]"
            >
              Keperluan / Judul Catatan
            </label>
            <input
              id="debt-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Talangan tiket kereta / Cicilan laptop"
              className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
            />
          </div>

          <AmountCalculator
            key={`debt-amount-calc-${modalKey}`}
            value={totalAmount}
            onChange={setTotalAmount}
            label="Total Nominal (Rp)"
            defaultOpenKeypad={!editingDebt}
          />

          {editingDebt && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="debt-paid"
                className="text-xs font-medium text-[#141916]"
              >
                Sudah Terbayar (Rp)
              </label>
              <input
                id="debt-paid"
                type="number"
                min={0}
                max={totalAmount}
                value={paidAmount}
                onChange={(e) =>
                  setPaidAmount(
                    Math.max(0, Math.trunc(Number(e.target.value) || 0))
                  )
                }
                className="min-h-[42px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 font-mono text-xs text-[#141916] ring-1 ring-[#141916]/12 tabular-nums"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="debt-note"
              className="text-xs font-medium text-[#141916]"
            >
              Catatan Tambahan (opsional)
            </label>
            <input
              id="debt-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Transfer ke BCA 1234567890 a.n. Budi"
              className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
            />
          </div>

          <button
            type="submit"
            disabled={
              isPending || !personName.trim() || !title.trim() || totalAmount <= 0
            }
            className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check size={17} weight="bold" />
            <span>
              {isPending
                ? "Menyimpan..."
                : editingDebt
                ? "Simpan Perubahan"
                : `Simpan Catatan ${totalAmount > 0 ? formatIDR(totalAmount) : ""}`}
            </span>
          </button>
        </form>
      </ModalSheet>

      {/* Record Payment / Settlement Modal */}
      <ModalSheet
        open={Boolean(payingDebt)}
        onClose={() => setPayingDebt(null)}
        title={
          payingDebt
            ? `Pembayaran · ${payingDebt.title}`
            : "Catat Pembayaran"
        }
        subtitle={
          payingDebt
            ? `${payingDebt.type === "payable" ? "Bayar utang ke" : "Terima pelunasan dari"} ${payingDebt.person_name} · Sisa ${formatIDR(payingDebt.remaining_amount)}`
            : undefined
        }
      >
        {payingDebt && (
          <form onSubmit={handleSubmitPayment} className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37] flex items-center gap-2"
              >
                <WarningCircle size={16} weight="fill" className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.07] p-3.5 flex items-center justify-between text-xs">
              <span className="text-[#5A655E]">Sisa yang perlu dilunasi</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-[#141916] tabular-nums">
                  {formatIDR(payingDebt.remaining_amount)}
                </span>
                {payAmount !== payingDebt.remaining_amount && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayAmount(payingDebt.remaining_amount);
                      setModalKey((k) => k + 1);
                    }}
                    className="rounded-md bg-[#E6F4EF] hover:bg-[#D5ECE4] text-[#0D6E52] px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                  >
                    Isi Penuh
                  </button>
                )}
              </div>
            </div>

            <AmountCalculator
              key={`debt-pay-calc-${modalKey}`}
              value={payAmount}
              onChange={(val) =>
                setPayAmount(Math.min(payingDebt.remaining_amount, val))
              }
              label="Nominal Pembayaran / Cicilan (Rp)"
              defaultOpenKeypad={false}
            />

            {/* Optional Record to Wallet Checkbox */}
            <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.08] p-3.5 space-y-3">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-[#141916] block">
                    Catat ke kantong & riwayat transaksi
                  </span>
                  <span className="text-[11px] text-[#5A655E]">
                    {payingDebt.type === "payable"
                      ? "Saldo kantong otomatis berkurang sebagai pengeluaran pembayaran utang."
                      : "Saldo kantong otomatis bertambah sebagai pemasukan pelunasan piutang."}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={recordToWallet}
                  onChange={(e) => setRecordToWallet(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-[#0D6E52] rounded cursor-pointer shrink-0"
                />
              </label>

              {recordToWallet && (
                <div className="pt-2.5 border-t border-[#141916]/[0.07] space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="pay-wallet"
                        className="text-xs font-medium text-[#141916]"
                      >
                        {payingDebt.type === "payable"
                          ? "Bayar dari kantong"
                          : "Masuk ke kantong"}
                      </label>
                      <select
                        id="pay-wallet"
                        value={payWalletId}
                        onChange={(e) => setPayWalletId(e.target.value)}
                        className="min-h-[42px] w-full rounded-lg bg-white px-3 py-1.5 text-xs text-[#141916] ring-1 ring-[#141916]/12"
                      >
                        {session.wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({formatIDR(w.balance)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="pay-date"
                        className="text-xs font-medium text-[#141916]"
                      >
                        Tanggal
                      </label>
                      <input
                        id="pay-date"
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="min-h-[42px] w-full rounded-lg bg-white px-3 py-1.5 font-mono text-xs text-[#141916] ring-1 ring-[#141916]/12 tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="pay-note"
                      className="text-xs font-medium text-[#141916]"
                    >
                      Catatan transaksi (opsional)
                    </label>
                    <input
                      id="pay-note"
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Kosongkan untuk catatan otomatis"
                      className="min-h-[40px] w-full rounded-lg bg-white px-3 py-1.5 text-xs text-[#141916] ring-1 ring-[#141916]/12"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isPending || payAmount <= 0}
              className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check size={17} weight="bold" />
              <span>
                {isPending
                  ? "Memproses..."
                  : payAmount >= payingDebt.remaining_amount
                  ? `Lunasi ${formatIDR(payAmount)}`
                  : `Catat Cicilan ${payAmount > 0 ? formatIDR(payAmount) : ""}`}
              </span>
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Confirm Delete Debt Dialog */}
      <ConfirmDialog
        open={Boolean(deletingDebt)}
        onClose={() => setDeletingDebt(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Catatan Utang / Piutang?"
        description="Catatan ini akan dihapus permanen dari daftar pemantauan utang & piutang."
        confirmLabel="Ya, Hapus Catatan"
        isPending={isPending}
        detailItems={
          deletingDebt
            ? [
                {
                  label: "Jenis",
                  value:
                    deletingDebt.type === "payable" ? "Utang Saya" : "Piutang",
                },
                { label: "Pihak", value: deletingDebt.person_name },
                { label: "Keperluan", value: deletingDebt.title },
                {
                  label: "Sisa belum lunas",
                  value: formatIDR(deletingDebt.remaining_amount),
                  mono: true,
                  tone:
                    deletingDebt.type === "payable" ? "danger" : "positive",
                },
              ]
            : undefined
        }
        warningNote="Transaksi cicilan yang sudah terlanjur dicatat ke kantong tetap tersimpan di Riwayat Transaksi."
      />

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
          debts={debts}
          defaultMonth={currentMonth}
        />
      )}
    </div>
  );
}
