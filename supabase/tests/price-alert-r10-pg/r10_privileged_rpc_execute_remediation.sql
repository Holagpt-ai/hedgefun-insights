-- Idempotent privileged RPC EXECUTE remediation (must stay aligned with migration 20261212153000).
-- Used by ACL regression tests after simulating Lovable direct grants.

REVOKE ALL ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.check_user_price_alert_triggers_unique_index_v1() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) TO service_role;

GRANT EXECUTE ON FUNCTION public.check_user_price_alert_triggers_unique_index_v1() TO service_role;

REVOKE ALL ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_waitlist_withdraw_v1(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.community_waitlist_withdraw_all_for_user_v1(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_waitlist_withdraw_v1(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.community_waitlist_withdraw_all_for_user_v1(uuid) TO service_role;