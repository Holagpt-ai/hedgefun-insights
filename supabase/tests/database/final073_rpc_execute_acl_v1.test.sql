BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(12);

-- Ledger 91 (20261206003500): twelve legacy internal RPCs — service_role only effective access.

SELECT ok(
  NOT has_function_privilege('anon', 'public.behavior_profile_upsert_v1(jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.behavior_profile_upsert_v1(jsonb)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.behavior_profile_upsert_v1(jsonb)', 'EXECUTE'),
  'behavior_profile_upsert_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.forward_outcome_apply_batch_v1(jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.forward_outcome_apply_batch_v1(jsonb)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.forward_outcome_apply_batch_v1(jsonb)', 'EXECUTE'),
  'forward_outcome_apply_batch_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.historical_apply_daily_batch(jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.historical_apply_daily_batch(jsonb)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.historical_apply_daily_batch(jsonb)', 'EXECUTE'),
  'historical_apply_daily_batch: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.historical_apply_episode_batch(jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.historical_apply_episode_batch(jsonb)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.historical_apply_episode_batch(jsonb)', 'EXECUTE'),
  'historical_apply_episode_batch: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.copy_screener_daily_volume_history_for_finalize_v1(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.copy_screener_daily_volume_history_for_finalize_v1(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.copy_screener_daily_volume_history_for_finalize_v1(uuid)', 'EXECUTE'),
  'copy_screener_daily_volume_history_for_finalize_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.corporate_event_list_for_security_v1(uuid, timestamptz, integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.corporate_event_list_for_security_v1(uuid, timestamptz, integer)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.corporate_event_list_for_security_v1(uuid, timestamptz, integer)', 'EXECUTE'),
  'corporate_event_list_for_security_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.event_reaction_link_list_for_episodes_v1(uuid[])', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.event_reaction_link_list_for_episodes_v1(uuid[])', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.event_reaction_link_list_for_episodes_v1(uuid[])', 'EXECUTE'),
  'event_reaction_link_list_for_episodes_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.forward_outcome_aggregate_for_security_v1(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.forward_outcome_aggregate_for_security_v1(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.forward_outcome_aggregate_for_security_v1(uuid)', 'EXECUTE'),
  'forward_outcome_aggregate_for_security_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.forward_outcome_list_by_episodes_v1(uuid[])', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.forward_outcome_list_by_episodes_v1(uuid[])', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.forward_outcome_list_by_episodes_v1(uuid[])', 'EXECUTE'),
  'forward_outcome_list_by_episodes_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.forward_outcome_list_candidates_v1(uuid, integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.forward_outcome_list_candidates_v1(uuid, integer)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.forward_outcome_list_candidates_v1(uuid, integer)', 'EXECUTE'),
  'forward_outcome_list_candidates_v1: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.historical_find_interrupted_backfill_job(date, date)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.historical_find_interrupted_backfill_job(date, date)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.historical_find_interrupted_backfill_job(date, date)', 'EXECUTE'),
  'historical_find_interrupted_backfill_job: service_role only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.historical_rollout_backfilled_symbols(date, date, integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.historical_rollout_backfilled_symbols(date, date, integer)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.historical_rollout_backfilled_symbols(date, date, integer)', 'EXECUTE'),
  'historical_rollout_backfilled_symbols: service_role only'
);

-- anon/authenticated denied implies no visitor/signed-in PostgREST path; PUBLIC grant absent when both deny.

SELECT * FROM finish();
ROLLBACK;