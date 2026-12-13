-- R12 operational closeout. The applied migration 20261212220000 stays unchanged.
-- Ledger rows bind recovery insertions to the recovery identity and partition.
-- A later ordinary pause validates the current checkpoint without erasing initial R12 acceptance.

ALTER TABLE public.sec_edgar_gap_recovery_state
  ADD COLUMN IF NOT EXISTS recovery_acceptance jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.sec_edgar_gap_recovery_insertions (
  recovery_id text NOT NULL,
  partition_date date NOT NULL,
  dedupe_key text NOT NULL,
  inserted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (recovery_id, dedupe_key)
);

ALTER TABLE public.sec_edgar_gap_recovery_insertions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sec_edgar_gap_recovery_insertions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.sec_edgar_gap_recovery_insertions TO service_role;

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
  v_partition date;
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
       OR NULLIF(item->>'recovery_partition_date', '') IS NULL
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
    v_partition := (v_item->>'recovery_partition_date')::date;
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
    IF v_one = 1 THEN
      INSERT INTO public.sec_edgar_gap_recovery_insertions (recovery_id, partition_date, dedupe_key)
      VALUES (p_recovery_id, v_partition, v_item->>'dedupe_key')
      ON CONFLICT (recovery_id, dedupe_key) DO NOTHING;
    END IF;
    v_inserted := v_inserted + v_one;
  END LOOP;
  RETURN v_inserted;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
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
  v_ledger integer := 0;
  v_accounted_rows integer;
  v_this_invocation integer;
  v_earlier_recovery integer;
  v_present_before integer;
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

  SELECT count(*)::integer INTO v_ledger
  FROM public.sec_edgar_gap_recovery_insertions
  WHERE recovery_id = p_recovery_id AND partition_date = p_partition_date;
  IF v_status = 'no_index' AND v_ledger <> 0 THEN
    RETURN false;
  END IF;
  IF v_ledger > 0 AND (v_ledger > p_expected_eligible OR v_ledger < p_newly_inserted) THEN
    RETURN false;
  END IF;
  IF v_ledger > 0 THEN
    v_this_invocation := p_newly_inserted;
    v_earlier_recovery := v_ledger - p_newly_inserted;
    v_present_before := p_expected_eligible - v_ledger;
    v_accounted_rows := v_ledger;
  ELSE
    v_this_invocation := p_newly_inserted;
    v_earlier_recovery := 0;
    v_present_before := p_already_present;
    v_accounted_rows := p_newly_inserted;
  END IF;
  IF v_this_invocation + v_earlier_recovery + v_present_before IS DISTINCT FROM p_expected_eligible
     OR v_this_invocation + v_earlier_recovery IS DISTINCT FROM v_accounted_rows THEN
    RETURN false;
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
      v_date, COALESCE(p_outcome, '{}'::jsonb) || jsonb_build_object(
        'rows_inserted', v_accounted_rows,
        'rows_inserted_this_invocation', v_this_invocation,
        'rows_inserted_earlier_recovery', v_earlier_recovery,
        'rows_present_before_recovery', v_present_before,
        'rows_already_present', v_present_before,
        'eligible_expected', p_expected_eligible,
        'status', v_status
      )
    ),
    rows_inserted = rows_inserted + v_accounted_rows,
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
  v_recovery public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_current bigint;
  v_paused boolean;
  v_paused_at timestamptz;
  v_recorded timestamptz;
  v_missing integer;
  v_updated integer;
BEGIN
  IF p_stream_key IS DISTINCT FROM 'issuer_direct_latest_filings' OR p_boundary_reached IS DISTINCT FROM true THEN
    RETURN false;
  END IF;
  SELECT revision, ingestion_paused, ingestion_paused_at
    INTO v_current, v_paused, v_paused_at
  FROM public.sec_edgar_sync_state
  WHERE stream_key = p_stream_key
    AND revision IS NOT NULL
    AND anchor_observed_at IS NOT NULL
    AND last_success_at IS NOT NULL
    AND jsonb_typeof(anchor_accessions) = 'array'
    AND jsonb_array_length(anchor_accessions) BETWEEN 1 AND 100
  FOR UPDATE;
  v_recorded := clock_timestamp();
  IF v_current IS NULL OR v_current IS DISTINCT FROM p_revision
     OR v_paused IS DISTINCT FROM true OR v_paused_at IS NULL OR v_recorded < v_paused_at THEN
    RETURN false;
  END IF;
  SELECT * INTO v_recovery
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = 'issuer_direct_oct26_dec03_v1'
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_recovery.reconciliation_status IS DISTINCT FROM 'reconciled'
     OR v_recovery.status IS DISTINCT FROM 'completed'
     OR COALESCE(v_recovery.bridge_evidence->>'status', '') IS DISTINCT FROM 'complete'
     OR jsonb_array_length(COALESCE(v_recovery.anchors_missing, '[]'::jsonb)) > 0 THEN
    RETURN false;
  END IF;
  SELECT count(*) INTO v_missing
  FROM generate_series(v_recovery.coverage_start, v_recovery.coverage_end, interval '1 day') AS gs
  WHERE NOT (v_recovery.partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')));
  IF v_missing <> 0 THEN
    RETURN false;
  END IF;

  IF COALESCE(v_recovery.recovery_acceptance->>'ok', '') IS DISTINCT FROM 'true' THEN
    IF v_recovery.canonical_checkpoint_revision IS DISTINCT FROM p_revision THEN
      RETURN false;
    END IF;
    UPDATE public.sec_edgar_gap_recovery_state
    SET recovery_acceptance = jsonb_build_object(
          'ok', true,
          'kind', 'initial_r12',
          'revision', p_revision,
          'recorded_at', clock_timestamp()
        ),
        independent_validation = jsonb_build_object(
          'ok', true,
          'revision', p_revision,
          'boundary_reached', true,
          'recorded_at', v_recorded,
          'pause_started_at', v_paused_at
        ),
        updated_at = v_recorded
    WHERE recovery_id = 'issuer_direct_oct26_dec03_v1'
      AND EXISTS (
        SELECT 1 FROM public.sec_edgar_sync_state
        WHERE stream_key = p_stream_key
          AND revision = v_current
          AND ingestion_paused IS TRUE
          AND ingestion_paused_at = v_paused_at
      );
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated = 1;
  END IF;

  IF (v_recovery.recovery_acceptance->>'revision')::bigint IS DISTINCT FROM v_recovery.canonical_checkpoint_revision THEN
    RETURN false;
  END IF;
  IF p_revision < v_recovery.canonical_checkpoint_revision THEN
    RETURN false;
  END IF;
  UPDATE public.sec_edgar_gap_recovery_state
  SET independent_validation = jsonb_build_object(
        'ok', true,
        'revision', p_revision,
        'boundary_reached', true,
        'recorded_at', v_recorded,
        'pause_started_at', v_paused_at
      ),
      updated_at = v_recorded
  WHERE recovery_id = 'issuer_direct_oct26_dec03_v1'
    AND EXISTS (
      SELECT 1 FROM public.sec_edgar_sync_state
      WHERE stream_key = p_stream_key
        AND revision = v_current
        AND ingestion_paused IS TRUE
        AND ingestion_paused_at = v_paused_at
    );
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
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
  v_now timestamptz := clock_timestamp();
  v_recovery public.sec_edgar_gap_recovery_state%ROWTYPE;
  v_revision bigint;
  v_paused boolean;
  v_paused_at timestamptz;
  v_missing integer;
  v_updated integer;
BEGIN
  IF p_stream_key IS DISTINCT FROM 'issuer_direct_latest_filings' THEN
    RAISE EXCEPTION 'invalid sec edgar stream key';
  END IF;
  SELECT revision, ingestion_paused, ingestion_paused_at
    INTO v_revision, v_paused, v_paused_at
  FROM public.sec_edgar_sync_state
  WHERE stream_key = p_stream_key
    AND revision IS NOT NULL
    AND anchor_observed_at IS NOT NULL
    AND last_success_at IS NOT NULL
    AND jsonb_typeof(anchor_accessions) = 'array'
    AND jsonb_array_length(anchor_accessions) BETWEEN 1 AND 100
  FOR UPDATE;
  IF v_revision IS NULL THEN
    RETURN false;
  END IF;
  SELECT * INTO v_recovery
  FROM public.sec_edgar_gap_recovery_state
  WHERE recovery_id = 'issuer_direct_oct26_dec03_v1'
  FOR UPDATE;
  IF FOUND THEN
    IF v_recovery.reconciliation_status IS DISTINCT FROM 'reconciled'
       OR v_recovery.status IS DISTINCT FROM 'completed'
       OR COALESCE(v_recovery.bridge_evidence->>'status', '') IS DISTINCT FROM 'complete'
       OR jsonb_array_length(COALESCE(v_recovery.anchors_missing, '[]'::jsonb)) > 0 THEN
      RETURN false;
    END IF;
    SELECT count(*) INTO v_missing
    FROM generate_series(v_recovery.coverage_start, v_recovery.coverage_end, interval '1 day') AS gs
    WHERE NOT (v_recovery.partitions_completed @> to_jsonb(to_char(gs::date, 'YYYY-MM-DD')));
    IF v_missing <> 0 THEN
      RETURN false;
    END IF;
    IF COALESCE(v_recovery.recovery_acceptance->>'ok', '') = 'true'
       AND (v_recovery.recovery_acceptance->>'revision')::bigint IS DISTINCT FROM v_recovery.canonical_checkpoint_revision THEN
      RETURN false;
    END IF;
    IF v_paused IS DISTINCT FROM true OR v_paused_at IS NULL THEN
      RETURN false;
    END IF;
    IF COALESCE(v_recovery.independent_validation->>'ok', '') IS DISTINCT FROM 'true'
       OR (v_recovery.independent_validation->>'revision')::bigint IS DISTINCT FROM v_revision
       OR (v_recovery.independent_validation->>'pause_started_at')::timestamptz IS DISTINCT FROM v_paused_at
       OR (v_recovery.independent_validation->>'recorded_at')::timestamptz < v_paused_at THEN
      RETURN false;
    END IF;
  END IF;
  UPDATE public.sec_edgar_sync_state
  SET ingestion_paused = false,
      ingestion_pause_reason = NULL,
      consecutive_failures = 0,
      updated_at = v_now
  WHERE stream_key = p_stream_key
    AND revision = v_revision
    AND anchor_observed_at IS NOT NULL
    AND last_success_at IS NOT NULL
    AND (
      NOT EXISTS (
        SELECT 1 FROM public.sec_edgar_gap_recovery_state
        WHERE recovery_id = 'issuer_direct_oct26_dec03_v1'
      )
      OR (
        ingestion_paused IS TRUE
        AND ingestion_paused_at = v_paused_at
      )
    );
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.insert_sec_edgar_gap_recovery_filings_v1(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_sec_edgar_gap_partition_outcome_v1(text, text, date, integer, integer, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_sec_edgar_gap_independent_validation_v1(text, bigint, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resume_sec_edgar_ingestion_v1(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.insert_sec_edgar_gap_recovery_filings_v1(text, text, bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_sec_edgar_gap_partition_outcome_v1(text, text, date, integer, integer, integer, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_sec_edgar_gap_independent_validation_v1(text, bigint, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.resume_sec_edgar_ingestion_v1(text) TO service_role;
