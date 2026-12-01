-- ============================================================================
-- SakuRuang Migration 0003: Saldo Awal & Penyesuaian Saldo Kantong (Wallets)
-- Opsional & aman dijalankan kapan saja di Supabase SQL Editor.
-- Aplikasi tetap berjalan mulus sebelum/sesudah migrasi ini dijalankan.
-- ============================================================================

-- 1. Tambah kolom initial_balance & balance_updated_at pada tabel wallets
ALTER TABLE public.wallets
  ADD COLUMN IF NOT EXISTS initial_balance bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS balance_updated_at timestamptz NULL;

-- 2. Backfill initial_balance untuk kantong lama yang belum pernah diatur
--    Dihitung dari: saldo saat ini - total mutasi transaksi (income - expense + transfer masuk - transfer keluar)
WITH wallet_flows AS (
  SELECT
    w.id AS wallet_id,
    COALESCE(SUM(
      CASE
        WHEN t.type = 'income' AND t.wallet_id = w.id THEN t.amount
        WHEN t.type = 'expense' AND t.wallet_id = w.id THEN -t.amount
        WHEN t.type = 'transfer' AND t.wallet_id = w.id THEN -t.amount
        WHEN t.type = 'transfer' AND t.destination_wallet_id = w.id THEN t.amount
        ELSE 0
      END
    ), 0) AS net_flow
  FROM public.wallets w
  LEFT JOIN public.transactions t
    ON t.wallet_id = w.id OR t.destination_wallet_id = w.id
  GROUP BY w.id
)
UPDATE public.wallets w
SET initial_balance = GREATEST(0, w.balance - wf.net_flow)
FROM wallet_flows wf
WHERE w.id = wf.wallet_id
  AND w.initial_balance = 0
  AND (w.balance - wf.net_flow) > 0;
