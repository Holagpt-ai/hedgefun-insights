-- Run in Lovable immediately after applying 20261212153000 (read-only catalog checks).

SELECT has_function_privilege(
  'anon',
  'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
  'EXECUTE'
) AS anon_execute_apply,
has_function_privilege(
  'authenticated',
  'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
  'EXECUTE'
) AS authenticated_execute_apply,
has_function_privilege(
  'service_role',
  'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
  'EXECUTE'
) AS service_role_execute_apply,
has_function_privilege('anon', 'public.check_user_price_alert_triggers_unique_index_v1()', 'EXECUTE')
  AS anon_execute_preflight,
has_function_privilege('authenticated', 'public.community_waitlist_enroll_v1(text, uuid, text, text)', 'EXECUTE')
  AS authenticated_execute_community_enroll;

-- Expected after corrected migration: anon_execute_apply = false, authenticated_execute_apply = false,
-- service_role_execute_apply = true, anon_execute_preflight = false, authenticated_execute_community_enroll = false.