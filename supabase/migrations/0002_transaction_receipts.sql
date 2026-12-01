-- ============================================================================
-- SakuRuang Migration 0002: Bukti / Foto Nota Transaksi di Supabase Storage
-- Jalankan SQL ini di Supabase SQL Editor untuk mengaktifkan fitur foto nota.
-- ============================================================================

-- 1. Tambah kolom metadata bukti nota pada tabel transactions
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS receipt_path text NULL,
  ADD COLUMN IF NOT EXISTS receipt_note text NULL;

-- 2. Hapus overload 8-argumen lama dari migrasi 0001 agar tidak bentrok saat dipanggil RPC,
--    lalu perbarui RPC create_transaction_atomic agar menerima receipt_path & receipt_note (opsional)
DROP FUNCTION IF EXISTS public.create_transaction_atomic(
  uuid, uuid, uuid, uuid, transaction_type, bigint, text, date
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
  p_receipt_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx_id uuid;
BEGIN
  IF NOT public.is_space_member(p_space_id) THEN
    RAISE EXCEPTION 'Akses ditolak ke ruang ini';
  END IF;

  INSERT INTO public.transactions (
    space_id, wallet_id, destination_wallet_id, category_id,
    type, amount, note, occurred_at, receipt_path, receipt_note, created_by
  )
  VALUES (
    p_space_id, p_wallet_id, p_destination_wallet_id, p_category_id,
    p_type, p_amount, p_note, p_occurred_at, p_receipt_path, p_receipt_note, auth.uid()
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

-- 3. Buat bucket privat Supabase Storage untuk foto nota (maks 5MB per file)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'transaction-receipts',
  'transaction-receipts',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. Row Level Security untuk bucket transaction-receipts
-- Struktur path wajib: <space_id>/<YYYY-MM>/<filename>
DROP POLICY IF EXISTS "Space members can view transaction receipts" ON storage.objects;
CREATE POLICY "Space members can view transaction receipts"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'transaction-receipts'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND public.is_space_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "Space members can upload transaction receipts" ON storage.objects;
CREATE POLICY "Space members can upload transaction receipts"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'transaction-receipts'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND public.is_space_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "Space members can delete transaction receipts" ON storage.objects;
CREATE POLICY "Space members can delete transaction receipts"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'transaction-receipts'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND public.is_space_member(((storage.foldername(name))[1])::uuid)
  );
