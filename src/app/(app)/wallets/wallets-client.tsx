"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import {
  Archive,
  ArrowsLeftRight,
  Check,
  Coins,
  PencilSimple,
  Plus,
  SlidersHorizontal,
  UsersThree,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  APP_SPRING,
  AnimatedProgressBar,
  PageSectionReveal,
} from "@/components/ui/app-motion";
import {
  BalanceToggleButton,
  MaskedMoney,
} from "@/components/ui/balance-visibility";
import { BezelCard } from "@/components/ui/bezel-card";
import { CategoryIcon, AVAILABLE_ICONS } from "@/components/ui/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from "@/components/ui/empty-state";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { useToast } from "@/components/ui/toast";

const AmountCalculator = dynamic(
  () =>
    import("@/components/calculator/amount-calculator").then(
      (mod) => mod.AmountCalculator
    ),
  {
    loading: () => <SkeletonBlock className="h-[260px] w-full" />,
  }
);
import {
  adjustWalletBalanceAction,
  archiveWalletAction,
  createWalletAction,
  transferBetweenWalletsAction,
  updateWalletAction,
} from "@/actions/wallets";
import { formatIDR, getTodayISO } from "@/lib/format";
import type {
  AppSessionContext,
  Wallet,
  WalletType,
} from "@/lib/types/database";

const WALLET_TYPES: Array<{ value: WalletType; label: string }> = [
  { value: "bank", label: "Rekening Bank" },
  { value: "ewallet", label: "E-Wallet / Dompet Digital" },
  { value: "cash", label: "Uang Tunai / Kas" },
  { value: "savings", label: "Kantong Tabungan" },
  { value: "investment", label: "Kantong Investasi" },
];

const WALLET_COLORS = [
  "#0D6E52",
  "#2B5B84",
  "#C4781A",
  "#B84A39",
  "#4F6D5A",
  "#2A7B76",
  "#6D5D7A",
  "#8C6D46",
];

const TRANSFER_FEE_PRESETS = [
  { label: "Gratis", value: 0 },
  { label: "Rp 1.000", value: 1000 },
  { label: "Rp 2.500", value: 2500 },
  { label: "Rp 6.500", value: 6500 },
];

export function WalletsClient({ session }: { session: AppSessionContext }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [createOpen, setCreateOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [adjustingWallet, setAdjustingWallet] = useState<Wallet | null>(null);
  const [archivingWallet, setArchivingWallet] = useState<Wallet | null>(null);
  const [modalKey, setModalKey] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Create & Edit Wallet Form State
  const [targetSpaceId, setTargetSpaceId] = useState<string>(
    session.activeSpace.id
  );
  const [name, setName] = useState("");
  const [type, setType] = useState<WalletType>("bank");
  const [initialBalance, setInitialBalance] = useState(0);
  const [color, setColor] = useState("#0D6E52");
  const [icon, setIcon] = useState("Wallet");

  // Balance Adjust / Initial Balance Form State
  const [adjustMode, setAdjustMode] = useState<"initial" | "adjust">("initial");
  const [adjustTargetAmount, setAdjustTargetAmount] = useState<number>(0);
  const [adjustRecordAsTx, setAdjustRecordAsTx] = useState<boolean>(false);
  const [adjustCategoryId, setAdjustCategoryId] = useState<string>("");
  const [adjustDate, setAdjustDate] = useState<string>(getTodayISO());
  const [adjustNote, setAdjustNote] = useState<string>("");

  // Transfer Form State
  const [sourceWalletId, setSourceWalletId] = useState<string>(
    session.wallets[0]?.id ?? ""
  );
  const [destinationWalletId, setDestinationWalletId] = useState<string>(
    session.wallets[1]?.id ?? session.wallets[0]?.id ?? ""
  );
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [transferAdminFee, setTransferAdminFee] = useState<number>(0);
  const [transferDate, setTransferDate] = useState<string>(getTodayISO());
  const [transferNote, setTransferNote] = useState<string>("");

  const totalBalance = session.wallets.reduce((acc, w) => acc + w.balance, 0);

  function openCreateModal() {
    setTargetSpaceId(session.activeSpace.id);
    setName("");
    setType("bank");
    setInitialBalance(0);
    setColor("#0D6E52");
    setIcon("Wallet");
    setErrorMsg(null);
    setModalKey((k) => k + 1);
    setCreateOpen(true);
  }

  function openEditModal(wallet: Wallet) {
    setEditingWallet(wallet);
    setName(wallet.name);
    setType(wallet.type);
    setColor(wallet.color);
    setIcon(wallet.icon);
    setErrorMsg(null);
  }

  function openAdjustModal(
    wallet: Wallet,
    preferredMode?: "initial" | "adjust"
  ) {
    const defaultMode: "initial" | "adjust" =
      preferredMode ??
      (wallet.balance === 0 && wallet.initial_balance === 0
        ? "initial"
        : "adjust");

    setAdjustingWallet(wallet);
    setAdjustMode(defaultMode);
    setAdjustTargetAmount(
      defaultMode === "initial"
        ? Math.max(0, wallet.initial_balance)
        : Math.max(0, wallet.balance)
    );
    setAdjustRecordAsTx(false);
    setAdjustCategoryId("");
    setAdjustDate(getTodayISO());
    setAdjustNote("");
    setErrorMsg(null);
    setModalKey((k) => k + 1);
  }

  function handleSwitchAdjustMode(nextMode: "initial" | "adjust") {
    if (!adjustingWallet) return;
    setAdjustMode(nextMode);
    setAdjustTargetAmount(
      nextMode === "initial"
        ? Math.max(0, adjustingWallet.initial_balance)
        : Math.max(0, adjustingWallet.balance)
    );
    setAdjustRecordAsTx(false);
    setErrorMsg(null);
    setModalKey((k) => k + 1);
  }

  function handleCreateWallet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setPageError(null);

    startTransition(async () => {
      const res = await createWalletAction({
        spaceId: targetSpaceId,
        name,
        type,
        initialBalance,
        color,
        icon,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      const createdInOtherSpace = targetSpaceId !== session.activeSpace.id;
      const targetSpaceName =
        session.spaces.find((sp) => sp.id === targetSpaceId)?.name ??
        "ruang pilihan Anda";

      setCreateOpen(false);
      if (createdInOtherSpace) {
        const msg = `Kantong "${name.trim()}" ditambahkan ke ${targetSpaceName}. Pindah ruang untuk melihatnya.`;
        setNoticeMsg(msg);
        showToast(msg, "info");
      } else {
        showToast(`Kantong "${name.trim()}" berhasil ditambahkan.`);
      }
      router.refresh();
    });
  }

  function handleUpdateWallet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingWallet) return;
    setErrorMsg(null);
    setNoticeMsg(null);

    startTransition(async () => {
      const res = await updateWalletAction({
        id: editingWallet.id,
        name,
        type,
        color,
        icon,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setEditingWallet(null);
      showToast(`Kantong "${name.trim()}" berhasil diperbarui.`);
      router.refresh();
    });
  }

  function handleAdjustBalanceSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!adjustingWallet) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setPageError(null);

    const previewDelta = adjustTargetAmount - adjustingWallet.balance;
    const txDir = previewDelta >= 0 ? "income" : "expense";
    const matchingCategories = session.categories.filter(
      (c) => c.type === txDir
    );
    const resolvedCategoryId =
      adjustMode === "adjust" && adjustRecordAsTx
        ? adjustCategoryId || matchingCategories[0]?.id || null
        : null;

    startTransition(async () => {
      const res = await adjustWalletBalanceAction({
        spaceId: session.activeSpace.id,
        walletId: adjustingWallet.id,
        mode: adjustMode,
        targetAmount: adjustTargetAmount,
        recordAsTransaction: adjustMode === "adjust" ? adjustRecordAsTx : false,
        categoryId: resolvedCategoryId,
        occurredAt: adjustMode === "adjust" && adjustRecordAsTx ? adjustDate : undefined,
        note: adjustNote.trim() || undefined,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      const walletName = adjustingWallet.name;
      setAdjustingWallet(null);

      if (adjustMode === "initial") {
        showToast(
          `Saldo awal "${walletName}" ditetapkan menjadi ${formatIDR(
            adjustTargetAmount
          )}`
        );
      } else if (res.data.delta === 0) {
        showToast(`Saldo "${walletName}" sudah sesuai`, "info");
      } else if (res.data.transactionId) {
        showToast(
          `Saldo "${walletName}" disesuaikan & selisih dicatat di transaksi`
        );
      } else {
        showToast(
          `Saldo "${walletName}" disesuaikan menjadi ${formatIDR(
            res.data.newBalance
          )}`
        );
      }

      router.refresh();
    });
  }

  function handleConfirmArchiveWallet() {
    if (!archivingWallet) return;
    const targetWallet = archivingWallet;
    setPageError(null);
    setNoticeMsg(null);
    startTransition(async () => {
      const res = await archiveWalletAction(targetWallet.id);
      if (!res.ok) {
        setPageError(res.error);
        setArchivingWallet(null);
        showToast(res.error, "error");
        return;
      }
      setArchivingWallet(null);
      showToast(`Kantong "${targetWallet.name}" berhasil diarsipkan.`);
      router.refresh();
    });
  }

  function handleTransferSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const res = await transferBetweenWalletsAction({
        spaceId: session.activeSpace.id,
        sourceWalletId,
        destinationWalletId,
        amount: transferAmount,
        adminFee: transferAdminFee,
        occurredAt: transferDate,
        note: transferNote,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setTransferOpen(false);
      setTransferAmount(0);
      setTransferAdminFee(0);
      setTransferNote("");
      showToast("Transfer antar kantong berhasil dicatat");
      router.refresh();
    });
  }

  // Computed preview values for Adjust Balance modal
  const adjustDelta = adjustingWallet
    ? adjustMode === "adjust"
      ? adjustTargetAmount - adjustingWallet.balance
      : adjustTargetAmount - adjustingWallet.initial_balance
    : 0;

  const projectedBalanceAfterInitial = adjustingWallet
    ? adjustingWallet.balance +
      (adjustTargetAmount - adjustingWallet.initial_balance)
    : 0;

  const adjustTxType: "income" | "expense" =
    adjustDelta >= 0 ? "income" : "expense";
  const adjustCategories = session.categories.filter(
    (c) => c.type === adjustTxType
  );
  const selectedAdjustCategoryId = adjustCategories.some(
    (c) => c.id === adjustCategoryId
  )
    ? adjustCategoryId
    : adjustCategories[0]?.id ?? "";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#141916]">
            Multi-Kantong & Dompet
          </h1>
          <p className="text-xs text-[#5A655E] mt-1">
            Atur saldo awal, sesuaikan saldo aktual, atau pisahkan alokasi dana
            di{" "}
            <span className="font-semibold text-[#141916]">
              {session.activeSpace.name}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.wallets.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setSourceWalletId(session.wallets[0]?.id ?? "");
                setDestinationWalletId(session.wallets[1]?.id ?? "");
                setTransferAmount(0);
                setTransferAdminFee(0);
                setTransferDate(getTodayISO());
                setTransferNote("");
                setErrorMsg(null);
                setModalKey((k) => k + 1);
                setTransferOpen(true);
              }}
              className="min-h-[42px] rounded-full bg-[#EFEFE9] hover:bg-[#E4E5DD] text-[#141916] px-4 py-2 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowsLeftRight
                size={15}
                weight="bold"
                className="text-[#0D6E52]"
              />
              <span>Transfer Antar Kantong</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-5 py-2 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-[background-color,border-color,color,transform,opacity] duration-150 cursor-pointer"
          >
            <Plus size={15} weight="bold" />
            <span>Tambah Kantong Baru</span>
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

      {/* Total Balance Overview Banner */}
      <PageSectionReveal index={0}>
      <BezelCard innerClassName="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#5A655E]">
              Akumulasi Saldo ({session.wallets.length} Kantong Aktif)
            </span>
            <BalanceToggleButton variant="surface" />
          </div>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-[#141916] tabular-nums">
            <MaskedMoney amount={totalBalance} maskLength={7} />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EF] px-3.5 py-1.5 text-xs font-semibold text-[#0D6E52]">
            <UsersThree size={16} weight="duotone" />
            <span>
              {session.activeSpace.type === "family"
                ? `Dibagikan ke ${session.activeSpace.member_count} anggota keluarga`
                : "Kantong Privat (Hanya Anda)"}
            </span>
          </span>
        </div>
      </BezelCard>
      </PageSectionReveal>

      {/* Wallets Grid */}
      {session.wallets.length === 0 ? (
        <EmptyState
          icon="Wallet"
          title="Belum Ada Kantong Aktif"
          description="Buat kantong untuk rekening bank, e-wallet, dana darurat, atau kantong belanja keluarga."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              + Buat Kantong Pertama
            </button>
          }
        />
      ) : (
        <PageSectionReveal index={1} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {session.wallets.map((w) => {
            const shareRatio =
              totalBalance > 0
                ? Math.max(0, Math.round((w.balance / totalBalance) * 100))
                : 0;
            const needsInitialSetup =
              w.balance === 0 && w.initial_balance === 0;

            return (
              <BezelCard
                key={w.id}
                className="lg:col-span-6"
                innerClassName="flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={{
                          backgroundColor: `${w.color}18`,
                          color: w.color,
                        }}
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                      >
                        <CategoryIcon
                          name={w.icon}
                          size={22}
                          weight="duotone"
                        />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold tracking-tight text-[#141916] truncate">
                          {w.name}
                        </h2>
                        <span className="text-xs text-[#5A655E]">
                          {WALLET_TYPES.find((t) => t.value === w.type)?.label ??
                            w.type}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(w)}
                        title="Ubah nama, tipe, ikon, atau warna"
                        aria-label={`Ubah kantong ${w.name}`}
                        className="min-w-[44px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#F6F7F4] hover:bg-[#EFEFE9] active:scale-[0.95] text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-[background-color,color,transform] cursor-pointer"
                      >
                        <PencilSimple size={15} />
                      </button>
                      {session.wallets.length > 1 && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setArchivingWallet(w)}
                          title="Arsipkan kantong"
                          aria-label={`Arsipkan kantong ${w.name}`}
                          className="min-w-[44px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#F6F7F4] hover:bg-[#C83E37]/10 active:scale-[0.95] text-[#5A655E] hover:text-[#C83E37] flex items-center justify-center transition-[background-color,color,transform] cursor-pointer"
                        >
                          <Archive size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#5A655E]">Saldo Saat Ini</p>
                      <p className="mt-0.5 font-mono text-2xl font-semibold tracking-tight text-[#141916] tabular-nums">
                        <MaskedMoney amount={w.balance} maskLength={6} />
                      </p>
                      {w.initial_balance > 0 && (
                        <p className="mt-1 text-[11px] text-[#768079]">
                          Saldo awal:{" "}
                          <span className="font-mono font-medium text-[#5A655E] tabular-nums">
                            <MaskedMoney
                              amount={w.initial_balance}
                              maskLength={5}
                            />
                          </span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openAdjustModal(w)}
                      className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        needsInitialSetup
                          ? "bg-[#E6F4EF] hover:bg-[#D5ECE4] text-[#0D6E52] border border-[#0D6E52]/25"
                          : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.08]"
                      }`}
                    >
                      {needsInitialSetup ? (
                        <>
                          <Coins size={15} weight="duotone" />
                          <span>Atur Saldo Awal</span>
                        </>
                      ) : (
                        <>
                          <SlidersHorizontal
                            size={15}
                            weight="duotone"
                            className="text-[#0D6E52]"
                          />
                          <span>Sesuaikan Saldo</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-[#141916]/[0.07] space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#5A655E]">
                    <span>Porsi dari total saldo ruang</span>
                    <span className="font-mono font-semibold text-[#141916] tabular-nums">
                      {shareRatio}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percentage={shareRatio}
                    barColor={w.color}
                    trackClass="bg-[#EFEFE9]"
                    heightClass="h-1.5"
                  />
                </div>
              </BezelCard>
            );
          })}
        </PageSectionReveal>
      )}

      {/* Adjust / Initial Balance Modal */}
      <ModalSheet
        open={Boolean(adjustingWallet)}
        onClose={() => setAdjustingWallet(null)}
        title={
          adjustingWallet
            ? `Atur Saldo · ${adjustingWallet.name}`
            : "Atur & Sesuaikan Saldo"
        }
        subtitle="Tetapkan saldo awal atau samakan saldo dengan kondisi nyata rekening/dompet Anda."
      >
        {adjustingWallet && (
          <form onSubmit={handleAdjustBalanceSubmit} className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37] flex items-center gap-2"
              >
                <WarningCircle size={16} weight="fill" className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Mode Switcher Tabs with Sliding Active Pill */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EFEFE9] p-1">
              {(
                [
                  { id: "initial", label: "Atur Saldo Awal", icon: Coins },
                  {
                    id: "adjust",
                    label: "Sesuaikan Saldo",
                    icon: SlidersHorizontal,
                  },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const isActive = adjustMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSwitchAdjustMode(tab.id)}
                    className={`relative z-10 min-h-[44px] sm:min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? "text-[#0D6E52]"
                        : "text-[#5A655E] hover:text-[#141916]"
                    }`}
                  >
                    {isActive && (
                      <m.span
                        layoutId="wallet-adjust-mode-pill"
                        transition={APP_SPRING}
                        className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(20,25,22,0.06)]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <TabIcon size={15} weight="duotone" />
                      <span>{tab.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Mode Helper Description */}
            <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.07] px-3.5 py-2.5 text-xs text-[#5A655E] leading-relaxed">
              {adjustMode === "initial" ? (
                <span>
                  Tetapkan saldo mula-mula kantong{" "}
                  <strong className="text-[#141916]">
                    {adjustingWallet.name}
                  </strong>{" "}
                  tanpa mencatatnya sebagai pemasukan bulanan. Seluruh transaksi
                  yang sudah tercatat tetap terjaga.
                </span>
              ) : (
                <span>
                  Masukkan saldo nyata di rekening/dompet{" "}
                  <strong className="text-[#141916]">
                    {adjustingWallet.name}
                  </strong>{" "}
                  saat ini. Sistem otomatis menghitung selisih dari saldo
                  tercatat.
                </span>
              )}
            </div>

            {/* Calculator Input */}
            <AmountCalculator
              key={`adjust-wallet-calc-${modalKey}`}
              value={adjustTargetAmount}
              onChange={setAdjustTargetAmount}
              label={
                adjustMode === "initial"
                  ? "Nominal Saldo Awal (Rp)"
                  : "Saldo Aktual Saat Ini (Rp)"
              }
              defaultOpenKeypad={false}
            />

            {/* Live Balance Comparison Preview */}
            <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.07] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5A655E]">Saldo tercatat sekarang</span>
                <span className="font-mono font-medium text-[#141916] tabular-nums">
                  {formatIDR(adjustingWallet.balance)}
                </span>
              </div>

              {adjustMode === "initial" && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5A655E]">Saldo awal sebelumnya</span>
                  <span className="font-mono font-medium text-[#5A655E] tabular-nums">
                    {formatIDR(adjustingWallet.initial_balance)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#141916]/[0.07]">
                <span className="font-medium text-[#141916]">
                  {adjustMode === "initial"
                    ? "Saldo akhir setelah disimpan"
                    : "Selisih penyesuaian"}
                </span>

                {adjustMode === "initial" ? (
                  <span className="font-mono font-semibold text-[#0D6E52] tabular-nums">
                    {formatIDR(projectedBalanceAfterInitial)}
                  </span>
                ) : (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      adjustDelta > 0
                        ? "text-[#0D6E52]"
                        : adjustDelta < 0
                        ? "text-[#C83E37]"
                        : "text-[#5A655E]"
                    }`}
                  >
                    {adjustDelta === 0
                      ? "Tidak berubah (Rp 0)"
                      : `${adjustDelta > 0 ? "+" : "-"}${formatIDR(
                          Math.abs(adjustDelta)
                        )}`}
                  </span>
                )}
              </div>
            </div>

            {/* Recording Mode Options (only when in Adjust mode & delta !== 0) */}
            {adjustMode === "adjust" && adjustDelta !== 0 && (
              <div className="space-y-2.5">
                <span className="text-xs font-medium text-[#141916] block">
                  Cara Pencatatan Selisih
                </span>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setAdjustRecordAsTx(false)}
                    className={`w-full rounded-xl p-3 text-left border transition-colors cursor-pointer ${
                      !adjustRecordAsTx
                        ? "bg-[#E6F4EF]/70 border-[#0D6E52]/35"
                        : "bg-[#F6F7F4] border-[#141916]/[0.07] hover:bg-[#EFEFE9]"
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#141916]">
                      Sesuaikan saldo langsung (tanpa transaksi)
                    </p>
                    <p className="text-[11px] text-[#5A655E] mt-0.5">
                      Saldo kantong langsung diperbarui tanpa mengubah grafik
                      pemasukan/pengeluaran bulanan.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdjustRecordAsTx(true)}
                    className={`w-full rounded-xl p-3 text-left border transition-colors cursor-pointer ${
                      adjustRecordAsTx
                        ? "bg-[#E6F4EF]/70 border-[#0D6E52]/35"
                        : "bg-[#F6F7F4] border-[#141916]/[0.07] hover:bg-[#EFEFE9]"
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#141916]">
                      Catat selisih sebagai{" "}
                      {adjustDelta > 0 ? "pemasukan" : "pengeluaran"} penyesuaian
                    </p>
                    <p className="text-[11px] text-[#5A655E] mt-0.5">
                      Selisih{" "}
                      <span className="font-mono font-medium tabular-nums">
                        {formatIDR(Math.abs(adjustDelta))}
                      </span>{" "}
                      akan muncul di riwayat transaksi dan laporan bulanan.
                    </p>
                  </button>
                </div>

                {adjustRecordAsTx && (
                  <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.08] p-3.5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="adj-date"
                          className="text-xs font-medium text-[#141916]"
                        >
                          Tanggal
                        </label>
                        <input
                          id="adj-date"
                          type="date"
                          value={adjustDate}
                          onChange={(e) => setAdjustDate(e.target.value)}
                          className="min-h-[42px] w-full rounded-lg bg-white px-3 py-1.5 text-xs font-mono text-[#141916] ring-1 ring-[#141916]/12 tabular-nums"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="adj-cat"
                          className="text-xs font-medium text-[#141916]"
                        >
                          Kategori ({adjustDelta > 0 ? "Pemasukan" : "Pengeluaran"})
                        </label>
                        <select
                          id="adj-cat"
                          value={selectedAdjustCategoryId}
                          onChange={(e) => setAdjustCategoryId(e.target.value)}
                          className="min-h-[42px] w-full rounded-lg bg-white px-3 py-1.5 text-xs text-[#141916] ring-1 ring-[#141916]/12"
                        >
                          {adjustCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="adj-note"
                        className="text-xs font-medium text-[#141916]"
                      >
                        Catatan (opsional)
                      </label>
                      <input
                        id="adj-note"
                        type="text"
                        value={adjustNote}
                        onChange={(e) => setAdjustNote(e.target.value)}
                        placeholder={`Penyesuaian saldo · ${adjustingWallet.name}`}
                        className="min-h-[42px] w-full rounded-lg bg-white px-3 py-1.5 text-xs text-[#141916] ring-1 ring-[#141916]/12"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer"
            >
              <Check size={17} weight="bold" />
              <span>
                {isPending
                  ? "Menyimpan..."
                  : adjustMode === "initial"
                  ? `Simpan Saldo Awal ${formatIDR(adjustTargetAmount)}`
                  : `Simpan Saldo ${formatIDR(adjustTargetAmount)}`}
              </span>
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Create New Wallet Modal */}
      <ModalSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Kantong / Dompet Baru"
        subtitle="Bisa ditaruh di Ruang Pribadi atau langsung dibagi ke Ruang Keluarga."
      >
        <form onSubmit={handleCreateWallet} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37] flex items-center gap-2">
              <WarningCircle size={16} weight="fill" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Choose Ownership Space: Personal or Family */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="w-space"
              className="text-xs font-medium text-[#141916]"
            >
              Kepemilikan & Visibilitas Kantong
            </label>
            <select
              id="w-space"
              value={targetSpaceId}
              onChange={(e) => setTargetSpaceId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
            >
              {session.spaces.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} (
                  {sp.type === "family"
                    ? `Dibagikan ke ${sp.member_count} anggota keluarga`
                    : "Hanya Pribadi"}
                  )
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="w-name"
                className="text-xs font-medium text-[#141916]"
              >
                Nama Kantong
              </label>
              <input
                id="w-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Belanja Dapur / BCA"
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="w-type"
                className="text-xs font-medium text-[#141916]"
              >
                Tipe Kantong
              </label>
              <select
                id="w-type"
                value={type}
                onChange={(e) => setType(e.target.value as WalletType)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D6E52]"
              >
                {WALLET_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <AmountCalculator
              key={`create-wallet-calc-${modalKey}`}
              value={initialBalance}
              onChange={setInitialBalance}
              label="Saldo Awal Kantong (Rp)"
              defaultOpenKeypad={false}
            />
            <p className="text-[11px] text-[#768079] px-1">
              Saldo awal tidak dihitung sebagai pemasukan bulanan dan tetap bisa
              disesuaikan kapan saja.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="w-icon"
                className="text-xs font-medium text-[#141916]"
              >
                Ikon Kantong
              </label>
              <select
                id="w-icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141916]">
                Warna Penanda
              </span>
              <div className="min-h-[44px] flex items-center gap-2">
                {WALLET_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setColor(col)}
                    style={{ backgroundColor: col }}
                    aria-label={`Warna ${col}`}
                    className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                      color === col
                        ? "scale-110 ring-2 ring-offset-2 ring-[#141916]"
                        : "opacity-75"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending || !name.trim()}
            className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-[background-color,border-color,color,transform,opacity] duration-150 cursor-pointer"
          >
            <Check size={17} weight="bold" />
            <span>{isPending ? "Menyimpan..." : "Simpan Kantong"}</span>
          </button>
        </form>
      </ModalSheet>

      {/* Edit Wallet Modal */}
      <ModalSheet
        open={Boolean(editingWallet)}
        onClose={() => setEditingWallet(null)}
        title="Ubah Kantong"
      >
        <form onSubmit={handleUpdateWallet} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37] flex items-center gap-2">
              <WarningCircle size={16} weight="fill" />
              <span>{errorMsg}</span>
            </div>
          )}

          {editingWallet && (
            <div className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.07] p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#5A655E]">Saldo Saat Ini</p>
                <p className="font-mono text-base font-semibold text-[#141916] tabular-nums">
                  {formatIDR(editingWallet.balance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = editingWallet;
                  setEditingWallet(null);
                  openAdjustModal(target);
                }}
                className="min-h-[38px] rounded-lg bg-white hover:bg-[#E6F4EF] text-[#0D6E52] border border-[#0D6E52]/25 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <SlidersHorizontal size={14} weight="duotone" />
                <span>Atur / Sesuaikan Saldo</span>
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="edit-w-name"
              className="text-xs font-medium text-[#141916]"
            >
              Nama Kantong
            </label>
            <input
              id="edit-w-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-w-type"
                className="text-xs font-medium text-[#141916]"
              >
                Tipe Kantong
              </label>
              <select
                id="edit-w-type"
                value={type}
                onChange={(e) => setType(e.target.value as WalletType)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12"
              >
                {WALLET_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="edit-w-icon"
                className="text-xs font-medium text-[#141916]"
              >
                Ikon Kantong
              </label>
              <select
                id="edit-w-icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] ring-1 ring-[#141916]/12"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {WALLET_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setColor(col)}
                style={{ backgroundColor: col }}
                aria-label={`Warna ${col}`}
                className={`w-6 h-6 rounded-full cursor-pointer ${
                  color === col
                    ? "scale-110 ring-2 ring-offset-2 ring-[#141916]"
                    : "opacity-75"
                }`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={isPending || !name.trim()}
            className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            {isPending ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </form>
      </ModalSheet>

      {/* Transfer Between Wallets Modal */}
      <ModalSheet
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Antar Kantong"
        subtitle="Memindahkan saldo antar kantong secara atomik tanpa tercatat sebagai pengeluaran."
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="tf-src"
                className="text-xs font-medium text-[#141916]"
              >
                Dari Kantong Asal
              </label>
              <select
                id="tf-src"
                value={sourceWalletId}
                onChange={(e) => setSourceWalletId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/12"
              >
                {session.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatIDR(w.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="tf-dst"
                className="text-xs font-medium text-[#141916]"
              >
                Ke Kantong Tujuan
              </label>
              <select
                id="tf-dst"
                value={destinationWalletId}
                onChange={(e) => setDestinationWalletId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/12"
              >
                {session.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatIDR(w.balance)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <AmountCalculator
            key={`transfer-wallet-calc-${modalKey}`}
            value={transferAmount}
            onChange={setTransferAmount}
            label="Nominal Transfer (Kalkulator Aktif)"
          />

          <div className="rounded-xl bg-[#F6F7F4] p-3.5 border border-[#141916]/[0.08] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tf-admin-fee"
                className="text-xs font-medium text-[#141916]"
              >
                Biaya Admin Transfer (Rp)
              </label>
              <span className="text-[11px] text-[#768079]">
                Default Rp 0 · dipotong dari kantong asal
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[140px]">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#5A655E]">
                  Rp
                </span>
                <input
                  id="tf-admin-fee"
                  type="number"
                  min={0}
                  step={500}
                  value={transferAdminFee}
                  onChange={(e) =>
                    setTransferAdminFee(
                      Math.max(0, Math.trunc(Number(e.target.value) || 0))
                    )
                  }
                  className="min-h-[40px] w-full rounded-lg bg-white pl-9 pr-3 py-1.5 font-mono text-xs font-medium text-[#141916] ring-1 ring-[#141916]/12 focus:outline-none focus:ring-2 focus:ring-[#0D6E52] tabular-nums"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {TRANSFER_FEE_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setTransferAdminFee(preset.value)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-mono font-medium transition-colors cursor-pointer tabular-nums ${
                      transferAdminFee === preset.value
                        ? "bg-[#0D6E52] text-white"
                        : "bg-white hover:bg-[#EFEFE9] text-[#5A655E] ring-1 ring-[#141916]/10"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {transferAmount > 0 && transferAdminFee > 0 && (
              <div className="pt-2 border-t border-[#141916]/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#5A655E]">
                  Total terpotong dari kantong asal
                </span>
                <span className="font-mono font-semibold text-[#141916] tabular-nums">
                  {formatIDR(transferAmount + transferAdminFee)}{" "}
                  <span className="font-normal text-[#768079]">
                    (diterima tujuan {formatIDR(transferAmount)})
                  </span>
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="tf-date"
                className="text-xs font-medium text-[#141916]"
              >
                Tanggal Transfer
              </label>
              <input
                id="tf-date"
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs font-mono text-[#141916] ring-1 ring-[#141916]/12"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="tf-note"
                className="text-xs font-medium text-[#141916]"
              >
                Catatan
              </label>
              <input
                id="tf-note"
                type="text"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Contoh: Alokasi tabungan"
                className="min-h-[44px] w-full rounded-xl bg-[#F6F7F4] px-3.5 py-2 text-xs text-[#141916] ring-1 ring-[#141916]/12"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending || transferAmount <= 0}
            className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            {isPending
              ? "Memproses..."
              : `Transfer ${transferAmount > 0 ? formatIDR(transferAmount) : ""}`}
          </button>
        </form>
      </ModalSheet>

      {/* Confirm Archive Wallet Dialog */}
      <ConfirmDialog
        open={Boolean(archivingWallet)}
        onClose={() => setArchivingWallet(null)}
        onConfirm={handleConfirmArchiveWallet}
        title="Arsipkan Kantong Ini?"
        description="Kantong akan disembunyikan dari daftar kantong aktif dan pilihan transaksi baru."
        variant="warning"
        confirmLabel="Ya, Arsipkan Kantong"
        isPending={isPending}
        detailItems={
          archivingWallet
            ? [
                { label: "Nama kantong", value: archivingWallet.name },
                {
                  label: "Tipe",
                  value:
                    WALLET_TYPES.find((t) => t.value === archivingWallet.type)
                      ?.label ?? archivingWallet.type,
                },
                {
                  label: "Saldo saat ini",
                  value: formatIDR(archivingWallet.balance),
                  mono: true,
                },
              ]
            : undefined
        }
        warningNote="Riwayat transaksi lama tetap aman di laporan, namun saldo kantong ini tidak lagi dihitung pada total saldo aktif."
      />
    </div>
  );
}
