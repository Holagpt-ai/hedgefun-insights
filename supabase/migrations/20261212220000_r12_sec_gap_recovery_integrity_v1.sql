-- R12: lease-fenced recovery persistence and atomic checkpoint reconciliation.
-- Does not reset issuer_direct_oct26_dec03_v1. Ledger 94 -> 95 when owner applies.

CREATE OR REPLACE FUNCTION public.apply_sec_edgar_gap_recovery_state_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_payload jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 THEN
    RETURN false;
  END IF;

  UPDATE public.sec_edgar_gap_recovery_state
  SET
    coverage_end = COALESCE((p_payload->>'coverage_end')::date, coverage_end),
    next_partition_date = COALESCE((p_payload->>'next_partition_date')::date, next_partition_date),
    status = COALESCE(p_payload->>'status', status),
    canonical_checkpoint_revision = COALESCE((p_payload->>'canonical_checkpoint_revision')::bigint, canonical_checkpoint_revision),
    historical_anchor_accessions = COALESCE(p_payload->'historical_anchor_accessions', historical_anchor_accessions),
    required_anchor_accessions = COALESCE(p_payload->'required_anchor_accessions', required_anchor_accessions),
    anchors_recovered = COALESCE(p_payload->'anchors_recovered', anchors_recovered),
    anchors_missing = COALESCE(p_payload->'anchors_missing', anchors_missing),
    partitions_completed = COALESCE(p_payload->'partitions_completed', partitions_completed),
    partition_outcomes = COALESCE(p_payload->'partition_outcomes', partition_outcomes),
    rows_inserted = COALESCE((p_payload->>'rows_inserted')::integer, rows_inserted),
    last_error = p_payload->>'last_error',
    reconciliation_status = COALESCE(p_payload->>'reconciliation_status', reconciliation_status),
    fresh_anchor_accessions = COALESCE(p_payload->'fresh_anchor_accessions', fresh_anchor_accessions),
    reconciled_at = CASE
      WHEN p_payload ? 'reconciled_at' AND p_payload->>'reconciled_at' IS NOT NULL
        THEN (p_payload->>'reconciled_at')::timestamptz
      ELSE reconciled_at
    END,
    updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at IS NOT NULL
    AND lease_expires_at > now()
    AND coverage_end >= COALESCE((p_payload->>'coverage_end')::date, coverage_end);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.extend_sec_edgar_gap_recovery_coverage_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_new_coverage_end date
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.sec_edgar_gap_recovery_state
  SET coverage_end = p_new_coverage_end, updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > now()
    AND reconciliation_status = 'unreconciled'
    AND p_new_coverage_end > coverage_end;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_expected_revision bigint,
  p_fresh_anchors jsonb,
  p_anchor_observed_at timestamptz,
  p_head_updated_at timestamptz,
  p_write_authorized boolean
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_sync_updated integer;
BEGIN
  IF p_write_authorized IS NOT TRUE THEN
    RETURN 'denied';
  END IF;

  SELECT * INTO v_row
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = p_recovery_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'error';
  END IF;

  IF v_row.lease_holder IS DISTINCT FROM p_lease_holder
    OR v_row.lease_expires_at IS NULL
    OR v_row.lease_expires_at <= now()
    OR v_row.reconciliation_status = 'reconciled'
    OR v_row.status <> 'completed'
    OR v_row.canonical_checkpoint_revision IS DISTINCT FROM p_expected_revision
  THEN
    RETURN 'conflict';
  END IF;

  UPDATE public.sec_edgar_sync_state
  SET
    anchor_accessions = p_fresh_anchors,
    revision = p_expected_revision + 1,
    anchor_observed_at = p_anchor_observed_at,
    head_updated_at = p_head_updated_at,
    updated_at = p_anchor_observed_at
  WHERE stream_key = v_row.stream_key
    AND revision = p_expected_revision;

  GET DIAGNOSTICS v_sync_updated = ROW_COUNT;
  IF v_sync_updated <> 1 THEN
    RAISE EXCEPTION 'checkpoint_cas_failed';
  END IF;

  UPDATE public.sec_edgar_gap_recovery_state
  SET
    reconciliation_status = 'reconciled',
    fresh_anchor_accessions = p_fresh_anchors,
    reconciled_at = p_anchor_observed_at,
    updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > now();

  GET DIAGNOSTICS v_sync_updated = ROW_COUNT;
  IF v_sync_updated <> 1 THEN
    RAISE EXCEPTION 'recovery_reconcile_failed';
  END IF;

  RETURN 'ok';
EXCEPTION
  WHEN OTHERS THEN
    RETURN 'error';
END;
$$;

REVOKE ALL ON FUNCTION public.apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.extend_sec_edgar_gap_recovery_coverage_v1(text, text, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.extend_sec_edgar_gap_recovery_coverage_v1(text, text, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean) TO service_role;
