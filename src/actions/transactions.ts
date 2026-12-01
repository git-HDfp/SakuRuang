"use server";

import { revalidatePath } from "next/cache";
import { createTransactionSchema } from "@/lib/validators";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserProfile } from "@/lib/data/repository";
import type { ActionResult, TransactionType } from "@/lib/types/database";

const RECEIPT_BUCKET = "transaction-receipts";

export async function createTransactionAction(input: {
  spaceId: string;
  type: TransactionType;
  walletId: string;
  destinationWalletId?: string | null;
  categoryId?: string | null;
  amount: number;
  occurredAt: string;
  note?: string;
  receiptPath?: string | null;
  receiptNote?: string | null;
}): Promise<ActionResult<{ transactionId: string }>> {
  const parsed = createTransactionSchema.safeParse(input);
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

  const rpcPayload: Record<string, unknown> = {
    p_space_id: parsed.data.spaceId,
    p_wallet_id: parsed.data.walletId,
    p_destination_wallet_id:
      parsed.data.type === "transfer"
        ? parsed.data.destinationWalletId ?? null
        : null,
    p_category_id:
      parsed.data.type === "transfer" ? null : parsed.data.categoryId ?? null,
    p_type: parsed.data.type,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note || null,
    p_occurred_at: parsed.data.occurredAt,
  };

  if (cleanReceiptPath || cleanReceiptNote) {
    rpcPayload.p_receipt_path = cleanReceiptPath;
    rpcPayload.p_receipt_note = cleanReceiptNote;
  }

  const { data, error } = await supabase.rpc(
    "create_transaction_atomic",
    rpcPayload
  );

  if (error || !data) {
    // Jika gagal simpan transaksi, hapus file nota yang telanjur terunggah agar tidak jadi orphan
    if (cleanReceiptPath) {
      await supabase.storage.from(RECEIPT_BUCKET).remove([cleanReceiptPath]);
    }
    return {
      ok: false,
      error: error?.message ?? "Gagal menyimpan transaksi",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { transactionId: String(data) } };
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
