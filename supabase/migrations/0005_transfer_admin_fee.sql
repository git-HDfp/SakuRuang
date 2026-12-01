-- ============================================================================
-- SakuRuang Migration 0005: Biaya Admin Transfer (default 0, bisa diubah)
-- Jalankan SQL ini di Supabase SQL Editor untuk mengaktifkan biaya admin transfer.
-- ============================================================================

-- 1. Tambah kolom admin_fee pada tabel transactions (default 0, tidak boleh negatif)
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS admin_fee bigint NOT NULL DEFAULT 0;

DO $$ BEGIN
  ALTER TABLE public.transactions
    ADD CONSTRAINT transactions_admin_fee_check CHECK (admin_fee >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Perbarui RPC create_transaction_atomic dengan parameter p_admin_fee (DEFAULT 0)
DROP FUNCTION IF EXISTS public.create_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date
);
DROP FUNCTION IF EXISTS public.create_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date, text, text
);
DROP FUNCTION IF EXISTS public.create_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date, text, text, text
);

CREATE OR REPLACE FUNCTION public.create_transaction_atomic(
  p_space_id uuid,
  p_wallet_id uuid,
  p_destination_wallet_id uuid,
  p_category_id uuid,
  p_type transaction_type,
  p_amount bigint,
  p_note text,
  p_occurred_at date,
  p_receipt_path text DEFAULT NULL,
  p_receipt_note text DEFAULT NULL,
  p_expense_nature text DEFAULT NULL,
  p_admin_fee bigint DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx_id uuid;
  v_nature text;
  v_fee bigint;
BEGIN
  IF NOT public.is_space_member(p_space_id) THEN
    RAISE EXCEPTION 'Akses ditolak ke ruang ini';
  END IF;

  v_fee := CASE WHEN p_type = 'transfer' THEN GREATEST(0, COALESCE(p_admin_fee, 0)) ELSE 0 END;

  IF p_type = 'expense' THEN
    IF p_expense_nature IN ('need', 'want') THEN
      v_nature := p_expense_nature;
    ELSE
      SELECT expense_nature INTO v_nature
      FROM public.categories
      WHERE id = p_category_id AND space_id = p_space_id;
      v_nature := COALESCE(v_nature, 'need');
    END IF;
  ELSE
    v_nature := NULL;
  END IF;

  INSERT INTO public.transactions (
    space_id, wallet_id, destination_wallet_id, category_id,
    type, amount, admin_fee, note, occurred_at, receipt_path, receipt_note,
    expense_nature, created_by
  )
  VALUES (
    p_space_id, p_wallet_id, p_destination_wallet_id, p_category_id,
    p_type, p_amount, v_fee, p_note, p_occurred_at, p_receipt_path, p_receipt_note,
    v_nature, auth.uid()
  )
  RETURNING id INTO v_tx_id;

  IF p_type = 'income' THEN
    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE id = p_wallet_id AND space_id = p_space_id;
  ELSIF p_type = 'expense' THEN
    UPDATE public.wallets
    SET balance = balance - p_amount
    WHERE id = p_wallet_id AND space_id = p_space_id;
  ELSIF p_type = 'transfer' THEN
    IF p_destination_wallet_id IS NULL OR p_destination_wallet_id = p_wallet_id THEN
      RAISE EXCEPTION 'Kantong tujuan transfer tidak valid';
    END IF;
    UPDATE public.wallets
    SET balance = balance - (p_amount + v_fee)
    WHERE id = p_wallet_id AND space_id = p_space_id;

    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE id = p_destination_wallet_id AND space_id = p_space_id;
  END IF;

  RETURN v_tx_id;
END;
$$;

-- 3. Perbarui RPC update_transaction_atomic dengan parameter p_admin_fee (DEFAULT 0)
DROP FUNCTION IF EXISTS public.update_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date, text, text, text
);

CREATE OR REPLACE FUNCTION public.update_transaction_atomic(
  p_transaction_id uuid,
  p_wallet_id uuid,
  p_destination_wallet_id uuid,
  p_category_id uuid,
  p_type transaction_type,
  p_amount bigint,
  p_note text,
  p_occurred_at date,
  p_receipt_path text DEFAULT NULL,
  p_receipt_note text DEFAULT NULL,
  p_expense_nature text DEFAULT NULL,
  p_admin_fee bigint DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old RECORD;
  v_nature text;
  v_old_fee bigint;
  v_new_fee bigint;
BEGIN
  SELECT * INTO v_old
  FROM public.transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan';
  END IF;

  IF NOT public.is_space_member(v_old.space_id) THEN
    RAISE EXCEPTION 'Akses ditolak ke ruang ini';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal transaksi harus lebih dari 0';
  END IF;

  IF p_type = 'transfer' AND (p_destination_wallet_id IS NULL OR p_destination_wallet_id = p_wallet_id) THEN
    RAISE EXCEPTION 'Kantong tujuan transfer tidak valid';
  END IF;

  v_old_fee := GREATEST(0, COALESCE(v_old.admin_fee, 0));
  v_new_fee := CASE WHEN p_type = 'transfer' THEN GREATEST(0, COALESCE(p_admin_fee, 0)) ELSE 0 END;

  -- 1. Kembalikan saldo dari efek transaksi lama (termasuk biaya admin transfer lama)
  IF v_old.type = 'income' THEN
    UPDATE public.wallets
    SET balance = balance - v_old.amount
    WHERE id = v_old.wallet_id AND space_id = v_old.space_id;
  ELSIF v_old.type = 'expense' THEN
    UPDATE public.wallets
    SET balance = balance + v_old.amount
    WHERE id = v_old.wallet_id AND space_id = v_old.space_id;
  ELSIF v_old.type = 'transfer' THEN
    UPDATE public.wallets
    SET balance = balance + v_old.amount + v_old_fee
    WHERE id = v_old.wallet_id AND space_id = v_old.space_id;

    UPDATE public.wallets
    SET balance = balance - v_old.amount
    WHERE id = v_old.destination_wallet_id AND space_id = v_old.space_id;
  END IF;

  -- 2. Tentukan sifat kebutuhan/keinginan untuk transaksi baru
  IF p_type = 'expense' THEN
    IF p_expense_nature IN ('need', 'want') THEN
      v_nature := p_expense_nature;
    ELSE
      SELECT expense_nature INTO v_nature
      FROM public.categories
      WHERE id = p_category_id AND space_id = v_old.space_id;
      v_nature := COALESCE(v_nature, 'need');
    END IF;
  ELSE
    v_nature := NULL;
  END IF;

  -- 3. Perbarui baris transaksi
  UPDATE public.transactions
  SET
    wallet_id = p_wallet_id,
    destination_wallet_id = CASE WHEN p_type = 'transfer' THEN p_destination_wallet_id ELSE NULL END,
    category_id = CASE WHEN p_type = 'transfer' THEN NULL ELSE p_category_id END,
    type = p_type,
    amount = p_amount,
    admin_fee = v_new_fee,
    note = p_note,
    occurred_at = p_occurred_at,
    receipt_path = p_receipt_path,
    receipt_note = p_receipt_note,
    expense_nature = v_nature
  WHERE id = p_transaction_id;

  -- 4. Terapkan efek saldo dari transaksi baru (termasuk biaya admin transfer baru)
  IF p_type = 'income' THEN
    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE id = p_wallet_id AND space_id = v_old.space_id;
  ELSIF p_type = 'expense' THEN
    UPDATE public.wallets
    SET balance = balance - p_amount
    WHERE id = p_wallet_id AND space_id = v_old.space_id;
  ELSIF p_type = 'transfer' THEN
    UPDATE public.wallets
    SET balance = balance - (p_amount + v_new_fee)
    WHERE id = p_wallet_id AND space_id = v_old.space_id;

    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE id = p_destination_wallet_id AND space_id = v_old.space_id;
  END IF;
END;
$$;

-- 4. Perbarui RPC delete_transaction_atomic agar mengembalikan biaya admin ke kantong asal
CREATE OR REPLACE FUNCTION public.delete_transaction_atomic(p_transaction_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx RECORD;
  v_fee bigint;
BEGIN
  SELECT * INTO v_tx
  FROM public.transactions
  WHERE id = p_transaction_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan';
  END IF;

  IF NOT public.is_space_member(v_tx.space_id) THEN
    RAISE EXCEPTION 'Akses ditolak';
  END IF;

  v_fee := GREATEST(0, COALESCE(v_tx.admin_fee, 0));

  IF v_tx.type = 'income' THEN
    UPDATE public.wallets SET balance = balance - v_tx.amount WHERE id = v_tx.wallet_id;
  ELSIF v_tx.type = 'expense' THEN
    UPDATE public.wallets SET balance = balance + v_tx.amount WHERE id = v_tx.wallet_id;
  ELSIF v_tx.type = 'transfer' THEN
    UPDATE public.wallets SET balance = balance + v_tx.amount + v_fee WHERE id = v_tx.wallet_id;
    UPDATE public.wallets SET balance = balance - v_tx.amount WHERE id = v_tx.destination_wallet_id;
  END IF;

  DELETE FROM public.transactions WHERE id = p_transaction_id;
END;
$$;
