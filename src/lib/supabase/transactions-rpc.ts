import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExpenseNature, TransactionType } from "@/lib/types/database";

export interface AtomicTransactionRpcInput {
  spaceId: string;
  walletId: string;
  destinationWalletId: string | null;
  categoryId: string | null;
  type: TransactionType;
  amount: number;
  adminFee?: number;
  note: string | null;
  occurredAt: string;
  receiptPath?: string | null;
  receiptNote?: string | null;
  expenseNature?: ExpenseNature | null;
}

export interface AtomicUpdateTransactionRpcInput {
  transactionId: string;
  spaceId: string;
  walletId: string;
  destinationWalletId: string | null;
  categoryId: string | null;
  type: TransactionType;
  amount: number;
  adminFee?: number;
  note: string | null;
  occurredAt: string;
  receiptPath?: string | null;
  receiptNote?: string | null;
  expenseNature?: ExpenseNature | null;
}

function isMissingRpcSignatureError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "PGRST202" ||
    msg.includes("could not find the function") ||
    msg.includes("p_admin_fee") ||
    msg.includes("p_expense_nature") ||
    msg.includes("p_receipt_path")
  );
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("admin_fee") ||
    msg.includes("expense_nature") ||
    msg.includes("receipt_path") ||
    msg.includes("column")
  );
}

/**
 * Memanggil RPC `create_transaction_atomic` secara aman lintas versi migrasi
 * (12 argumen di 0005, 11 argumen di 0004, 10 argumen di 0002, atau 8 argumen di 0001).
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

  const fee =
    input.type === "transfer" ? Math.max(0, input.adminFee ?? 0) : 0;
  const hasReceipt = Boolean(input.receiptPath || input.receiptNote);

  // 1. Coba signature 12-argumen (migrasi 0005 dengan p_admin_fee)
  const attempt12 = await supabase.rpc("create_transaction_atomic", {
    ...basePayload,
    p_receipt_path: input.receiptPath ?? null,
    p_receipt_note: input.receiptNote ?? null,
    p_expense_nature:
      input.type === "expense" ? input.expenseNature ?? null : null,
    p_admin_fee: fee,
  });

  if (!attempt12.error && attempt12.data) {
    return { data: String(attempt12.data), error: null };
  }

  if (!isMissingRpcSignatureError(attempt12.error)) {
    return {
      data: null,
      error: attempt12.error?.message ?? "Gagal menyimpan transaksi",
    };
  }

  if (fee > 0) {
    return {
      data: null,
      error:
        "Kolom biaya admin transfer belum aktif di database. Jalankan SQL migrasi 0005_transfer_admin_fee.sql di Supabase SQL Editor terlebih dahulu.",
    };
  }

  // 2. Fallback ke signature 11-argumen (migrasi 0004)
  const attempt11 = await supabase.rpc("create_transaction_atomic", {
    ...basePayload,
    p_receipt_path: input.receiptPath ?? null,
    p_receipt_note: input.receiptNote ?? null,
    p_expense_nature:
      input.type === "expense" ? input.expenseNature ?? null : null,
  });

  if (!attempt11.error && attempt11.data) {
    return { data: String(attempt11.data), error: null };
  }

  if (!isMissingRpcSignatureError(attempt11.error)) {
    return {
      data: null,
      error: attempt11.error?.message ?? "Gagal menyimpan transaksi",
    };
  }

  // 3. Fallback ke signature 10-argumen (migrasi 0002)
  const attempt10 = await supabase.rpc("create_transaction_atomic", {
    ...basePayload,
    p_receipt_path: input.receiptPath ?? null,
    p_receipt_note: input.receiptNote ?? null,
  });

  if (!attempt10.error && attempt10.data) {
    return { data: String(attempt10.data), error: null };
  }

  if (!isMissingRpcSignatureError(attempt10.error)) {
    return {
      data: null,
      error: attempt10.error?.message ?? "Gagal menyimpan transaksi",
    };
  }

  // 4. Fallback ke signature 8-argumen (migrasi 0001)
  if (hasReceipt) {
    return {
      data: null,
      error:
        "Kolom foto nota belum aktif di database. Jalankan SQL migrasi 0002_transaction_receipts.sql di Supabase SQL Editor terlebih dahulu.",
    };
  }

  const attempt8 = await supabase.rpc("create_transaction_atomic", basePayload);
  if (!attempt8.error && attempt8.data) {
    return { data: String(attempt8.data), error: null };
  }

  return {
    data: null,
    error: attempt8.error?.message ?? "Gagal menyimpan transaksi",
  };
}

/**
 * Memanggil RPC `update_transaction_atomic` (migrasi 0005/0004), dengan fallback aman
 * bila RPC belum dijalankan di database agar fitur edit transaksi tetap berjalan.
 */
export async function callUpdateTransactionAtomic(
  supabase: SupabaseClient,
  input: AtomicUpdateTransactionRpcInput
): Promise<{ error: string | null }> {
  const fee =
    input.type === "transfer" ? Math.max(0, input.adminFee ?? 0) : 0;

  // 1. Coba signature 12-argumen (migrasi 0005 dengan p_admin_fee)
  const rpc12 = await supabase.rpc("update_transaction_atomic", {
    p_transaction_id: input.transactionId,
    p_wallet_id: input.walletId,
    p_destination_wallet_id:
      input.type === "transfer" ? input.destinationWalletId : null,
    p_category_id: input.type === "transfer" ? null : input.categoryId,
    p_type: input.type,
    p_amount: input.amount,
    p_note: input.note,
    p_occurred_at: input.occurredAt,
    p_receipt_path: input.receiptPath ?? null,
    p_receipt_note: input.receiptNote ?? null,
    p_expense_nature:
      input.type === "expense" ? input.expenseNature ?? null : null,
    p_admin_fee: fee,
  });

  if (!rpc12.error) {
    return { error: null };
  }

  if (!isMissingRpcSignatureError(rpc12.error)) {
    return { error: rpc12.error.message || "Gagal memperbarui transaksi" };
  }

  if (fee > 0) {
    return {
      error:
        "Kolom biaya admin transfer belum aktif di database. Jalankan SQL migrasi 0005_transfer_admin_fee.sql di Supabase SQL Editor terlebih dahulu.",
    };
  }

  // 2. Fallback ke signature 11-argumen (migrasi 0004)
  const rpc11 = await supabase.rpc("update_transaction_atomic", {
    p_transaction_id: input.transactionId,
    p_wallet_id: input.walletId,
    p_destination_wallet_id:
      input.type === "transfer" ? input.destinationWalletId : null,
    p_category_id: input.type === "transfer" ? null : input.categoryId,
    p_type: input.type,
    p_amount: input.amount,
    p_note: input.note,
    p_occurred_at: input.occurredAt,
    p_receipt_path: input.receiptPath ?? null,
    p_receipt_note: input.receiptNote ?? null,
    p_expense_nature:
      input.type === "expense" ? input.expenseNature ?? null : null,
  });

  if (!rpc11.error) {
    return { error: null };
  }

  if (!isMissingRpcSignatureError(rpc11.error)) {
    return { error: rpc11.error.message || "Gagal memperbarui transaksi" };
  }

  // 3. Fallback non-RPC jika migrasi 0004 belum dijalankan di Supabase
  const { data: oldTx, error: oldErr } = await supabase
    .from("transactions")
    .select(
      "id, space_id, wallet_id, destination_wallet_id, type, amount"
    )
    .eq("id", input.transactionId)
    .eq("space_id", input.spaceId)
    .single();

  if (oldErr || !oldTx) {
    return { error: "Transaksi tidak ditemukan" };
  }

  const walletDeltas = new Map<string, number>();
  const addDelta = (wid: string | null, delta: number) => {
    if (!wid || delta === 0) return;
    walletDeltas.set(wid, (walletDeltas.get(wid) ?? 0) + delta);
  };

  const oldAmount = Number(oldTx.amount);
  if (oldTx.type === "income") {
    addDelta(oldTx.wallet_id, -oldAmount);
  } else if (oldTx.type === "expense") {
    addDelta(oldTx.wallet_id, oldAmount);
  } else if (oldTx.type === "transfer") {
    addDelta(oldTx.wallet_id, oldAmount);
    addDelta(oldTx.destination_wallet_id, -oldAmount);
  }

  if (input.type === "income") {
    addDelta(input.walletId, input.amount);
  } else if (input.type === "expense") {
    addDelta(input.walletId, -input.amount);
  } else if (input.type === "transfer") {
    if (
      !input.destinationWalletId ||
      input.destinationWalletId === input.walletId
    ) {
      return { error: "Kantong tujuan transfer tidak valid" };
    }
    addDelta(input.walletId, -input.amount);
    addDelta(input.destinationWalletId, input.amount);
  }

  const baseUpdate = {
    wallet_id: input.walletId,
    destination_wallet_id:
      input.type === "transfer" ? input.destinationWalletId : null,
    category_id: input.type === "transfer" ? null : input.categoryId,
    type: input.type,
    amount: input.amount,
    note: input.note,
    occurred_at: input.occurredAt,
  };

  let updateRes = await supabase
    .from("transactions")
    .update({
      ...baseUpdate,
      receipt_path: input.receiptPath ?? null,
      receipt_note: input.receiptNote ?? null,
      expense_nature:
        input.type === "expense" ? input.expenseNature ?? null : null,
    })
    .eq("id", input.transactionId)
    .eq("space_id", input.spaceId);

  if (updateRes.error && isMissingColumnError(updateRes.error)) {
    updateRes = await supabase
      .from("transactions")
      .update({
        ...baseUpdate,
        receipt_path: input.receiptPath ?? null,
        receipt_note: input.receiptNote ?? null,
      })
      .eq("id", input.transactionId)
      .eq("space_id", input.spaceId);
  }

  if (updateRes.error && isMissingColumnError(updateRes.error)) {
    updateRes = await supabase
      .from("transactions")
      .update(baseUpdate)
      .eq("id", input.transactionId)
      .eq("space_id", input.spaceId);
  }

  if (updateRes.error) {
    return {
      error: updateRes.error.message || "Gagal memperbarui data transaksi",
    };
  }

  const affectedIds = Array.from(walletDeltas.keys());
  if (affectedIds.length > 0) {
    const { data: walletRows, error: wFetchErr } = await supabase
      .from("wallets")
      .select("id, balance")
      .eq("space_id", input.spaceId)
      .in("id", affectedIds);

    if (wFetchErr || !walletRows) {
      return {
        error: "Transaksi tersimpan, tetapi gagal memperbarui saldo kantong",
      };
    }

    for (const row of walletRows) {
      const delta = walletDeltas.get(row.id) ?? 0;
      if (delta === 0) continue;
      const nextBalance = Number(row.balance) + delta;
      const { error: wUpdErr } = await supabase
        .from("wallets")
        .update({ balance: nextBalance })
        .eq("id", row.id)
        .eq("space_id", input.spaceId);

      if (wUpdErr) {
        return { error: wUpdErr.message || "Gagal menyinkronkan saldo kantong" };
      }
    }
  }

  return { error: null };
}
