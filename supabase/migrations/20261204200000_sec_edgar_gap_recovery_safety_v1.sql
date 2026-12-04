-- H.3 — gap recovery reconciliation metadata + atomic lease RPC.

ALTER TABLE public.sec_edgar_gap_recovery_state
  ADD COLUMN IF NOT EXISTS historical_anchor_accessions jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS reconciliation_status text NOT NULL DEFAULT 'unreconciled'
    CHECK (reconciliation_status IN ('unreconciled', 'reconciled')),
  ADD COLUMN IF NOT EXISTS fresh_anchor_accessions jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS reconciled_at timestamptz NULL;

COMMENT ON COLUMN public.sec_edgar_gap_recovery_state.historical_anchor_accessions IS
  'Checkpoint anchors preserved as gap evidence; not reused as post-recovery feed anchors.';
COMMENT ON COLUMN public.sec_edgar_gap_recovery_state.fresh_anchor_accessions IS
  'Latest Filings page-0 anchors established at reconcile_checkpoint.';

CREATE OR REPLACE FUNCTION public.try_acquire_sec_edgar_gap_recovery_lease_v1(
  p_recovery_id text,
  p_holder_id text,
  p_ttl_seconds integer DEFAULT 120
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_ttl integer := GREATEST(30, LEAST(COALESCE(p_ttl_seconds, 120), 900));
  v_row public.sec_edgar_gap_recovery_state%ROWTYPE;
BEGIN
  IF p_recovery_id IS NULL OR length(btrim(p_recovery_id)) = 0 THEN
    RAISE EXCEPTION 'recovery_id required';
  END IF;
  IF p_holder_id IS NULL OR length(btrim(p_holder_id)) = 0 THEN
    RAISE EXCEPTION 'holder_id required';
  END IF;

  SELECT * INTO v_row
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = p_recovery_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_row.lease_holder IS NOT NULL
    AND v_row.lease_expires_at IS NOT NULL
    AND v_row.lease_expires_at > v_now
    AND v_row.lease_holder IS DISTINCT FROM p_holder_id THEN
    RETURN false;
  END IF;

  UPDATE public.sec_edgar_gap_recovery_state
  SET lease_holder = p_holder_id,
      lease_expires_at = v_now + make_interval(secs => v_ttl),
      updated_at = v_now
  WHERE recovery_id = p_recovery_id;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_sec_edgar_gap_recovery_lease_v1(
  p_recovery_id text,
  p_holder_id text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.sec_edgar_gap_recovery_state
  SET lease_holder = NULL,
      lease_expires_at = NULL,
      updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_holder_id;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.try_acquire_sec_edgar_gap_recovery_lease_v1(text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_sec_edgar_gap_recovery_lease_v1(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_acquire_sec_edgar_gap_recovery_lease_v1(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_sec_edgar_gap_recovery_lease_v1(text, text) TO service_role;