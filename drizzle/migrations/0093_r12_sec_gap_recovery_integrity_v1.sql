-- R12 closeout: coverage extension, lease-fenced partition commit, bridge-bound
-- reconciliation, and resume gated on independent validation.
-- Does not reset issuer_direct_oct26_dec03_v1. Unapplied until owner approval (ledger 94 -> 95).

ALTER TABLE public.sec_edgar_gap_recovery_state
  ADD COLUMN IF NOT EXISTS bridge_evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS independent_validation jsonb NOT NULL DEFAULT '{}'::jsonb;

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
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN false;
  END IF;
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 THEN
    RETURN false;
  END IF;
  IF COALESCE(p_payload->>'status', 'running') NOT IN ('running', 'failed', 'paused') THEN
    RETURN false;
  END IF;

  -- Generic persistence cannot move coverage, anchors, revision, reconciliation, or completed outcomes.
  UPDATE public.sec_edgar_gap_recovery_state
  SET
    status = p_payload->>'status',
    last_error = p_payload->>'last_error',
    updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > now()
    AND reconciliation_status IS DISTINCT FROM 'reconciled';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.extend_sec_edgar_gap_recovery_coverage_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_new_coverage_end date,
  p_expected_revision bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_missing date;
  v_finalized date := ((clock_timestamp() AT TIME ZONE 'UTC')::date - 1);
BEGIN
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN false;
  END IF;
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 OR p_new_coverage_end IS NULL THEN
    RETURN false;
  END IF;
  SELECT * INTO v_row
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = p_recovery_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_row.lease_holder IS NULL
     OR v_row.lease_expires_at IS NULL
     OR v_row.lease_expires_at <= clock_timestamp()
     OR v_row.lease_holder IS DISTINCT FROM p_lease_holder THEN
    RETURN false;
  END IF;
  IF v_row.reconciliation_status = 'reconciled' THEN
    RETURN false;
  END IF;
  IF p_new_coverage_end <= v_row.coverage_end THEN
    RETURN false;
  END IF;
  IF p_new_coverage_end > v_finalized THEN
    RETURN false;
  END IF;
  IF v_row.canonical_checkpoint_revision IS DISTINCT FROM p_expected_revision THEN
    RETURN false;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.sec_edgar_sync_state
    WHERE stream_key = 'issuer_direct_latest_filings'
      AND ingestion_paused IS TRUE
  ) THEN
    RETURN false;
  END IF;

  SELECT gs::date INTO v_missing
  FROM generate_series(v_row.coverage_start, p_new_coverage_end, interval '1 day') AS gs
  WHERE NOT (v_row.partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')))
  ORDER BY gs
  LIMIT 1;

  UPDATE public.sec_edgar_gap_recovery_state
  SET
    coverage_end = p_new_coverage_end,
    next_partition_date = COALESCE(v_missing, next_partition_date),
    status = CASE WHEN v_missing IS NULL THEN status ELSE 'running' END,
    updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > clock_timestamp();
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.commit_sec_edgar_gap_partition_outcome_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_partition_date date,
  p_newly_inserted integer,
  p_already_present integer,
  p_expected_eligible integer,
  p_outcome jsonb,
  p_anchors_accounted jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_date text;
  v_status text;
  v_next date;
  v_accounted jsonb;
  v_missing jsonb;
BEGIN
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN false;
  END IF;
  IF p_newly_inserted IS NULL OR p_already_present IS NULL OR p_expected_eligible IS NULL
     OR p_newly_inserted < 0 OR p_already_present < 0 OR p_expected_eligible < 0 THEN
    RETURN false;
  END IF;
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 THEN
    RETURN false;
  END IF;
  IF COALESCE(p_outcome->>'status', '') NOT IN ('completed', 'no_index') THEN
    RETURN false;
  END IF;
  IF p_outcome->>'status' = 'no_index'
     AND (p_newly_inserted <> 0 OR p_already_present <> 0 OR p_expected_eligible <> 0) THEN
    RETURN false;
  END IF;
  IF p_outcome->>'status' = 'completed'
     AND p_newly_inserted + p_already_present IS DISTINCT FROM p_expected_eligible THEN
    RETURN false;
  END IF;
  SELECT * INTO v_row
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = p_recovery_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_row.lease_holder IS NULL
     OR v_row.lease_expires_at IS NULL
     OR v_row.lease_expires_at <= clock_timestamp()
     OR v_row.lease_holder IS DISTINCT FROM p_lease_holder THEN
    RETURN false;
  END IF;
  IF v_row.reconciliation_status = 'reconciled' THEN
    RETURN false;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.sec_edgar_sync_state
    WHERE stream_key = 'issuer_direct_latest_filings'
      AND ingestion_paused IS TRUE
      AND revision = v_row.canonical_checkpoint_revision
  ) THEN
    RETURN false;
  END IF;
  v_status := p_outcome->>'status';
  v_date := to_char(p_partition_date, 'YYYY-MM-DD');
  IF p_partition_date < v_row.coverage_start OR p_partition_date > v_row.coverage_end THEN
    RETURN false;
  END IF;

  IF jsonb_array_length(COALESCE(v_row.historical_anchor_accessions, '[]'::jsonb)) > 0
     AND EXISTS (
       SELECT 1
       FROM jsonb_array_elements_text(COALESCE(p_anchors_accounted, '[]'::jsonb)) AS accounted(elem)
       WHERE NOT (v_row.historical_anchor_accessions @> to_jsonb(elem))
     ) THEN
    RETURN false;
  END IF;

  IF v_row.partitions_completed @> to_jsonb(v_date) THEN
    RETURN true;
  END IF;

  SELECT gs::date INTO v_next
  FROM generate_series(v_row.coverage_start, v_row.coverage_end, interval '1 day') AS gs
  WHERE NOT (v_row.partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')))
  ORDER BY gs
  LIMIT 1;
  IF v_next IS DISTINCT FROM p_partition_date THEN
    RETURN false;
  END IF;

  SELECT COALESCE(jsonb_agg(elem ORDER BY elem), '[]'::jsonb)
    INTO v_accounted
  FROM (
    SELECT jsonb_array_elements_text(COALESCE(v_row.anchors_recovered, '[]'::jsonb)) AS elem
    UNION
    SELECT accounted.elem
    FROM jsonb_array_elements_text(COALESCE(p_anchors_accounted, '[]'::jsonb)) AS accounted(elem)
    WHERE v_row.historical_anchor_accessions @> to_jsonb(accounted.elem)
    UNION
    SELECT historical.elem
    FROM jsonb_array_elements_text(COALESCE(v_row.historical_anchor_accessions, '[]'::jsonb)) AS historical(elem)
    WHERE EXISTS (
      SELECT 1 FROM public.catalyst_events AS filing
      WHERE filing.provider = 'sec_edgar' AND filing.provider_article_id = historical.elem
    )
  ) AS accounted_anchors;
  SELECT COALESCE(jsonb_agg(historical.elem ORDER BY historical.elem), '[]'::jsonb)
    INTO v_missing
  FROM jsonb_array_elements_text(COALESCE(v_row.historical_anchor_accessions, '[]'::jsonb)) AS historical(elem)
  WHERE NOT (v_accounted @> to_jsonb(historical.elem));

  UPDATE public.sec_edgar_gap_recovery_state
  SET
    partitions_completed = partitions_completed || to_jsonb(v_date),
    partition_outcomes = partition_outcomes || jsonb_build_object(
      v_date, COALESCE(p_outcome, '{}'::jsonb) || jsonb_build_object('rows_inserted', p_newly_inserted, 'status', v_status)
    ),
    rows_inserted = rows_inserted + p_newly_inserted,
    anchors_recovered = v_accounted,
    anchors_missing = v_missing,
    next_partition_date = (
      SELECT COALESCE(MIN(gs::date), p_partition_date)
      FROM generate_series(coverage_start, coverage_end, interval '1 day') AS gs
      WHERE gs::date <> p_partition_date
        AND NOT (partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')))
    ),
    status = CASE
      WHEN NOT EXISTS (
        SELECT 1
        FROM generate_series(coverage_start, coverage_end, interval '1 day') AS gs
        WHERE gs::date <> p_partition_date
          AND NOT (partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')))
      ) THEN 'completed' ELSE 'running' END,
    updated_at = clock_timestamp()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > clock_timestamp();
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_sec_edgar_gap_bridge_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_evidence jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN false;
  END IF;
  IF COALESCE(p_evidence->>'status', '') IS DISTINCT FROM 'complete' THEN
    RETURN false;
  END IF;
  IF COALESCE(p_evidence->>'boundary_accession', '') = '' THEN
    RETURN false;
  END IF;
  UPDATE public.sec_edgar_gap_recovery_state
  SET bridge_evidence = p_evidence, updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > now()
    AND reconciliation_status IS DISTINCT FROM 'reconciled'
    AND canonical_checkpoint_revision = (p_evidence->>'expected_revision')::bigint
    AND coverage_end = (p_evidence->>'coverage_end')::date;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_sec_edgar_gap_independent_validation_v1(
  p_stream_key text,
  p_revision bigint,
  p_boundary_reached boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF p_stream_key IS DISTINCT FROM 'issuer_direct_latest_filings' OR p_boundary_reached IS DISTINCT FROM true THEN
    RETURN false;
  END IF;
  UPDATE public.sec_edgar_gap_recovery_state AS g
  SET independent_validation = jsonb_build_object(
    'ok', true,
    'revision', p_revision,
    'boundary_reached', true,
    'recorded_at', now()
  )
  FROM public.sec_edgar_sync_state AS s
  WHERE g.recovery_id = 'issuer_direct_oct26_dec03_v1'
    AND g.reconciliation_status = 'reconciled'
    AND s.stream_key = p_stream_key
    AND s.revision = p_revision
    AND g.canonical_checkpoint_revision = p_revision;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_expected_revision bigint,
  p_fresh_anchors jsonb,
  p_observed_at timestamptz,
  p_head_updated_at timestamptz,
  p_write_authorized boolean
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recovery public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_missing integer;
  v_anchor_accounted jsonb;
  v_anchor_missing jsonb;
BEGIN
  IF p_write_authorized IS DISTINCT FROM true THEN
    RETURN 'denied';
  END IF;
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN 'denied';
  END IF;
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 THEN
    RETURN 'conflict';
  END IF;
  IF jsonb_typeof(p_fresh_anchors) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_fresh_anchors) < 1
     OR jsonb_array_length(p_fresh_anchors) > 100 THEN
    RETURN 'denied';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements_text(p_fresh_anchors) AS anchor(elem)
    WHERE elem !~ '^[0-9]{10}-[0-9]{2}-[0-9]{6}$'
  ) THEN
    RETURN 'denied';
  END IF;

  SELECT * INTO v_recovery
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = p_recovery_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'conflict';
  END IF;
  IF v_recovery.lease_holder IS NULL
     OR v_recovery.lease_expires_at IS NULL
     OR v_recovery.lease_expires_at <= clock_timestamp()
     OR v_recovery.lease_holder IS DISTINCT FROM p_lease_holder THEN
    RETURN 'conflict';
  END IF;
  IF v_recovery.reconciliation_status = 'reconciled' THEN
    RETURN 'conflict';
  END IF;
  IF v_recovery.canonical_checkpoint_revision IS DISTINCT FROM p_expected_revision THEN
    RETURN 'conflict';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.sec_edgar_sync_state
    WHERE stream_key = 'issuer_direct_latest_filings'
      AND ingestion_paused IS TRUE
      AND revision = p_expected_revision
  ) THEN
    RETURN 'conflict';
  END IF;

  SELECT count(*) INTO v_missing
  FROM generate_series(v_recovery.coverage_start, v_recovery.coverage_end, interval '1 day') AS gs
  WHERE NOT (v_recovery.partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')));
  IF v_missing <> 0 OR v_recovery.status IS DISTINCT FROM 'completed' THEN
    RETURN 'conflict';
  END IF;
  IF COALESCE(v_recovery.bridge_evidence->>'status', '') IS DISTINCT FROM 'complete'
     OR (v_recovery.bridge_evidence->>'expected_revision')::bigint IS DISTINCT FROM p_expected_revision
     OR (v_recovery.bridge_evidence->>'coverage_end')::date IS DISTINCT FROM v_recovery.coverage_end
     OR COALESCE(v_recovery.bridge_evidence->>'boundary_accession', '') = '' THEN
    RETURN 'conflict';
  END IF;
  SELECT COALESCE(jsonb_agg(elem ORDER BY elem), '[]'::jsonb)
    INTO v_anchor_accounted
  FROM (
    SELECT jsonb_array_elements_text(COALESCE(v_recovery.anchors_recovered, '[]'::jsonb)) AS elem
    UNION
    SELECT historical.elem
    FROM jsonb_array_elements_text(COALESCE(v_recovery.historical_anchor_accessions, '[]'::jsonb)) AS historical(elem)
    WHERE EXISTS (
      SELECT 1 FROM public.catalyst_events AS filing
      WHERE filing.provider = 'sec_edgar' AND filing.provider_article_id = historical.elem
    )
  ) AS accounted_anchors;
  SELECT COALESCE(jsonb_agg(historical.elem ORDER BY historical.elem), '[]'::jsonb)
    INTO v_anchor_missing
  FROM jsonb_array_elements_text(COALESCE(v_recovery.historical_anchor_accessions, '[]'::jsonb)) AS historical(elem)
  WHERE NOT (v_anchor_accounted @> to_jsonb(historical.elem));
  UPDATE public.sec_edgar_gap_recovery_state
  SET anchors_recovered = v_anchor_accounted,
      anchors_missing = v_anchor_missing,
      updated_at = clock_timestamp()
  WHERE recovery_id = p_recovery_id
    AND lease_holder = p_lease_holder
    AND lease_expires_at > clock_timestamp();
  IF jsonb_array_length(v_anchor_missing) > 0 THEN
    RETURN 'conflict';
  END IF;

  UPDATE public.sec_edgar_sync_state
  SET anchor_accessions = p_fresh_anchors,
      head_updated_at = p_head_updated_at,
      anchor_observed_at = p_observed_at,
      revision = revision + 1,
      updated_at = clock_timestamp()
  WHERE stream_key = 'issuer_direct_latest_filings'
    AND revision = p_expected_revision
    AND ingestion_paused IS TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sec checkpoint reconcile missed expected revision';
  END IF;

  UPDATE public.sec_edgar_gap_recovery_state
  SET reconciliation_status = 'reconciled',
      fresh_anchor_accessions = p_fresh_anchors,
      anchors_missing = '[]'::jsonb,
      canonical_checkpoint_revision = p_expected_revision + 1,
      reconciled_at = now(),
      bridge_evidence = bridge_evidence || jsonb_build_object('bound_revision', p_expected_revision),
      updated_at = now()
  WHERE recovery_id = p_recovery_id
    AND reconciliation_status IS DISTINCT FROM 'reconciled';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sec recovery reconcile missed row';
  END IF;

  RETURN 'ok';
EXCEPTION
  WHEN OTHERS THEN
    RETURN 'error';
END;
$$;

CREATE OR REPLACE FUNCTION public.resume_sec_edgar_ingestion_v1(
  p_stream_key text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_recovery public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_revision bigint;
BEGIN
  IF p_stream_key IS DISTINCT FROM 'issuer_direct_latest_filings' THEN
    RAISE EXCEPTION 'invalid sec edgar stream key';
  END IF;
  SELECT revision INTO v_revision
  FROM public.sec_edgar_sync_state
  WHERE stream_key = p_stream_key;
  SELECT * INTO v_recovery
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = 'issuer_direct_oct26_dec03_v1';
  IF FOUND THEN
    IF v_recovery.reconciliation_status IS DISTINCT FROM 'reconciled'
       OR v_recovery.status IS DISTINCT FROM 'completed'
       OR COALESCE(v_recovery.independent_validation->>'ok', '') IS DISTINCT FROM 'true'
       OR (v_recovery.independent_validation->>'revision')::bigint IS DISTINCT FROM v_revision
       OR COALESCE(v_recovery.bridge_evidence->>'status', '') IS DISTINCT FROM 'complete'
       OR jsonb_array_length(COALESCE(v_recovery.anchors_missing, '[]'::jsonb)) > 0 THEN
      RETURN false;
    END IF;
    IF EXISTS (
      SELECT 1
      FROM generate_series(v_recovery.coverage_start, v_recovery.coverage_end, interval '1 day') AS gs
      WHERE NOT (v_recovery.partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')))
    ) THEN
      RETURN false;
    END IF;
  END IF;
  UPDATE public.sec_edgar_sync_state
  SET ingestion_paused = false,
      ingestion_pause_reason = NULL,
      consecutive_failures = 0,
      updated_at = v_now
  WHERE stream_key = p_stream_key;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.insert_sec_edgar_gap_recovery_filings_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_expected_revision bigint,
  p_rows jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_item jsonb;
  v_inserted integer := 0;
  v_one integer;
BEGIN
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN NULL;
  END IF;
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 THEN
    RETURN NULL;
  END IF;
  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) > 200 THEN
    RETURN NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_rows) AS item
    WHERE COALESCE(item->>'provider', '') IS DISTINCT FROM 'sec_edgar'
       OR COALESCE(item->>'dedupe_key', '') = ''
  ) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_row
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = p_recovery_id
  FOR UPDATE;
  IF NOT FOUND
     OR v_row.lease_holder IS NULL
     OR v_row.lease_expires_at IS NULL
     OR v_row.lease_expires_at <= clock_timestamp()
     OR v_row.lease_holder IS DISTINCT FROM p_lease_holder
     OR v_row.canonical_checkpoint_revision IS DISTINCT FROM p_expected_revision
     OR v_row.reconciliation_status = 'reconciled' THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.sec_edgar_sync_state
    WHERE stream_key = 'issuer_direct_latest_filings'
      AND ingestion_paused IS TRUE
      AND revision = p_expected_revision
  ) THEN
    RETURN NULL;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    INSERT INTO public.catalyst_events (
      dedupe_key, symbol, company_name, event_type, verification_state,
      event_date, event_time, time_of_day, title, description, source_name,
      source_url, provider, provider_article_id, related_symbols, facts, published_at
    ) VALUES (
      v_item->>'dedupe_key',
      v_item->>'symbol',
      v_item->>'company_name',
      v_item->>'event_type',
      COALESCE(v_item->>'verification_state', 'provider_reported'),
      NULLIF(v_item->>'event_date', '')::date,
      NULLIF(v_item->>'event_time', '')::timestamptz,
      NULLIF(v_item->>'time_of_day', ''),
      v_item->>'title',
      v_item->>'description',
      v_item->>'source_name',
      v_item->>'source_url',
      'sec_edgar',
      v_item->>'provider_article_id',
      COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_item->'related_symbols', '[]'::jsonb))),
        '{}'::text[]
      ),
      COALESCE(v_item->'facts', '{}'::jsonb),
      NULLIF(v_item->>'published_at', '')::timestamptz
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
    GET DIAGNOSTICS v_one = ROW_COUNT;
    v_inserted := v_inserted + v_one;
  END LOOP;
  RETURN v_inserted;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.extend_sec_edgar_gap_recovery_coverage_v1(text, text, date, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_sec_edgar_gap_partition_outcome_v1(text, text, date, integer, integer, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.insert_sec_edgar_gap_recovery_filings_v1(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_sec_edgar_gap_bridge_v1(text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_sec_edgar_gap_independent_validation_v1(text, bigint, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resume_sec_edgar_ingestion_v1(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.extend_sec_edgar_gap_recovery_coverage_v1(text, text, date, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_sec_edgar_gap_partition_outcome_v1(text, text, date, integer, integer, integer, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.insert_sec_edgar_gap_recovery_filings_v1(text, text, bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_sec_edgar_gap_bridge_v1(text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_sec_edgar_gap_independent_validation_v1(text, bigint, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.resume_sec_edgar_ingestion_v1(text) TO service_role;
