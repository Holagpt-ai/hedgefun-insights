-- ISS-076. Verified issuer + conflicting verified security evidence -> private issuer evidence (not partition block).
-- Joint-filer rows: issuer identity includes CIK so one co-filer cannot satisfy another on the same accession.

CREATE OR REPLACE FUNCTION public.sec_edgar_issuer_identity_key(p_accession text, p_cik text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 'sec:' || btrim(COALESCE(p_accession, '')) || ':'
    || lpad(NULLIF(regexp_replace(btrim(COALESCE(p_cik, '')), '[^0-9]', '', 'g'), ''), 10, '0')
    || ':issuer';
$$;

ALTER TABLE public.sec_edgar_issuer_filing_evidence
  DROP CONSTRAINT sec_edgar_issuer_filing_evidence_identity_chk;

UPDATE public.sec_edgar_issuer_filing_evidence
SET issuer_identity = public.sec_edgar_issuer_identity_key(accession_number, cik)
WHERE issuer_identity IS DISTINCT FROM public.sec_edgar_issuer_identity_key(accession_number, cik);

ALTER TABLE public.sec_edgar_issuer_filing_evidence
  ADD CONSTRAINT sec_edgar_issuer_filing_evidence_identity_chk
    CHECK (issuer_identity = public.sec_edgar_issuer_identity_key(accession_number, cik));

REVOKE ALL ON FUNCTION public.sec_edgar_issuer_identity_key(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sec_edgar_issuer_identity_key(text, text) FROM anon, authenticated, service_role;

ALTER TABLE public.sec_edgar_issuer_filing_evidence
  DROP CONSTRAINT sec_edgar_issuer_filing_evidence_reason_chk;

ALTER TABLE public.sec_edgar_issuer_filing_evidence
  ADD CONSTRAINT sec_edgar_issuer_filing_evidence_reason_chk
    CHECK (attribution_reason IN (
      'ISSUER_LEVEL_MULTI_TICKER',
      'AMBIGUOUS_MULTI_CLASS',
      'NO_ELIGIBLE_TICKER'
    ));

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
    IF COALESCE(v_item->>'issuer_identity', '') IS DISTINCT FROM public.sec_edgar_issuer_identity_key(
         COALESCE(v_item->>'accession_number', ''),
         COALESCE(v_item->>'cik', '')
       )
       OR COALESCE(v_item->>'accession_number', '') = ''
       OR COALESCE(v_item->>'cik', '') = ''
       OR COALESCE(v_item->>'form_type', '') = ''
       OR COALESCE(v_item->>'attribution_reason', '') NOT IN (
         'ISSUER_LEVEL_MULTI_TICKER', 'AMBIGUOUS_MULTI_CLASS', 'NO_ELIGIBLE_TICKER'
       )
       OR COALESCE(v_item->>'publication_timestamp_status', '') NOT IN ('provider_accepted_at', 'unavailable')
       OR jsonb_typeof(v_item->'candidate_securities') IS DISTINCT FROM 'array'
       OR NULLIF(v_item->>'partition_date', '') IS NULL THEN
      RETURN NULL;
    END IF;
    IF (v_item->>'publication_timestamp_status' = 'provider_accepted_at') IS DISTINCT FROM (NULLIF(v_item->>'accepted_at', '') IS NOT NULL) THEN
      RETURN NULL;
    END IF;
    IF (COALESCE(v_item->>'attribution_reason', '') = 'NO_ELIGIBLE_TICKER')
       IS DISTINCT FROM (NULLIF(btrim(v_item->>'unverified_security_symbol'), '') IS NOT NULL) THEN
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
        || CASE
          WHEN NULLIF(btrim(v_item->>'unverified_security_symbol'), '') IS NOT NULL
          THEN jsonb_build_object(
            'unverified_security_symbol', upper(btrim(v_item->>'unverified_security_symbol'))
          )
          ELSE '{}'::jsonb
        END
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
    IF COALESCE(v_item->>'issuer_identity', '') IS DISTINCT FROM public.sec_edgar_issuer_identity_key(
         COALESCE(v_item->>'accession_number', ''),
         COALESCE(v_item->>'cik', '')
       )
       OR COALESCE(v_item->>'accession_number', '') = ''
       OR COALESCE(v_item->>'cik', '') = ''
       OR COALESCE(v_item->>'form_type', '') = ''
       OR COALESCE(v_item->>'attribution_reason', '') NOT IN (
         'ISSUER_LEVEL_MULTI_TICKER', 'AMBIGUOUS_MULTI_CLASS', 'NO_ELIGIBLE_TICKER'
       )
       OR COALESCE(v_item->>'publication_timestamp_status', '') NOT IN ('provider_accepted_at', 'unavailable')
       OR jsonb_typeof(v_item->'candidate_securities') IS DISTINCT FROM 'array' THEN
      RETURN NULL;
    END IF;
    IF (v_item->>'publication_timestamp_status' = 'provider_accepted_at') IS DISTINCT FROM (NULLIF(v_item->>'accepted_at', '') IS NOT NULL) THEN
      RETURN NULL;
    END IF;
    IF (COALESCE(v_item->>'attribution_reason', '') = 'NO_ELIGIBLE_TICKER')
       IS DISTINCT FROM (NULLIF(btrim(v_item->>'unverified_security_symbol'), '') IS NOT NULL) THEN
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
        || CASE
          WHEN NULLIF(btrim(v_item->>'unverified_security_symbol'), '') IS NOT NULL
          THEN jsonb_build_object(
            'unverified_security_symbol', upper(btrim(v_item->>'unverified_security_symbol'))
          )
          ELSE '{}'::jsonb
        END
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