-- FINAL-07.3 -- Targeted legacy RPC EXECUTE containment (owner-authorized, 12 functions only).
-- Source contract for every function below is REVOKE ALL FROM PUBLIC + GRANT EXECUTE TO service_role;
-- platform default privileges additionally granted anon/authenticated directly. This removes those grants.
-- Permissions only: no function bodies, tables, data, or default privileges are changed.

-- Section 1: write-capable RPCs
REVOKE EXECUTE ON FUNCTION public.behavior_profile_upsert_v1(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_apply_batch_v1(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_apply_daily_batch(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_apply_episode_batch(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.copy_screener_daily_volume_history_for_finalize_v1(uuid) FROM PUBLIC, anon, authenticated;

-- Section 2: internal read RPCs
REVOKE EXECUTE ON FUNCTION public.corporate_event_list_for_security_v1(uuid, timestamptz, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.event_reaction_link_list_for_episodes_v1(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_aggregate_for_security_v1(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_list_by_episodes_v1(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_list_candidates_v1(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_find_interrupted_backfill_job(date, date) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_rollout_backfilled_symbols(date, date, integer) FROM PUBLIC, anon, authenticated;

-- Preserve the legitimate caller role
GRANT EXECUTE ON FUNCTION public.behavior_profile_upsert_v1(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_apply_batch_v1(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_apply_daily_batch(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_apply_episode_batch(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.copy_screener_daily_volume_history_for_finalize_v1(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.corporate_event_list_for_security_v1(uuid, timestamptz, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.event_reaction_link_list_for_episodes_v1(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_aggregate_for_security_v1(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_list_by_episodes_v1(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_list_candidates_v1(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_find_interrupted_backfill_job(date, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_rollout_backfilled_symbols(date, date, integer) TO service_role;
