-- ============================================================================
-- SakuRuang Migration 0004:
-- 1. Pemetaan Kebutuhan (need) vs Keinginan (want) pada Categories & Transactions
-- 2. RPC Atomik update_transaction_atomic untuk Edit Penuh Transaksi
-- ============================================================================

-- 1. Kolom expense_nature pada categories (default bawaan per kategori pengeluaran)
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS expense_nature text NOT NULL DEFAULT 'need';

DO $$ BEGIN
  ALTER TABLE public.categories
    ADD CONSTRAINT categories_expense_nature_check
    CHECK (expense_nature IN ('need', 'want'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Backfill kategori default Hiburan & Santai menjadi 'want' (Keinginan)
UPDATE public.categories
SET expense_nature = 'want'
WHERE type = 'expense'
  AND (
    LOWER(name) LIKE '%hiburan%'
    OR LOWER(name) LIKE '%santai%'
    OR LOWER(name) LIKE '%hobi%'
    OR LOWER(name) LIKE '%jajan%'
  );

-- 2. Kolom expense_nature pada transactions (opsional override per transaksi pengeluaran)
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS expense_nature text NULL;

DO $$ BEGIN
  ALTER TABLE public.transactions
    ADD CONSTRAINT transactions_expense_nature_check
    CHECK (expense_nature IS NULL OR expense_nature IN ('need', 'want'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Perbarui fungsi seed_default_categories agar ruang baru langsung terpetakan
CREATE OR REPLACE FUNCTION public.seed_default_categories(target_space_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.categories (space_id, name, type, icon, color, expense_nature)
  VALUES
    (target_space_id, 'Makan & Minum', 'expense', 'ForkKnife', '#0D6E52', 'need'),
    (target_space_id, 'Belanja Rumah', 'expense', 'Basket', '#2B5B84', 'need'),
    (target_space_id, 'Transportasi', 'expense', 'CarProfile', '#C4781A', 'need'),
    (target_space_id, 'Tagihan & Utilitas', 'expense', 'Lightning', '#B84A39', 'need'),
    (target_space_id, 'Kesehatan', 'expense', 'FirstAidKit', '#2A7B76', 'need'),
    (target_space_id, 'Pendidikan', 'expense', 'Books', '#4F6D5A', 'need'),
    (target_space_id, 'Hiburan & Santai', 'expense', 'FilmSlate', '#6D5D7A', 'want'),
    (target_space_id, 'Keluarga & Anak', 'expense', 'UsersThree', '#8C6D46', 'need'),
    (target_space_id, 'Gaji & Penghasilan', 'income', 'Briefcase', '#0D6E52', 'need'),
    (target_space_id, 'Bonus & Hasil Lain', 'income', 'TrendUp', '#2B5B84', 'need');
END;
$$;

-- 4. Perbarui RPC create_transaction_atomic agar menerima p_expense_nature
DROP FUNCTION IF EXISTS public.create_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date
);
DROP FUNCTION IF EXISTS public.create_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date, text, text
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
  p_expense_nature text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx_id uuid;
  v_nature text;
BEGIN
  IF NOT public.is_space_member(p_space_id) THEN
    RAISE EXCEPTION 'Akses ditolak ke ruang ini';
  END IF;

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
    type, amount, note, occurred_at, receipt_path, receipt_note,
    expense_nature, created_by
  )
  VALUES (
    p_space_id, p_wallet_id, p_destination_wallet_id, p_category_id,
    p_type, p_amount, p_note, p_occurred_at, p_receipt_path, p_receipt_note,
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
    SET balance = balance - p_amount
    WHERE id = p_wallet_id AND space_id = p_space_id;

    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE id = p_destination_wallet_id AND space_id = p_space_id;
  END IF;

  RETURN v_tx_id;
END;
$$;

-- 5. RPC Atomik update_transaction_atomic untuk edit transaksi & rekalkulasi saldo aman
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
  p_expense_nature text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old RECORD;
  v_nature text;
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

  -- 1. Kembalikan saldo dari efek transaksi lama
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
    SET balance = balance + v_old.amount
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
    note = p_note,
    occurred_at = p_occurred_at,
    receipt_path = p_receipt_path,
    receipt_note = p_receipt_note,
    expense_nature = v_nature
  WHERE id = p_transaction_id;

  -- 4. Terapkan efek saldo dari transaksi baru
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
    SET balance = balance - p_amount
    WHERE id = p_wallet_id AND space_id = v_old.space_id;

    UPDATE public.wallets
    SET balance = balance + p_amount
    WHERE id = p_destination_wallet_id AND space_id = v_old.space_id;
  END IF;
END;
$$;
