BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan(7);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'historical_rollout_symbols_completed_at_target'
  ),
  'historical_rollout_symbols_completed_at_target exists'
);

SELECT ok(
  (
    SELECT p.prosecdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'historical_rollout_symbols_completed_at_target'
      AND pg_get_function_identity_arguments(p.oid) = 'p_target_session date, p_limit integer, p_offset integer'
  ),
  'target-session eligibility RPC remains SECURITY DEFINER'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.historical_rollout_symbols_completed_at_target(date, integer, integer)',
    'EXECUTE'
  ),
  'anon cannot EXECUTE target-session eligibility RPC'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.historical_rollout_symbols_completed_at_target(date, integer, integer)',
    'EXECUTE'
  ),
  'authenticated cannot EXECUTE target-session eligibility RPC'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.historical_rollout_symbols_completed_at_target(date, integer, integer)',
    'EXECUTE'
  ),
  'service_role can EXECUTE target-session eligibility RPC'
);

SELECT ok(
  has_function_privilege(
    'anon',
    'public.historical_rollout_symbols_current_through(date, date)',
    'EXECUTE'
  ) IS NOT TRUE,
  'legacy current_through RPC not granted to anon (unchanged surface)'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.historical_rollout_symbols_current_through(date, date)',
    'EXECUTE'
  ),
  'legacy current_through RPC remains service_role callable'
);

SELECT * FROM finish();
ROLLBACK;