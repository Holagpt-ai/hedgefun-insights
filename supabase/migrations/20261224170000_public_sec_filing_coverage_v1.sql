-- Public, read-only SEC filing coverage for homepage freshness copy.
-- Does not expose checkpoint anchors, pause reasons, or service-role state.
-- Prepared for Lovable Cloud apply only. Not executed from Cursor.

CREATE OR REPLACE FUNCTION public.public_sec_filing_coverage_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_paused boolean;
  v_latest date;
BEGIN
  SELECT s.ingestion_paused
    INTO v_paused
  FROM public.sec_edgar_sync_state s
  WHERE s.stream_key = 'issuer_direct_latest_filings';

  SELECT max(ce.event_date)
    INTO v_latest
  FROM public.catalyst_events ce
  WHERE ce.verification_state = 'provider_reported'
    AND ce.provider = 'sec_edgar';

  RETURN jsonb_build_object(
    'verified', v_paused IS NOT NULL,
    'ingestion_paused', v_paused,
    'latest_filing_date', v_latest
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.public_sec_filing_coverage_v1() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_sec_filing_coverage_v1() TO anon, authenticated;

COMMENT ON FUNCTION public.public_sec_filing_coverage_v1() IS
  'Public SEC filing freshness: verified pause flag and latest public SEC filing date. No checkpoint internals.';
