"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  PencilSimple,
  Plus,
  ShieldCheck,
  Sparkle,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { CategoryIcon, AVAILABLE_ICONS } from "@/components/ui/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalSheet } from "@/components/ui/modal-sheet";
import {
  createCategoryAction,
  deactivateCategoryAction,
  updateCategoryAction,
} from "@/actions/categories";
import type {
  Category,
  CategoryType,
  ExpenseNature,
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

export function CategoryManagerModal({
  open,
  onClose,
  spaceId,
  spaceName,
  categories,
  defaultTab = "expense",
}: {
  open: boolean;
  onClose: () => void;
  spaceId: string;
  spaceName: string;
  categories: Category[];
  defaultTab?: CategoryType;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<CategoryType>(defaultTab);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [deactivatingCat, setDeactivatingCat] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("Tag");
  const [color, setColor] = useState("#0D6E52");
  const [expenseNature, setExpenseNature] = useState<ExpenseNature>("need");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const visibleCategories = categories.filter((c) => c.type === activeTab);

  function resetForm() {
    setEditingCat(null);
    setName("");
    setIcon("Tag");
    setColor("#0D6E52");
    setExpenseNature("need");
    setErrorMsg(null);
  }

  function startEditCategory(cat: Category) {
    setEditingCat(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setExpenseNature(cat.expense_nature);
    setErrorMsg(null);
    setNoticeMsg(null);
  }

  function handleTabSwitch(nextTab: CategoryType) {
    setActiveTab(nextTab);
    resetForm();
    setNoticeMsg(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    setErrorMsg(null);
    setNoticeMsg(null);

    startTransition(async () => {
      if (editingCat) {
        const res = await updateCategoryAction({
          id: editingCat.id,
          spaceId,
          name: name.trim(),
          icon,
          color,
          expenseNature: activeTab === "expense" ? expenseNature : "need",
        });

        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }

        setNoticeMsg(`Kategori "${name.trim()}" berhasil diperbarui.`);
        resetForm();
        router.refresh();
      } else {
        const res = await createCategoryAction({
          spaceId,
          name: name.trim(),
          type: activeTab,
          icon,
          color,
          expenseNature: activeTab === "expense" ? expenseNature : "need",
        });

        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }

        setNoticeMsg(`Kategori "${name.trim()}" berhasil ditambahkan.`);
        resetForm();
        router.refresh();
      }
    });
  }

  function handleConfirmDeactivate() {
    if (!deactivatingCat) return;
    const target = deactivatingCat;
    setErrorMsg(null);
    setNoticeMsg(null);

    startTransition(async () => {
      const res = await deactivateCategoryAction({
        id: target.id,
        spaceId,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        setDeactivatingCat(null);
        return;
      }

      if (editingCat?.id === target.id) {
        resetForm();
      }
      setDeactivatingCat(null);
      setNoticeMsg(`Kategori "${target.name}" berhasil dinonaktifkan.`);
      router.refresh();
    });
  }

  return (
    <>
      <ModalSheet
        open={open}
        onClose={onClose}
        title={`Kelola Kategori · ${spaceName}`}
        subtitle="Tambah, ubah, atau atur bawaan Kebutuhan vs Keinginan agar pencatatan makin fleksibel."
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          {/* Type Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EFEFE9] p-1">
            <button
              type="button"
              onClick={() => handleTabSwitch("expense")}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === "expense"
                  ? "bg-white text-[#141916] shadow-[0_1px_2px_rgba(20,25,22,0.06)]"
                  : "text-[#5A655E] hover:text-[#141916]"
              }`}
            >
              Pengeluaran (
              {categories.filter((c) => c.type === "expense").length})
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch("income")}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === "income"
                  ? "bg-white text-[#141916] shadow-[0_1px_2px_rgba(20,25,22,0.06)]"
                  : "text-[#5A655E] hover:text-[#141916]"
              }`}
            >
              Pemasukan ({categories.filter((c) => c.type === "income").length})
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#C83E37]/10 border border-[#C83E37]/25 px-3.5 py-2.5 text-xs text-[#C83E37] flex items-center gap-2"
            >
              <WarningCircle size={16} weight="fill" className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {noticeMsg && (
            <div
              role="status"
              className="rounded-xl bg-[#E6F4EF] border border-[#0D6E52]/20 px-3.5 py-2.5 text-xs font-medium text-[#0D6E52] flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-1.5">
                <Check size={14} weight="bold" />
                <span>{noticeMsg}</span>
              </span>
              <button
                type="button"
                onClick={() => setNoticeMsg(null)}
                className="text-[11px] font-semibold hover:underline cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Compact Create / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-[#F6F7F4] p-3.5 border border-[#141916]/[0.08] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#141916]">
                {editingCat
                  ? `Ubah Kategori: ${editingCat.name}`
                  : `Tambah Kategori ${
                      activeTab === "expense" ? "Pengeluaran" : "Pemasukan"
                    }`}
              </span>
              {editingCat && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-medium text-[#5A655E] hover:text-[#141916] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X size={12} />
                  <span>Batal ubah</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  activeTab === "expense"
                    ? "Contoh: Ngopi & Jajan / Langganan"
                    : "Contoh: Freelance / Dividen"
                }
                aria-label="Nama kategori"
                className="sm:col-span-7 min-h-[42px] rounded-lg bg-white px-3 py-2 text-xs text-[#141916] border border-[#141916]/[0.1] focus:outline-none focus:border-[#0D6E52]"
              />
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                aria-label="Ikon kategori"
                className="sm:col-span-5 min-h-[42px] rounded-lg bg-white px-2.5 py-2 text-xs text-[#141916] border border-[#141916]/[0.1]"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    Ikon: {ic}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === "expense" && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExpenseNature("need")}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                    expenseNature === "need"
                      ? "bg-[#E6F4EF] text-[#0D6E52] border-[#0D6E52]/35"
                      : "bg-white text-[#5A655E] border-[#141916]/[0.08]"
                  }`}
                >
                  <ShieldCheck size={14} weight="duotone" />
                  <span>Default: Kebutuhan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpenseNature("want")}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                    expenseNature === "want"
                      ? "bg-[#C4781A]/15 text-[#9C5C0E] border-[#C4781A]/35"
                      : "bg-white text-[#5A655E] border-[#141916]/[0.08]"
                  }`}
                >
                  <Sparkle size={14} weight="duotone" />
                  <span>Default: Keinginan</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
              <div className="flex items-center gap-1.5">
                {CATEGORY_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setColor(col)}
                    style={{ backgroundColor: col }}
                    aria-label={`Warna ${col}`}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                      color === col
                        ? "scale-110 ring-2 ring-offset-1 ring-[#141916]"
                        : "opacity-75"
                    }`}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={isPending || !name.trim()}
                className="min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] disabled:opacity-50 text-white px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {editingCat ? (
                  <>
                    <Check size={14} weight="bold" />
                    <span>{isPending ? "Menyimpan..." : "Simpan Ubah"}</span>
                  </>
                ) : (
                  <>
                    <Plus size={14} weight="bold" />
                    <span>{isPending ? "Menambah..." : "Tambah Kategori"}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Active Categories List */}
          <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
            {visibleCategories.map((cat) => (
              <div
                key={cat.id}
                className={`rounded-xl px-3 py-2.5 border flex items-center justify-between gap-3 transition-colors ${
                  editingCat?.id === cat.id
                    ? "bg-[#E6F4EF]/60 border-[#0D6E52]/30"
                    : "bg-white border-[#141916]/[0.07]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    style={{
                      backgroundColor: `${cat.color}18`,
                      color: cat.color,
                    }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  >
                    <CategoryIcon name={cat.icon} size={16} weight="duotone" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#141916] truncate">
                      {cat.name}
                    </p>
                    {cat.type === "expense" && (
                      <span
                        className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          cat.expense_nature === "want"
                            ? "bg-[#C4781A]/15 text-[#9C5C0E]"
                            : "bg-[#E6F4EF] text-[#0D6E52]"
                        }`}
                      >
                        {cat.expense_nature === "want"
                          ? "Keinginan"
                          : "Kebutuhan"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditCategory(cat)}
                    title={`Ubah kategori ${cat.name}`}
                    aria-label={`Ubah kategori ${cat.name}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <PencilSimple size={14} />
                  </button>
                  {visibleCategories.length > 1 && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setDeactivatingCat(cat)}
                      title={`Nonaktifkan kategori ${cat.name}`}
                      aria-label={`Nonaktifkan kategori ${cat.name}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg bg-[#F6F7F4] hover:bg-[#C83E37]/10 text-[#5A655E] hover:text-[#C83E37] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deactivatingCat)}
        onClose={() => setDeactivatingCat(null)}
        onConfirm={handleConfirmDeactivate}
        title="Nonaktifkan Kategori Ini?"
        description="Kategori tidak lagi muncul pada pilihan transaksi baru, namun transaksi lama yang memakainya tetap aman."
        variant="warning"
        confirmLabel="Ya, Nonaktifkan"
        isPending={isPending}
        detailItems={
          deactivatingCat
            ? [
                { label: "Nama kategori", value: deactivatingCat.name },
                {
                  label: "Jenis",
                  value:
                    deactivatingCat.type === "expense"
                      ? `Pengeluaran (${
                          deactivatingCat.expense_nature === "want"
                            ? "Keinginan"
                            : "Kebutuhan"
                        })`
                      : "Pemasukan",
                },
              ]
            : undefined
        }
        warningNote="Riwayat transaksi dan laporan sebelumnya yang memakai kategori ini tidak akan dihapus."
      />
    </>
  );
}
