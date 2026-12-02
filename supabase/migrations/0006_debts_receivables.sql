-- ============================================================================
-- SakuRuang Migration 0006: Pencatatan Utang & Piutang (Debts & Receivables)
-- Jalankan SQL ini di Supabase SQL Editor untuk mengaktifkan fitur Utang & Piutang.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.debts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id uuid NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('payable', 'receivable')),
  person_name text NOT NULL,
  title text NOT NULL,
  total_amount bigint NOT NULL CHECK (total_amount > 0),
  paid_amount bigint NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_date date NULL,
  note text NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'partial', 'settled')),
  settled_at timestamptz NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_debts_space_status
  ON public.debts(space_id, status, due_date);

ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Debts access for space members" ON public.debts;
CREATE POLICY "Debts access for space members"
  ON public.debts FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));
