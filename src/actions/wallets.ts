"use server";

import { revalidatePath } from "next/cache";
import {
  adjustWalletBalanceSchema,
  createWalletSchema,
  transferWalletSchema,
  updateWalletSchema,
} from "@/lib/validators";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { callCreateTransactionAtomic } from "@/lib/supabase/transactions-rpc";
import { getCurrentUserProfile } from "@/lib/data/repository";
import { getTodayISO } from "@/lib/format";
import type { ActionResult, WalletType } from "@/lib/types/database";

function isMissingColumnError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("initial_balance") ||
    msg.includes("balance_updated_at") ||
    msg.includes("column")
  );
}

export async function createWalletAction(input: {
  spaceId: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  color: string;
  icon: string;
}): Promise<ActionResult<{ walletId: string }>> {
  const parsed = createWalletSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kantong tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const basePayload = {
    space_id: parsed.data.spaceId,
    name: parsed.data.name,
    type: parsed.data.type,
    balance: parsed.data.initialBalance,
    color: parsed.data.color,
    icon: parsed.data.icon,
    created_by: profile.id,
  };

  let insertRes = await supabase
    .from("wallets")
    .insert({
      ...basePayload,
      initial_balance: parsed.data.initialBalance,
    })
    .select("id")
    .single();

  if (insertRes.error && isMissingColumnError(insertRes.error)) {
    insertRes = await supabase
      .from("wallets")
      .insert(basePayload)
      .select("id")
      .single();
  }

  if (insertRes.error || !insertRes.data) {
    return {
      ok: false,
      error: insertRes.error?.message ?? "Gagal membuat kantong",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { walletId: insertRes.data.id } };
}

export async function updateWalletAction(input: {
  id: string;
  name: string;
  type: WalletType;
  color: string;
  icon: string;
}): Promise<ActionResult> {
  const parsed = updateWalletSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data kantong tidak valid",
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("wallets")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      color: parsed.data.color,
      icon: parsed.data.icon,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function adjustWalletBalanceAction(input: {
  spaceId: string;
  walletId: string;
  mode: "initial" | "adjust";
  targetAmount: number;
  recordAsTransaction?: boolean;
  categoryId?: string | null;
  occurredAt?: string;
  note?: string;
}): Promise<
  ActionResult<{
    previousBalance: number;
    newBalance: number;
    delta: number;
    transactionId: string | null;
  }>
> {
  const parsed = adjustWalletBalanceSchema.safeParse({
    ...input,
    recordAsTransaction: input.recordAsTransaction ?? false,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Data penyesuaian saldo tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();

  let hasInitialBalanceCol = true;
  let walletRow: {
    id: string;
    space_id: string;
    name: string;
    balance: number;
    initial_balance: number;
  } | null = null;

  const fullFetch = await supabase
    .from("wallets")
    .select("id, space_id, name, balance, initial_balance")
    .eq("id", parsed.data.walletId)
    .eq("space_id", parsed.data.spaceId)
    .single();

  if (fullFetch.error && isMissingColumnError(fullFetch.error)) {
    hasInitialBalanceCol = false;
    const basicFetch = await supabase
      .from("wallets")
      .select("id, space_id, name, balance")
      .eq("id", parsed.data.walletId)
      .eq("space_id", parsed.data.spaceId)
      .single();

    if (basicFetch.error || !basicFetch.data) {
      return { ok: false, error: "Kantong tidak ditemukan di ruang aktif" };
    }

    walletRow = {
      id: basicFetch.data.id,
      space_id: basicFetch.data.space_id,
      name: basicFetch.data.name,
      balance: Number(basicFetch.data.balance),
      initial_balance: 0,
    };
  } else if (fullFetch.error || !fullFetch.data) {
    return { ok: false, error: "Kantong tidak ditemukan di ruang aktif" };
  } else {
    walletRow = {
      id: fullFetch.data.id,
      space_id: fullFetch.data.space_id,
      name: fullFetch.data.name,
      balance: Number(fullFetch.data.balance),
      initial_balance: Number(fullFetch.data.initial_balance ?? 0),
    };
  }

  const nowIso = new Date().toISOString();
  const previousBalance = walletRow.balance;

  if (parsed.data.mode === "initial") {
    let nextBalance: number;

    if (hasInitialBalanceCol) {
      const deltaInitial = parsed.data.targetAmount - walletRow.initial_balance;
      nextBalance = previousBalance + deltaInitial;
    } else {
      // Hitung net mutasi transaksi untuk kantong ini agar saldo awal tidak menimpa mutasi yang sudah tercatat
      const { data: walletTxs } = await supabase
        .from("transactions")
        .select("type, amount, wallet_id, destination_wallet_id")
        .eq("space_id", parsed.data.spaceId)
        .or(
          `wallet_id.eq.${parsed.data.walletId},destination_wallet_id.eq.${parsed.data.walletId}`
        );

      let netTransactions = 0;
      for (const tx of walletTxs ?? []) {
        const amt = Number(tx.amount);
        if (tx.type === "income" && tx.wallet_id === parsed.data.walletId) {
          netTransactions += amt;
        } else if (
          tx.type === "expense" &&
          tx.wallet_id === parsed.data.walletId
        ) {
          netTransactions -= amt;
        } else if (tx.type === "transfer") {
          if (tx.wallet_id === parsed.data.walletId) netTransactions -= amt;
          if (tx.destination_wallet_id === parsed.data.walletId) {
            netTransactions += amt;
          }
        }
      }

      nextBalance = parsed.data.targetAmount + netTransactions;
    }

    const updateRes = hasInitialBalanceCol
      ? await supabase
          .from("wallets")
          .update({
            balance: nextBalance,
            initial_balance: parsed.data.targetAmount,
            balance_updated_at: nowIso,
          })
          .eq("id", walletRow.id)
          .eq("space_id", walletRow.space_id)
      : await supabase
          .from("wallets")
          .update({ balance: nextBalance })
          .eq("id", walletRow.id)
          .eq("space_id", walletRow.space_id);

    if (updateRes.error) {
      return {
        ok: false,
        error: updateRes.error.message || "Gagal memperbarui saldo awal",
      };
    }

    revalidatePath("/", "layout");
    return {
      ok: true,
      data: {
        previousBalance,
        newBalance: nextBalance,
        delta: nextBalance - previousBalance,
        transactionId: null,
      },
    };
  }

  // Mode: "adjust" (Sesuaikan saldo aktual)
  const delta = parsed.data.targetAmount - previousBalance;

  if (delta === 0) {
    return {
      ok: true,
      data: {
        previousBalance,
        newBalance: previousBalance,
        delta: 0,
        transactionId: null,
      },
    };
  }

  if (parsed.data.recordAsTransaction) {
    const txType = delta > 0 ? "income" : "expense";
    const txAmount = Math.abs(delta);
    const defaultNote = `Penyesuaian saldo · ${walletRow.name}`;

    const { data: txId, error: txErr } = await callCreateTransactionAtomic(
      supabase,
      {
        spaceId: walletRow.space_id,
        walletId: walletRow.id,
        destinationWalletId: null,
        categoryId: parsed.data.categoryId ?? null,
        type: txType,
        amount: txAmount,
        note: parsed.data.note || defaultNote,
        occurredAt: parsed.data.occurredAt || getTodayISO(),
      }
    );

    if (txErr || !txId) {
      return {
        ok: false,
        error: txErr ?? "Gagal mencatat transaksi penyesuaian saldo",
      };
    }

    if (hasInitialBalanceCol) {
      await supabase
        .from("wallets")
        .update({ balance_updated_at: nowIso })
        .eq("id", walletRow.id)
        .eq("space_id", walletRow.space_id);
    }

    revalidatePath("/", "layout");
    return {
      ok: true,
      data: {
        previousBalance,
        newBalance: parsed.data.targetAmount,
        delta,
        transactionId: txId,
      },
    };
  }

  // Penyesuaian saldo langsung tanpa transaksi (cashflow tetap bersih)
  const directUpdateRes = hasInitialBalanceCol
    ? await supabase
        .from("wallets")
        .update({
          balance: parsed.data.targetAmount,
          balance_updated_at: nowIso,
        })
        .eq("id", walletRow.id)
        .eq("space_id", walletRow.space_id)
    : await supabase
        .from("wallets")
        .update({ balance: parsed.data.targetAmount })
        .eq("id", walletRow.id)
        .eq("space_id", walletRow.space_id);

  if (directUpdateRes.error) {
    return {
      ok: false,
      error: directUpdateRes.error.message || "Gagal menyesuaikan saldo",
    };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      previousBalance,
      newBalance: parsed.data.targetAmount,
      delta,
      transactionId: null,
    },
  };
}

export async function archiveWalletAction(
  walletId: string
): Promise<ActionResult> {
  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("wallets")
    .update({ is_archived: true })
    .eq("id", walletId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function transferBetweenWalletsAction(input: {
  spaceId: string;
  sourceWalletId: string;
  destinationWalletId: string;
  amount: number;
  adminFee?: number;
  occurredAt: string;
  note?: string;
}): Promise<ActionResult<{ transactionId: string }>> {
  const parsed = transferWalletSchema.safeParse({
    ...input,
    adminFee: input.adminFee ?? 0,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Input transfer tidak valid",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { profile } = await getCurrentUserProfile();
  if (!profile) {
    return { ok: false, error: "Silakan masuk terlebih dahulu" };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await callCreateTransactionAtomic(supabase, {
    spaceId: parsed.data.spaceId,
    walletId: parsed.data.sourceWalletId,
    destinationWalletId: parsed.data.destinationWalletId,
    categoryId: null,
    type: "transfer",
    amount: parsed.data.amount,
    adminFee: parsed.data.adminFee,
    note: parsed.data.note || "Transfer antar kantong",
    occurredAt: parsed.data.occurredAt,
  });

  if (error || !data) {
    return { ok: false, error: error ?? "Gagal memproses transfer" };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { transactionId: data } };
}
