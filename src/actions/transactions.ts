"use server";

import { revalidatePath } from "next/cache";
import {
  createTransactionSchema,
  updateTransactionSchema,
} from "@/lib/validators";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  callCreateTransactionAtomic,
  callUpdateTransactionAtomic,
} from "@/lib/supabase/transactions-rpc";
import { getCurrentUserProfile } from "@/lib/data/repository";
import type {
  ActionResult,
  ExpenseNature,
  TransactionType,
} from "@/lib/types/database";

const RECEIPT_BUCKET = "transaction-receipts";

export async function createTransactionAction(input: {
  spaceId: string;
  type: TransactionType;
  walletId: string;
  destinationWalletId?: string | null;
  categoryId?: string | null;
  amount: number;
  adminFee?: number;
  occurredAt: string;
  note?: string;
  receiptPath?: string | null;
  receiptNote?: string | null;
  expenseNature?: ExpenseNature | null;
}): Promise<ActionResult<{ transactionId: string }>> {
  const parsed = createTransactionSchema.safeParse({
    ...input,
    adminFee: input.type === "transfer" ? input.adminFee ?? 0 : 0,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const cleanReceiptPath = parsed.data.receiptPath?.trim() || null;
  const cleanReceiptNote = parsed.data.receiptNote?.trim() || null;

  if (
    cleanReceiptPath &&
    !cleanReceiptPath.startsWith(`${parsed.data.spaceId}/`)
  ) {
    return { ok: false, error: "Path foto nota tidak sesuai dengan ruang aktif" };
  }

  const supabase = await createSupabaseServerClient();

  const { data, error } = await callCreateTransactionAtomic(supabase, {
    spaceId: parsed.data.spaceId,
    walletId: parsed.data.walletId,
    destinationWalletId:
      parsed.data.type === "transfer"
        ? parsed.data.destinationWalletId ?? null
        : null,
    categoryId:
      parsed.data.type === "transfer" ? null : parsed.data.categoryId ?? null,
    type: parsed.data.type,
    amount: parsed.data.amount,
    adminFee: parsed.data.type === "transfer" ? parsed.data.adminFee : 0,
    note: parsed.data.note || null,
    occurredAt: parsed.data.occurredAt,
    receiptPath: cleanReceiptPath,
    receiptNote: cleanReceiptNote,
    expenseNature:
      parsed.data.type === "expense"
        ? parsed.data.expenseNature ?? null
        : null,
  });

  if (error || !data) {
    // Jika gagal simpan transaksi, hapus file nota yang telanjur terunggah agar tidak jadi orphan
    if (cleanReceiptPath) {
      await supabase.storage.from(RECEIPT_BUCKET).remove([cleanReceiptPath]);
    }
    return {
      ok: false,
      error: error ?? "Gagal menyimpan transaksi",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { transactionId: data } };
}

export async function updateTransactionAction(input: {
  id: string;
  spaceId: string;
  type: TransactionType;
  walletId: string;
  destinationWalletId?: string | null;
  categoryId?: string | null;
  amount: number;
  adminFee?: number;
  occurredAt: string;
  note?: string;
  receiptPath?: string | null;
  receiptNote?: string | null;
  expenseNature?: ExpenseNature | null;
}): Promise<ActionResult> {
  const parsed = updateTransactionSchema.safeParse({
    ...input,
    adminFee: input.type === "transfer" ? input.adminFee ?? 0 : 0,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data edit transaksi tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const cleanReceiptPath = parsed.data.receiptPath?.trim() || null;
  const cleanReceiptNote = parsed.data.receiptNote?.trim() || null;

  if (
    cleanReceiptPath &&
    !cleanReceiptPath.startsWith(`${parsed.data.spaceId}/`)
  ) {
    return { ok: false, error: "Path foto nota tidak sesuai dengan ruang aktif" };
  }

  const supabase = await createSupabaseServerClient();

  // Ambil receipt_path lama agar jika diganti/dihapus bisa dibersihkan dari Storage
  let oldReceiptPath: string | null = null;
  const { data: oldMeta } = await supabase
    .from("transactions")
    .select("receipt_path")
    .eq("id", parsed.data.id)
    .eq("space_id", parsed.data.spaceId)
    .maybeSingle();

  if (oldMeta && typeof oldMeta.receipt_path === "string") {
    oldReceiptPath = oldMeta.receipt_path;
  }

  const { error } = await callUpdateTransactionAtomic(supabase, {
    transactionId: parsed.data.id,
    spaceId: parsed.data.spaceId,
    walletId: parsed.data.walletId,
    destinationWalletId:
      parsed.data.type === "transfer"
        ? parsed.data.destinationWalletId ?? null
        : null,
    categoryId:
      parsed.data.type === "transfer" ? null : parsed.data.categoryId ?? null,
    type: parsed.data.type,
    amount: parsed.data.amount,
    adminFee: parsed.data.type === "transfer" ? parsed.data.adminFee : 0,
    note: parsed.data.note || null,
    occurredAt: parsed.data.occurredAt,
    receiptPath: cleanReceiptPath,
    receiptNote: cleanReceiptNote,
    expenseNature:
      parsed.data.type === "expense"
        ? parsed.data.expenseNature ?? null
        : null,
  });

  if (error) {
    // Jika gagal dan sempat upload foto nota baru yang berbeda dari lama, bersihkan
    if (cleanReceiptPath && cleanReceiptPath !== oldReceiptPath) {
      await supabase.storage.from(RECEIPT_BUCKET).remove([cleanReceiptPath]);
    }
    return { ok: false, error };
  }

  // Hapus file nota lama di Storage jika sudah diganti atau dihapus oleh user
  if (oldReceiptPath && oldReceiptPath !== cleanReceiptPath) {
    await supabase.storage.from(RECEIPT_BUCKET).remove([oldReceiptPath]);
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function deleteTransactionAction(
  transactionId: string
): Promise<ActionResult> {
  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();

  // Ambil receipt_path sebelum dihapus agar file di Storage ikut dibersihkan
  let receiptPathToDelete: string | null = null;
  const { data: txMeta } = await supabase
    .from("transactions")
    .select("receipt_path")
    .eq("id", transactionId)
    .maybeSingle();

  if (txMeta && typeof txMeta.receipt_path === "string") {
    receiptPathToDelete = txMeta.receipt_path;
  }

  const { error } = await supabase.rpc("delete_transaction_atomic", {
    p_transaction_id: transactionId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  if (receiptPathToDelete) {
    await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPathToDelete]);
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
