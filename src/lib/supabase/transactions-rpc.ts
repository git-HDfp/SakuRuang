import type { SupabaseClient } from "@supabase/supabase-js";
import type { TransactionType } from "@/lib/types/database";

export interface AtomicTransactionRpcInput {
  spaceId: string;
  walletId: string;
  destinationWalletId: string | null;
  categoryId: string | null;
  type: TransactionType;
  amount: number;
  note: string | null;
  occurredAt: string;
  receiptPath?: string | null;
  receiptNote?: string | null;
}

/**
 * Memanggil RPC `create_transaction_atomic` secara aman baik ketika
 * migrasi 0002 (10 argumen dengan foto nota) sudah maupun belum dijalankan,
 * sekaligus menghindari konflik overload PostgreSQL (8 argumen vs 10 argumen).
 */
export async function callCreateTransactionAtomic(
  supabase: SupabaseClient,
  input: AtomicTransactionRpcInput
): Promise<{ data: string | null; error: string | null }> {
  const basePayload = {
    p_space_id: input.spaceId,
    p_wallet_id: input.walletId,
    p_destination_wallet_id: input.destinationWalletId,
    p_category_id: input.categoryId,
    p_type: input.type,
    p_amount: input.amount,
    p_note: input.note,
    p_occurred_at: input.occurredAt,
  };

  const hasReceipt = Boolean(input.receiptPath || input.receiptNote);

  // Selalu coba signature 10-argumen terlebih dahulu agar tidak ambigu
  // ketika fungsi 8-argumen (0001) dan 10-argumen (0002) sama-sama ada.
  const firstAttempt = await supabase.rpc("create_transaction_atomic", {
    ...basePayload,
    p_receipt_path: input.receiptPath ?? null,
    p_receipt_note: input.receiptNote ?? null,
  });

  if (!firstAttempt.error && firstAttempt.data) {
    return { data: String(firstAttempt.data), error: null };
  }

  const errCode = firstAttempt.error?.code ?? "";
  const errMsg = firstAttempt.error?.message ?? "";
  const isMissing10ArgSignature =
    errCode === "PGRST202" ||
    errMsg.toLowerCase().includes("could not find the function") ||
    errMsg.toLowerCase().includes("p_receipt_path");

  if (isMissing10ArgSignature) {
    if (hasReceipt) {
      return {
        data: null,
        error:
          "Kolom foto nota belum aktif di database. Jalankan SQL migrasi 0002_transaction_receipts.sql di Supabase SQL Editor terlebih dahulu.",
      };
    }

    const fallbackAttempt = await supabase.rpc(
      "create_transaction_atomic",
      basePayload
    );

    if (!fallbackAttempt.error && fallbackAttempt.data) {
      return { data: String(fallbackAttempt.data), error: null };
    }

    return {
      data: null,
      error: fallbackAttempt.error?.message ?? "Gagal menyimpan transaksi",
    };
  }

  return {
    data: null,
    error: errMsg || "Gagal menyimpan transaksi",
  };
}
