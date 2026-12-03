-- H.2: clear failure streak when operator resumes SEC EDGAR ingestion (avoid immediate re-pause).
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
BEGIN
  IF p_stream_key IS DISTINCT FROM 'issuer_direct_latest_filings' THEN
    RAISE EXCEPTION 'invalid sec edgar stream key';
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

REVOKE ALL ON FUNCTION public.resume_sec_edgar_ingestion_v1(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resume_sec_edgar_ingestion_v1(text) TO service_role;
