-- Historical eligibility V2: target-session lookup via session_date index (Batch 2D perf).
-- Preserves historical_rollout_symbols_current_through for legacy callers.

CREATE OR REPLACE FUNCTION public.historical_rollout_symbols_completed_at_target(
  p_target_session date,
  p_limit integer DEFAULT 5000,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(symbol text, latest_session date, session_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.current_symbol AS symbol,
    h.session_date AS latest_session,
    1::integer AS session_count
  FROM public.security_daily_history h
  INNER JOIN public.securities s ON s.security_id = h.security_id
  WHERE h.session_date = p_target_session
  ORDER BY s.current_symbol ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 5000), 5000))
  OFFSET GREATEST(0, COALESCE(p_offset, 0));
$$;

REVOKE ALL ON FUNCTION public.historical_rollout_symbols_completed_at_target(date, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.historical_rollout_symbols_completed_at_target(date, integer, integer) FROM anon;
REVOKE ALL ON FUNCTION public.historical_rollout_symbols_completed_at_target(date, integer, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.historical_rollout_symbols_completed_at_target(date, integer, integer) TO service_role;

COMMENT ON FUNCTION public.historical_rollout_symbols_completed_at_target(date, integer, integer) IS
  'Catch-up completed symbols at a single target session (index-friendly). Paginated for bridge callers.';