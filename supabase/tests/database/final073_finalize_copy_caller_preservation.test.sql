BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(4);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.finalize_screener_52w_baseline_publish_v1(uuid)',
    'EXECUTE'
  ),
  'service_role retains EXECUTE on finalize_screener_52w_baseline_publish_v1'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.copy_screener_daily_volume_history_for_finalize_v1(uuid)',
    'EXECUTE'
  ),
  'service_role retains EXECUTE on copy_screener_daily_volume_history_for_finalize_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.copy_screener_daily_volume_history_for_finalize_v1(uuid)',
    'EXECUTE'
  ),
  'anon cannot call copy helper directly after ledger 91'
);

SELECT ok(
  (
    SELECT position(
      'copy_screener_daily_volume_history_for_finalize_v1'
      IN pg_get_functiondef(
        'public.finalize_screener_52w_baseline_publish_v1(uuid)'::regprocedure
      )
    ) > 0
  ),
  'finalize body still references copy_screener_daily_volume_history_for_finalize_v1'
);

SELECT * FROM finish();
ROLLBACK;