-- ISS-075. Private issuer-level SEC evidence. Does not edit applied R12 migrations.
-- Issuer-only filings are not catalyst rows and are not ticker attributions.

CREATE TABLE public.sec_edgar_issuer_filing_evidence (
  issuer_identity text PRIMARY KEY,
  recovery_id text,
  partition_date date,
  accession_number text NOT NULL,
  cik text NOT NULL,
  company_name text,
  form_type text NOT NULL,
  filing_date date,
  source_url text,
  attribution_reason text NOT NULL,
  candidate_securities jsonb NOT NULL,
  accepted_at timestamptz,
  publication_timestamp_status text NOT NULL,
  provenance jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT sec_edgar_issuer_filing_evidence_identity_chk
    CHECK (issuer_identity = 'sec:' || accession_number || ':issuer'),
  CONSTRAINT sec_edgar_issuer_filing_evidence_reason_chk
    CHECK (attribution_reason IN ('ISSUER_LEVEL_MULTI_TICKER', 'AMBIGUOUS_MULTI_CLASS')),
  CONSTRAINT sec_edgar_issuer_filing_evidence_publication_chk
    CHECK (publication_timestamp_status IN ('provider_accepted_at', 'unavailable')),
  CONSTRAINT sec_edgar_issuer_filing_evidence_candidates_chk
    CHECK (jsonb_typeof(candidate_securities) = 'array'),
  CONSTRAINT sec_edgar_issuer_filing_evidence_provenance_chk
    CHECK (jsonb_typeof(provenance) = 'object')
);

ALTER TABLE public.sec_edgar_issuer_filing_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sec_edgar_issuer_filing_evidence FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON TABLE public.sec_edgar_gap_recovery_insertions FROM service_role;
GRANT SELECT, INSERT ON TABLE public.sec_edgar_gap_recovery_insertions TO service_role;

CREATE OR REPLACE FUNCTION public.insert_sec_edgar_issuer_filing_evidence_v1(
  p_recovery_id text,
  p_lease_holder text,
  p_expected_revision bigint,
  p_source text,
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
  v_candidate jsonb;
BEGIN
  IF p_recovery_id IS DISTINCT FROM 'issuer_direct_oct26_dec03_v1' THEN
    RETURN NULL;
  END IF;
  IF p_source IS DISTINCT FROM 'gap_recovery' AND p_source IS DISTINCT FROM 'fresh_feed_bridge' THEN
    RETURN NULL;
  END IF;
  IF p_lease_holder IS NULL OR length(btrim(p_lease_holder)) = 0 THEN
    RETURN NULL;
  END IF;
  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) > 200 THEN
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
    IF COALESCE(v_item->>'issuer_identity', '') IS DISTINCT FROM 'sec:' || COALESCE(v_item->>'accession_number', '') || ':issuer'
       OR COALESCE(v_item->>'accession_number', '') = ''
       OR COALESCE(v_item->>'cik', '') = ''
       OR COALESCE(v_item->>'form_type', '') = ''
       OR COALESCE(v_item->>'attribution_reason', '') NOT IN ('ISSUER_LEVEL_MULTI_TICKER', 'AMBIGUOUS_MULTI_CLASS')
       OR COALESCE(v_item->>'publication_timestamp_status', '') NOT IN ('provider_accepted_at', 'unavailable')
       OR jsonb_typeof(v_item->'candidate_securities') IS DISTINCT FROM 'array'
       OR NULLIF(v_item->>'partition_date', '') IS NULL THEN
      RETURN NULL;
    END IF;
    IF (v_item->>'publication_timestamp_status' = 'provider_accepted_at') IS DISTINCT FROM (NULLIF(v_item->>'accepted_at', '') IS NOT NULL) THEN
      RETURN NULL;
    END IF;
    FOR v_candidate IN SELECT value FROM jsonb_array_elements(v_item->'candidate_securities')
    LOOP
      IF jsonb_typeof(v_candidate) IS DISTINCT FROM 'object'
         OR COALESCE(v_candidate->>'ticker', '') = ''
         OR COALESCE(v_candidate->>'verified_filing_target', '') IS DISTINCT FROM 'false' THEN
        RETURN NULL;
      END IF;
    END LOOP;
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    INSERT INTO public.sec_edgar_issuer_filing_evidence (
      issuer_identity, recovery_id, partition_date, accession_number, cik, company_name,
      form_type, filing_date, source_url, attribution_reason, candidate_securities,
      accepted_at, publication_timestamp_status, provenance
    ) VALUES (
      v_item->>'issuer_identity',
      p_recovery_id,
      (v_item->>'partition_date')::date,
      v_item->>'accession_number',
      v_item->>'cik',
      NULLIF(v_item->>'company_name', ''),
      v_item->>'form_type',
      NULLIF(v_item->>'filing_date', '')::date,
      NULLIF(v_item->>'source_url', ''),
      v_item->>'attribution_reason',
      (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'ticker', candidate->>'ticker',
          'exchange', NULLIF(candidate->>'exchange', ''),
          'verified_filing_target', false
        )), '[]'::jsonb)
        FROM jsonb_array_elements(v_item->'candidate_securities') AS candidate
      ),
      NULLIF(v_item->>'accepted_at', '')::timestamptz,
      v_item->>'publication_timestamp_status',
      jsonb_build_object('source', p_source, 'recovery_id', p_recovery_id)
    )
    ON CONFLICT (issuer_identity) DO UPDATE
    SET recovery_id = EXCLUDED.recovery_id,
        partition_date = EXCLUDED.partition_date,
        provenance = EXCLUDED.provenance
    WHERE sec_edgar_issuer_filing_evidence.recovery_id IS NULL
      AND COALESCE(sec_edgar_issuer_filing_evidence.provenance->>'source', '') = 'sec_ingestion';
    GET DIAGNOSTICS v_one = ROW_COUNT;
    v_inserted := v_inserted + v_one;
  END LOOP;
  RETURN v_inserted;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.insert_sec_edgar_stream_issuer_evidence_v1(
  p_rows jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_inserted integer := 0;
  v_one integer;
  v_candidate jsonb;
BEGIN
  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) > 200 THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.sec_edgar_sync_state
    WHERE stream_key = 'issuer_direct_latest_filings'
  ) THEN
    RETURN NULL;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    IF COALESCE(v_item->>'issuer_identity', '') IS DISTINCT FROM 'sec:' || COALESCE(v_item->>'accession_number', '') || ':issuer'
       OR COALESCE(v_item->>'accession_number', '') = ''
       OR COALESCE(v_item->>'cik', '') = ''
       OR COALESCE(v_item->>'form_type', '') = ''
       OR COALESCE(v_item->>'attribution_reason', '') NOT IN ('ISSUER_LEVEL_MULTI_TICKER', 'AMBIGUOUS_MULTI_CLASS')
       OR COALESCE(v_item->>'publication_timestamp_status', '') NOT IN ('provider_accepted_at', 'unavailable')
       OR jsonb_typeof(v_item->'candidate_securities') IS DISTINCT FROM 'array' THEN
      RETURN NULL;
    END IF;
    IF (v_item->>'publication_timestamp_status' = 'provider_accepted_at') IS DISTINCT FROM (NULLIF(v_item->>'accepted_at', '') IS NOT NULL) THEN
      RETURN NULL;
    END IF;
    FOR v_candidate IN SELECT value FROM jsonb_array_elements(v_item->'candidate_securities')
    LOOP
      IF jsonb_typeof(v_candidate) IS DISTINCT FROM 'object'
         OR COALESCE(v_candidate->>'ticker', '') = ''
         OR COALESCE(v_candidate->>'verified_filing_target', '') IS DISTINCT FROM 'false' THEN
        RETURN NULL;
      END IF;
    END LOOP;
  END LOOP;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    INSERT INTO public.sec_edgar_issuer_filing_evidence (
      issuer_identity, recovery_id, partition_date, accession_number, cik, company_name,
      form_type, filing_date, source_url, attribution_reason, candidate_securities,
      accepted_at, publication_timestamp_status, provenance
    ) VALUES (
      v_item->>'issuer_identity',
      NULL,
      NULL,
      v_item->>'accession_number',
      v_item->>'cik',
      NULLIF(v_item->>'company_name', ''),
      v_item->>'form_type',
      NULLIF(v_item->>'filing_date', '')::date,
      NULLIF(v_item->>'source_url', ''),
      v_item->>'attribution_reason',
      (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'ticker', candidate->>'ticker',
          'exchange', NULLIF(candidate->>'exchange', ''),
          'verified_filing_target', false
        )), '[]'::jsonb)
        FROM jsonb_array_elements(v_item->'candidate_securities') AS candidate
      ),
      NULLIF(v_item->>'accepted_at', '')::timestamptz,
      v_item->>'publication_timestamp_status',
      jsonb_build_object('source', 'sec_ingestion')
    )
    ON CONFLICT (issuer_identity) DO NOTHING;
    GET DIAGNOSTICS v_one = ROW_COUNT;
    v_inserted := v_inserted + v_one;
  END LOOP;
  RETURN v_inserted;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.sec_edgar_issuer_evidence_present_v1(
  p_identities text[]
)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
  IF p_identities IS NULL OR cardinality(p_identities) > 500 THEN
    RETURN NULL;
  END IF;
  RETURN ARRAY(
    SELECT evidence.issuer_identity
    FROM public.sec_edgar_issuer_filing_evidence AS evidence
    WHERE evidence.issuer_identity = ANY(p_identities)
  );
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
  v_issuer_expected integer;
  v_issuer_rows integer;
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

  IF p_outcome ? 'issuer_evidence_expected' THEN
    IF COALESCE(p_outcome->>'issuer_evidence_expected', '') !~ '^[0-9]+$' THEN
      RETURN false;
    END IF;
    v_issuer_expected := (p_outcome->>'issuer_evidence_expected')::integer;
    SELECT count(*)::integer INTO v_issuer_rows
    FROM public.sec_edgar_issuer_filing_evidence
    WHERE recovery_id = p_recovery_id
      AND partition_date = p_partition_date
      AND COALESCE(provenance->>'source', '') = 'gap_recovery';
    IF v_issuer_rows IS DISTINCT FROM v_issuer_expected THEN
      RETURN false;
    END IF;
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
      ) || CASE
        WHEN p_outcome ? 'issuer_evidence_expected'
        THEN jsonb_build_object('issuer_evidence_persisted', v_issuer_rows)
        ELSE '{}'::jsonb
      END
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

REVOKE ALL ON FUNCTION public.insert_sec_edgar_issuer_filing_evidence_v1(text, text, bigint, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.insert_sec_edgar_stream_issuer_evidence_v1(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sec_edgar_issuer_evidence_present_v1(text[]) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.insert_sec_edgar_issuer_filing_evidence_v1(text, text, bigint, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.insert_sec_edgar_stream_issuer_evidence_v1(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.sec_edgar_issuer_evidence_present_v1(text[]) TO service_role;
