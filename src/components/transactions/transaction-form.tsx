"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowsLeftRight,
  Camera,
  Check,
  Plus,
  ShieldCheck,
  Sparkle,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { AmountCalculator } from "@/components/calculator/amount-calculator";
import { CategoryIcon, AVAILABLE_ICONS } from "@/components/ui/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/actions/transactions";
import { createCategoryAction } from "@/actions/categories";
import {
  createReceiptSignedUrl,
  uploadReceiptToSupabase,
} from "@/lib/supabase/receipts";
import { formatIDR, getTodayISO } from "@/lib/format";
import type {
  Category,
  ExpenseNature,
  TransactionType,
  TransactionWithRelations,
  Wallet,
} from "@/lib/types/database";

const CATEGORY_COLORS = [
  "#0D6E52",
  "#2B5B84",
  "#C4781A",
  "#B84A39",
  "#4F6D5A",
  "#2A7B76",
  "#6D5D7A",
  "#8C6D46",
];

const ADMIN_FEE_PRESETS = [
  { label: "Gratis", value: 0 },
  { label: "Rp 1.000", value: 1000 },
  { label: "Rp 2.500", value: 2500 },
  { label: "Rp 6.500", value: 6500 },
];

export function TransactionForm({
  spaceId,
  wallets,
  categories,
  defaultType = "expense",
  initialTransaction = null,
  onSuccess,
}: {
  spaceId: string;
  wallets: Wallet[];
  categories: Category[];
  defaultType?: TransactionType;
  initialTransaction?: TransactionWithRelations | null;
  onSuccess?: () => void;
}) {
  const isEditMode = Boolean(initialTransaction);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialType: TransactionType = initialTransaction?.type ?? defaultType;
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<number>(initialTransaction?.amount ?? 0);
  const [adminFee, setAdminFee] = useState<number>(
    initialTransaction?.admin_fee ?? 0
  );
  const [walletId, setWalletId] = useState<string>(
    initialTransaction?.wallet_id ?? wallets[0]?.id ?? ""
  );
  const [destinationWalletId, setDestinationWalletId] = useState<string>(
    initialTransaction?.destination_wallet_id ??
      wallets[1]?.id ??
      wallets[0]?.id ??
      ""
  );

  const filteredCategories = categories.filter((c) =>
    type === "income" ? c.type === "income" : c.type === "expense"
  );

  const initialCatId =
    initialTransaction?.category_id ?? filteredCategories[0]?.id ?? "";
  const [categoryId, setCategoryId] = useState<string>(initialCatId);

  const initialCategoryObj = categories.find((c) => c.id === initialCatId);
  const [expenseNature, setExpenseNature] = useState<ExpenseNature>(
    initialTransaction?.expense_nature ??
      initialCategoryObj?.expense_nature ??
      "need"
  );

  const [occurredAt, setOccurredAt] = useState<string>(
    initialTransaction?.occurred_at.slice(0, 10) ?? getTodayISO()
  );
  const [note, setNote] = useState<string>(initialTransaction?.note ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Existing receipt state (for edit mode) + newly picked file
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(
    initialTransaction?.receipt_path ?? null
  );
  const [existingReceiptSignedUrl, setExistingReceiptSignedUrl] = useState<
    string | null
  >(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(
    null
  );
  const [receiptNote, setReceiptNote] = useState<string>(
    initialTransaction?.receipt_note ?? ""
  );
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [confirmRemoveReceiptOpen, setConfirmRemoveReceiptOpen] =
    useState(false);

  // Inline custom category creator
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("Tag");
  const [newCatColor, setNewCatColor] = useState("#0D6E52");
  const [newCatNature, setNewCatNature] = useState<ExpenseNature>("need");

  useEffect(() => {
    let active = true;
    if (!existingReceiptPath) {
      setExistingReceiptSignedUrl(null);
      return;
    }
    createReceiptSignedUrl(existingReceiptPath, 1800)
      .then((url) => {
        if (active) setExistingReceiptSignedUrl(url);
      })
      .catch(() => {
        if (active) setExistingReceiptSignedUrl(null);
      });
    return () => {
      active = false;
    };
  }, [existingReceiptPath]);

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
    };
  }, [receiptPreviewUrl]);

  const activeCategoryObj = categories.find(
    (c) => c.id === (categoryId || filteredCategories[0]?.id)
  );
  const isOverridingCategoryNature =
    type === "expense" &&
    activeCategoryObj !== undefined &&
    activeCategoryObj.expense_nature !== expenseNature;

  function handleSelectReceiptFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Pilih file gambar (JPG, PNG, atau WebP) untuk bukti nota.");
      return;
    }

    if (receiptPreviewUrl) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }

    setReceiptFile(file);
    setReceiptPreviewUrl(URL.createObjectURL(file));
  }

  function handleRemoveReceipt() {
    if (receiptPreviewUrl) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }
    setReceiptFile(null);
    setReceiptPreviewUrl(null);
    setExistingReceiptPath(null);
    setExistingReceiptSignedUrl(null);
    setReceiptNote("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    setErrorMsg(null);
    if (nextType !== "transfer") {
      const firstCat = categories.find((c) => c.type === nextType);
      setCategoryId(firstCat?.id ?? "");
      if (nextType === "expense") {
        setExpenseNature(firstCat?.expense_nature ?? "need");
      }
    }
  }

  function handleSelectCategory(cat: Category) {
    setCategoryId(cat.id);
    if (type === "expense") {
      setExpenseNature(cat.expense_nature);
    }
  }

  function handleCreateCustomCategory() {
    if (!newCatName.trim()) return;
    setErrorMsg(null);

    startTransition(async () => {
      const res = await createCategoryAction({
        spaceId,
        name: newCatName.trim(),
        type: type === "income" ? "income" : "expense",
        icon: newCatIcon,
        color: newCatColor,
        expenseNature: type === "expense" ? newCatNature : "need",
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setCategoryId(res.data.categoryId);
      if (type === "expense") {
        setExpenseNature(newCatNature);
      }
      setNewCatName("");
      setNewCatNature("need");
      setShowNewCat(false);
      router.refresh();
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    const activeCatId =
      type === "transfer"
        ? null
        : categoryId || filteredCategories[0]?.id || null;

    startTransition(async () => {
      let finalReceiptPath: string | null = existingReceiptPath;

      if (receiptFile) {
        setUploadingReceipt(true);
        const uploadRes = await uploadReceiptToSupabase({
          spaceId,
          occurredAt,
          file: receiptFile,
        });
        setUploadingReceipt(false);

        if (!uploadRes.ok) {
          setErrorMsg(uploadRes.error);
          return;
        }
        finalReceiptPath = uploadRes.path;
      }

      const finalReceiptNote = finalReceiptPath
        ? receiptNote.trim() || null
        : null;

      if (initialTransaction) {
        const res = await updateTransactionAction({
          id: initialTransaction.id,
          spaceId,
          type,
          walletId,
          destinationWalletId:
            type === "transfer" ? destinationWalletId : null,
          categoryId: activeCatId,
          amount,
          adminFee: type === "transfer" ? adminFee : 0,
          occurredAt,
          note,
          receiptPath: finalReceiptPath,
          receiptNote: finalReceiptNote,
          expenseNature: type === "expense" ? expenseNature : null,
        });

        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }
      } else {
        const res = await createTransactionAction({
          spaceId,
          type,
          walletId,
          destinationWalletId:
            type === "transfer" ? destinationWalletId : null,
          categoryId: activeCatId,
          amount,
          adminFee: type === "transfer" ? adminFee : 0,
          occurredAt,
          note,
          receiptPath: finalReceiptPath,
          receiptNote: finalReceiptNote,
          expenseNature: type === "expense" ? expenseNature : null,
        });

        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }
      }

      router.refresh();
      if (onSuccess) onSuccess();
    });
  }

  const isBusy = isPending || uploadingReceipt;
  const hasAnyReceipt = Boolean(receiptFile || existingReceiptPath);
  const activePreviewImageUrl = receiptPreviewUrl ?? existingReceiptSignedUrl;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Type Selector Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#EFEFE9] p-1">
        <button
          type="button"
          onClick={() => handleTypeSwitch("expense")}
          className={`min-h-[40px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-[background-color,color] duration-150 cursor-pointer ${
            type === "expense"
              ? "bg-white text-[#141916] shadow-[0_1px_2px_rgba(20,25,22,0.05)]"
              : "text-[#5A655E] hover:text-[#141916]"
          }`}
        >
          <ArrowUpRight
            size={15}
            weight="regular"
            className={type === "expense" ? "text-[#C83E37]" : ""}
          />
          <span>Pengeluaran</span>
        </button>

        <button
          type="button"
          onClick={() => handleTypeSwitch("income")}
          className={`min-h-[40px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-[background-color,color] duration-150 cursor-pointer ${
            type === "income"
              ? "bg-white text-[#141916] shadow-[0_1px_2px_rgba(20,25,22,0.05)]"
              : "text-[#5A655E] hover:text-[#141916]"
          }`}
        >
          <ArrowDownLeft
            size={15}
            weight="regular"
            className={type === "income" ? "text-[#0D6E52]" : ""}
          />
          <span>Pemasukan</span>
        </button>

        <button
          type="button"
          onClick={() => handleTypeSwitch("transfer")}
          className={`min-h-[40px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-[background-color,color] duration-150 cursor-pointer ${
            type === "transfer"
              ? "bg-white text-[#141916] shadow-[0_1px_2px_rgba(20,25,22,0.05)]"
              : "text-[#5A655E] hover:text-[#141916]"
          }`}
        >
          <ArrowsLeftRight
            size={15}
            weight="regular"
            className={type === "transfer" ? "text-[#2B5B84]" : ""}
          />
          <span>Transfer</span>
        </button>
      </div>

      {isEditMode && (
        <div className="rounded-xl bg-[#E6F4EF]/70 border border-[#0D6E52]/20 px-3.5 py-2 text-[11px] text-[#0D6E52] leading-relaxed">
          Perubahan nominal, kantong, atau tipe transaksi akan otomatis
          menghitung ulang saldo kantong secara atomik.
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-[#C83E37]/[0.08] border border-[#C83E37]/20 px-3.5 py-2.5 text-xs text-[#B3322B] flex items-center gap-2"
        >
          <WarningCircle size={16} weight="regular" className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Built-in Calculator Amount Input */}
      <AmountCalculator
        key={initialTransaction ? `edit-tx-${initialTransaction.id}` : "new-tx"}
        value={amount}
        onChange={setAmount}
        defaultOpenKeypad={!isEditMode}
        label={
          type === "expense"
            ? "Nominal pengeluaran"
            : type === "income"
            ? "Nominal pemasukan"
            : "Nominal transfer antar kantong"
        }
      />

      {/* Wallet Selector(s) */}
      <div
        className={`grid gap-3 ${
          type === "transfer" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
        }`}
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="tx-wallet"
            className="text-xs font-medium text-[#141916]"
          >
            {type === "transfer" ? "Dari kantong asal" : "Pilih kantong / dompet"}
          </label>
          <select
            id="tx-wallet"
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52] focus:ring-2 focus:ring-[#0D6E52]/20"
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({formatIDR(w.balance)})
              </option>
            ))}
          </select>
        </div>

        {type === "transfer" && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="tx-dest-wallet"
              className="text-xs font-medium text-[#141916]"
            >
              Ke kantong tujuan
            </label>
            <select
              id="tx-dest-wallet"
              value={destinationWalletId}
              onChange={(e) => setDestinationWalletId(e.target.value)}
              className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52] focus:ring-2 focus:ring-[#0D6E52]/20"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatIDR(w.balance)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Transfer Admin Fee (Default Rp 0, editable) */}
      {type === "transfer" && (
        <div className="rounded-xl bg-[#F6F7F4] p-3.5 border border-[#141916]/[0.08] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="tx-admin-fee"
              className="text-xs font-medium text-[#141916]"
            >
              Biaya admin transfer (opsional)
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
                id="tx-admin-fee"
                type="number"
                min={0}
                step={500}
                value={adminFee}
                onChange={(e) => {
                  const parsed = Math.max(
                    0,
                    Math.trunc(Number(e.target.value) || 0)
                  );
                  setAdminFee(parsed);
                }}
                className="min-h-[40px] w-full rounded-lg bg-white pl-9 pr-3 py-1.5 font-mono text-xs font-medium text-[#141916] border border-[#141916]/[0.1] focus:outline-none focus:border-[#0D6E52] tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {ADMIN_FEE_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setAdminFee(preset.value)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-mono font-medium transition-colors cursor-pointer tabular-nums ${
                    adminFee === preset.value
                      ? "bg-[#0D6E52] text-white"
                      : "bg-white hover:bg-[#EFEFE9] text-[#5A655E] border border-[#141916]/[0.09]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {amount > 0 && adminFee > 0 && (
            <div className="pt-2 border-t border-[#141916]/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#5A655E]">
                Total terpotong dari kantong asal
              </span>
              <span className="font-mono font-semibold text-[#141916] tabular-nums">
                {formatIDR(amount + adminFee)}{" "}
                <span className="font-normal text-[#768079]">
                  (masuk tujuan {formatIDR(amount)})
                </span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Category Selector (for Expense / Income) */}
      {type !== "transfer" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#141916]">
              Pilih kategori
            </span>
            <button
              type="button"
              onClick={() => setShowNewCat((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E52] hover:text-[#095740] cursor-pointer"
            >
              <Plus size={13} weight="regular" />
              <span>{showNewCat ? "Batal" : "Kategori baru"}</span>
            </button>
          </div>

          {showNewCat && (
            <div className="rounded-xl bg-[#F6F7F4] p-3 border border-[#141916]/[0.08] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Nama kategori baru"
                  className="min-h-[40px] rounded-lg bg-white px-3 py-1.5 text-xs text-[#141916] border border-[#141916]/[0.1] focus:outline-none focus:border-[#0D6E52]"
                />
                <select
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  className="min-h-[40px] rounded-lg bg-white px-2.5 py-1.5 text-xs text-[#141916] border border-[#141916]/[0.1]"
                >
                  {AVAILABLE_ICONS.map((ic) => (
                    <option key={ic} value={ic}>
                      Ikon: {ic}
                    </option>
                  ))}
                </select>
              </div>

              {type === "expense" && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#5A655E]">
                    Bawaan sifat kategori:
                  </span>
                  <div className="inline-flex rounded-lg bg-[#EFEFE9] p-0.5">
                    <button
                      type="button"
                      onClick={() => setNewCatNature("need")}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        newCatNature === "need"
                          ? "bg-white text-[#0D6E52]"
                          : "text-[#5A655E]"
                      }`}
                    >
                      Kebutuhan
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewCatNature("want")}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        newCatNature === "want"
                          ? "bg-white text-[#C4781A]"
                          : "text-[#5A655E]"
                      }`}
                    >
                      Keinginan
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {CATEGORY_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewCatColor(col)}
                      style={{ backgroundColor: col }}
                      aria-label={`Pilih warna ${col}`}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                        newCatColor === col
                          ? "scale-110 ring-2 ring-offset-1 ring-[#141916]"
                          : "opacity-75"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  disabled={isBusy || !newCatName.trim()}
                  onClick={handleCreateCustomCategory}
                  className="rounded-lg bg-[#0D6E52] text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  Tambah
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
            {filteredCategories.map((cat) => {
              const selected =
                (categoryId || filteredCategories[0]?.id) === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`min-h-[40px] rounded-lg px-2.5 py-2 text-left flex items-center gap-2 transition-colors duration-150 cursor-pointer ${
                    selected
                      ? "bg-[#E6F4EF] text-[#0D6E52] border border-[#0D6E52]/30"
                      : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-transparent"
                  }`}
                >
                  <span
                    style={{
                      backgroundColor: `${cat.color}18`,
                      color: cat.color,
                    }}
                    className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                  >
                    <CategoryIcon name={cat.icon} size={14} weight="regular" />
                  </span>
                  <span className="text-xs font-medium truncate">
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Needs vs Wants Toggle (Hybrid: follows category default, 1-click override) */}
      {type === "expense" && (
        <div className="rounded-xl bg-[#F6F7F4] p-3 border border-[#141916]/[0.08] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#141916]">
              Pemetaan pengeluaran
            </span>
            <span className="text-[11px] text-[#768079]">
              {isOverridingCategoryNature
                ? "Diubah khusus transaksi ini"
                : "Mengikuti bawaan kategori"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setExpenseNature("need")}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                expenseNature === "need"
                  ? "bg-[#E6F4EF] text-[#0D6E52] border-[#0D6E52]/35"
                  : "bg-white text-[#5A655E] border-[#141916]/[0.08] hover:text-[#141916]"
              }`}
            >
              <ShieldCheck size={15} weight="duotone" />
              <span>Kebutuhan</span>
            </button>

            <button
              type="button"
              onClick={() => setExpenseNature("want")}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                expenseNature === "want"
                  ? "bg-[#C4781A]/15 text-[#9C5C0E] border-[#C4781A]/35"
                  : "bg-white text-[#5A655E] border-[#141916]/[0.08] hover:text-[#141916]"
              }`}
            >
              <Sparkle size={15} weight="duotone" />
              <span>Keinginan</span>
            </button>
          </div>
        </div>
      )}

      {/* Date & Note */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 flex flex-col gap-1.5">
          <label
            htmlFor="tx-date"
            className="text-xs font-medium text-[#141916]"
          >
            Tanggal
          </label>
          <input
            id="tx-date"
            type="date"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3 py-2 text-xs font-mono text-[#141916] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52] tabular-nums"
          />
        </div>

        <div className="sm:col-span-7 flex flex-col gap-1.5">
          <label
            htmlFor="tx-note"
            className="text-xs font-medium text-[#141916]"
          >
            Catatan (opsional)
          </label>
          <input
            id="tx-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Belanja sayur mingguan"
            className="min-h-[44px] w-full rounded-lg bg-[#F6F7F4] px-3.5 py-2 text-sm text-[#141916] placeholder:text-[#768079] border border-[#141916]/[0.1] focus:bg-white focus:outline-none focus:border-[#0D6E52]"
          />
        </div>
      </div>

      {/* Optional Receipt Photo & Proof Note */}
      <div className="rounded-xl bg-[#F6F7F4] p-3.5 border border-[#141916]/[0.08] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-medium text-[#141916] block">
              Bukti / foto nota (opsional)
            </span>
            <span className="text-[11px] text-[#768079]">
              Tersimpan aman di ruang ini dan ikut tercetak pada rekap bulanan
            </span>
          </div>

          <input
            ref={fileInputRef}
            id="tx-receipt-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleSelectReceiptFile}
            className="sr-only"
          />

          {!hasAnyReceipt && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[36px] shrink-0 rounded-lg bg-white hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.1] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Camera size={15} weight="regular" className="text-[#0D6E52]" />
              <span>Pilih foto</span>
            </button>
          )}
        </div>

        {hasAnyReceipt && (
          <div className="space-y-2.5">
            <div className="rounded-lg bg-white p-2.5 border border-[#141916]/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {activePreviewImageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={activePreviewImageUrl}
                    alt="Pratinjau foto nota"
                    className="w-12 h-12 rounded-md object-cover border border-[#141916]/[0.08] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-md bg-[#E6F4EF] text-[#0D6E52] flex items-center justify-center shrink-0">
                    <Camera size={18} weight="duotone" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#141916] truncate">
                    {receiptFile
                      ? receiptFile.name
                      : "Foto nota tersimpan"}
                  </p>
                  <p className="text-[11px] font-mono text-[#768079] tabular-nums">
                    {receiptFile
                      ? `${(receiptFile.size / 1024).toFixed(0)} KB · Siap diunggah`
                      : "Terlampir di transaksi ini"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[32px] rounded-md bg-[#F6F7F4] hover:bg-[#EFEFE9] px-2.5 py-1 text-[11px] font-medium text-[#5A655E] hover:text-[#141916] transition-colors cursor-pointer"
                >
                  Ganti
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemoveReceiptOpen(true)}
                  aria-label="Hapus foto nota"
                  className="min-w-[32px] min-h-[32px] rounded-md bg-[#F6F7F4] hover:bg-[#C83E37]/[0.1] text-[#5A655E] hover:text-[#C83E37] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash size={14} weight="regular" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="tx-receipt-note"
                className="text-xs font-medium text-[#141916]"
              >
                Keterangan bukti / nota (opsional)
              </label>
              <input
                id="tx-receipt-note"
                type="text"
                value={receiptNote}
                onChange={(e) => setReceiptNote(e.target.value)}
                placeholder="Contoh: Struk Indomaret kasir 2, garansi 1 tahun"
                className="min-h-[40px] w-full rounded-lg bg-white px-3 py-2 text-xs text-[#141916] placeholder:text-[#768079] border border-[#141916]/[0.1] focus:outline-none focus:border-[#0D6E52]"
              />
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isBusy || amount <= 0 || wallets.length === 0}
        className="min-h-[44px] w-full rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] disabled:opacity-50 text-white px-5 py-2.5 text-sm font-medium flex items-center justify-center gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer"
      >
        <Check size={16} weight="regular" />
        <span>
          {uploadingReceipt
            ? "Mengunggah foto nota..."
            : isPending
            ? "Menyimpan..."
            : isEditMode
            ? `Simpan perubahan ${amount > 0 ? formatIDR(amount) : ""}`
            : `Simpan ${
                type === "expense"
                  ? "pengeluaran"
                  : type === "income"
                  ? "pemasukan"
                  : "transfer"
              } ${amount > 0 ? formatIDR(amount) : ""}`}
        </span>
      </button>

      <ConfirmDialog
        open={confirmRemoveReceiptOpen}
        onClose={() => setConfirmRemoveReceiptOpen(false)}
        onConfirm={() => {
          handleRemoveReceipt();
          setConfirmRemoveReceiptOpen(false);
        }}
        title="Hapus Lampiran Foto Nota?"
        description="Foto nota dan keterangan bukti akan dilepas dari transaksi ini."
        confirmLabel="Ya, Hapus Foto"
        detailItems={
          receiptFile
            ? [
                { label: "Nama file", value: receiptFile.name },
                {
                  label: "Ukuran",
                  value: `${(receiptFile.size / 1024).toFixed(0)} KB`,
                  mono: true,
                },
              ]
            : existingReceiptPath
            ? [{ label: "Status", value: "Foto nota tersimpan di server" }]
            : undefined
        }
        warningNote={
          isEditMode && existingReceiptPath && !receiptFile
            ? "File foto nota akan dihapus permanen setelah Anda menekan tombol Simpan perubahan."
            : undefined
        }
      />
    </form>
  );
}
