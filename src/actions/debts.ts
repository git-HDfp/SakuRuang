"use server";

import { revalidatePath } from "next/cache";
import {
  createDebtSchema,
  recordDebtPaymentSchema,
  updateDebtSchema,
} from "@/lib/validators";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { callCreateTransactionAtomic } from "@/lib/supabase/transactions-rpc";
import { getCurrentUserProfile } from "@/lib/data/repository";
import type { ActionResult, DebtStatus, DebtType } from "@/lib/types/database";

function resolveDebtStatus(totalAmount: number, paidAmount: number): DebtStatus {
  if (paidAmount >= totalAmount) return "settled";
  if (paidAmount > 0) return "partial";
  return "open";
}

function mapDebtTableMissingError(
  error: { code?: string; message?: string } | null
): string | null {
  if (!error) return null;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  if (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("public.debts") ||
    msg.includes("relation \"debts\" does not exist") ||
    msg.includes("could not find the table")
  ) {
    return "Tabel utang & piutang belum aktif di database. Jalankan SQL migrasi 0006_debts_receivables.sql di Supabase SQL Editor terlebih dahulu.";
  }
  return error.message || "Terjadi kesalahan saat memproses catatan utang/piutang";
}

export async function createDebtAction(input: {
  spaceId: string;
  type: DebtType;
  personName: string;
  title: string;
  totalAmount: number;
  paidAmount?: number;
  dueDate?: string | null;
  note?: string;
}): Promise<ActionResult<{ debtId: string }>> {
  const parsed = createDebtSchema.safeParse({
    ...input,
    paidAmount: input.paidAmount ?? 0,
    dueDate: input.dueDate || null,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Data utang/piutang tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const clampedPaid = Math.min(parsed.data.paidAmount, parsed.data.totalAmount);
  const status = resolveDebtStatus(parsed.data.totalAmount, clampedPaid);
  const nowIso = new Date().toISOString();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("debts")
    .insert({
      space_id: parsed.data.spaceId,
      type: parsed.data.type,
      person_name: parsed.data.personName,
      title: parsed.data.title,
      total_amount: parsed.data.totalAmount,
      paid_amount: clampedPaid,
      due_date: parsed.data.dueDate ?? null,
      note: parsed.data.note || null,
      status,
      settled_at: status === "settled" ? nowIso : null,
      created_by: profile.id,
      updated_at: nowIso,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error:
        mapDebtTableMissingError(error) ?? "Gagal menyimpan catatan utang/piutang",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { debtId: data.id } };
}

export async function updateDebtAction(input: {
  id: string;
  spaceId: string;
  type: DebtType;
  personName: string;
  title: string;
  totalAmount: number;
  paidAmount?: number;
  dueDate?: string | null;
  note?: string;
}): Promise<ActionResult> {
  const parsed = updateDebtSchema.safeParse({
    ...input,
    paidAmount: input.paidAmount ?? 0,
    dueDate: input.dueDate || null,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Data perubahan utang/piutang tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const clampedPaid = Math.min(parsed.data.paidAmount, parsed.data.totalAmount);
  const status = resolveDebtStatus(parsed.data.totalAmount, clampedPaid);
  const nowIso = new Date().toISOString();

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("debts")
    .update({
      type: parsed.data.type,
      person_name: parsed.data.personName,
      title: parsed.data.title,
      total_amount: parsed.data.totalAmount,
      paid_amount: clampedPaid,
      due_date: parsed.data.dueDate ?? null,
      note: parsed.data.note || null,
      status,
      settled_at: status === "settled" ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", parsed.data.id)
    .eq("space_id", parsed.data.spaceId);

  if (error) {
    return {
      ok: false,
      error: mapDebtTableMissingError(error) ?? "Gagal memperbarui catatan",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function recordDebtPaymentAction(input: {
  debtId: string;
  spaceId: string;
  amount: number;
  recordToWallet: boolean;
  walletId?: string | null;
  occurredAt: string;
  note?: string;
}): Promise<
  ActionResult<{
    newPaidAmount: number;
    remainingAmount: number;
    status: DebtStatus;
    transactionId: string | null;
  }>
> {
  const parsed = recordDebtPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Input pembayaran tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const { data: debt, error: fetchErr } = await supabase
    .from("debts")
    .select("id, space_id, type, person_name, title, total_amount, paid_amount")
    .eq("id", parsed.data.debtId)
    .eq("space_id", parsed.data.spaceId)
    .single();

  if (fetchErr || !debt) {
    return {
      ok: false,
      error:
        mapDebtTableMissingError(fetchErr) ?? "Catatan utang/piutang tidak ditemukan",
    };
  }

  const totalAmount = Number(debt.total_amount);
  const currentPaid = Number(debt.paid_amount);
  const remainingBefore = Math.max(0, totalAmount - currentPaid);

  if (remainingBefore <= 0) {
    return { ok: false, error: "Catatan ini sudah lunas seluruhnya" };
  }

  const payAmount = Math.min(parsed.data.amount, remainingBefore);
  const newPaidAmount = currentPaid + payAmount;
  const remainingAmount = Math.max(0, totalAmount - newPaidAmount);
  const status = resolveDebtStatus(totalAmount, newPaidAmount);
  const nowIso = new Date().toISOString();

  let transactionId: string | null = null;

  if (parsed.data.recordToWallet && parsed.data.walletId) {
    const txType = debt.type === "payable" ? "expense" : "income";

    // Cari kategori default yang cocok di ruang ini
    const { data: cats } = await supabase
      .from("categories")
      .select("id, name")
      .eq("space_id", parsed.data.spaceId)
      .eq("type", txType)
      .eq("is_active", true);

    const matchedCat =
      (cats ?? []).find((c) => {
        const lower = c.name.toLowerCase();
        return txType === "expense"
          ? lower.includes("tagihan") || lower.includes("utang")
          : lower.includes("bonus") || lower.includes("lain");
      }) ?? cats?.[0];

    const defaultNote =
      debt.type === "payable"
        ? `${status === "settled" ? "Pelunasan" : "Cicilan"} utang ke ${debt.person_name} · ${debt.title}`
        : `${status === "settled" ? "Pelunasan" : "Cicilan"} piutang dari ${debt.person_name} · ${debt.title}`;

    const txRes = await callCreateTransactionAtomic(supabase, {
      spaceId: parsed.data.spaceId,
      walletId: parsed.data.walletId,
      destinationWalletId: null,
      categoryId: matchedCat?.id ?? null,
      type: txType,
      amount: payAmount,
      note: parsed.data.note || defaultNote,
      occurredAt: parsed.data.occurredAt,
      expenseNature: txType === "expense" ? "need" : null,
    });

    if (txRes.error || !txRes.data) {
      return {
        ok: false,
        error:
          txRes.error ?? "Gagal mencatat pembayaran ke transaksi kantong",
      };
    }

    transactionId = txRes.data;
  }

  const { error: updErr } = await supabase
    .from("debts")
    .update({
      paid_amount: newPaidAmount,
      status,
      settled_at: status === "settled" ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", debt.id)
    .eq("space_id", debt.space_id);

  if (updErr) {
    return {
      ok: false,
      error: updErr.message || "Gagal memperbarui status pembayaran",
    };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      newPaidAmount,
      remainingAmount,
      status,
      transactionId,
    },
  };
}

export async function deleteDebtAction(
  debtId: string,
  spaceId: string
): Promise<ActionResult> {
  if (!debtId || !spaceId) {
    return { ok: false, error: "ID catatan tidak valid" };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("debts")
    .delete()
    .eq("id", debtId)
    .eq("space_id", spaceId);

  if (error) {
    return {
      ok: false,
      error: mapDebtTableMissingError(error) ?? "Gagal menghapus catatan",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
