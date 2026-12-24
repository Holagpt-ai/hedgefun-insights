-- Reconcile and record the independently observed proposed checkpoint in one transaction.
CREATE FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v2(
  p_recovery_id text,
  p_lease_holder text,
  p_expected_revision bigint,
  p_fresh_anchors jsonb,
  p_observed_at timestamptz,
  p_head_updated_at timestamptz,
  p_write_authorized boolean,
  p_independent_boundary_reached boolean
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result text;
BEGIN
  IF p_independent_boundary_reached IS DISTINCT FROM true THEN
    RETURN 'denied';
  END IF;

  v_result := public.reconcile_sec_edgar_gap_checkpoint_v1(
    p_recovery_id, p_lease_holder, p_expected_revision, p_fresh_anchors,
    p_observed_at, p_head_updated_at, p_write_authorized
  );
  IF v_result IS DISTINCT FROM 'ok' THEN
    RETURN v_result;
  END IF;

  IF public.record_sec_edgar_gap_independent_validation_v1(
    'issuer_direct_latest_filings', p_expected_revision + 1, p_independent_boundary_reached
  ) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Prevalidated SEC checkpoint acceptance was rejected';
  END IF;
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v2(
  text, text, bigint, jsonb, timestamptz, timestamptz, boolean, boolean
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v2(
  text, text, bigint, jsonb, timestamptz, timestamptz, boolean, boolean
) TO service_role;

-- The legacy worker must fail closed if it is still serving during the rollout.
REVOKE EXECUTE ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(
  text, text, bigint, jsonb, timestamptz, timestamptz, boolean
) FROM service_role;
