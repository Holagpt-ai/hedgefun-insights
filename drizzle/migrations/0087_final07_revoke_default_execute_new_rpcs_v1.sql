-- FINAL-07 corrective: Lovable Cloud default privileges grant EXECUTE on new public functions
-- directly to anon and authenticated; REVOKE ... FROM PUBLIC in the approved artifacts does not remove them.
-- Restores the access intended by SQL A/B/C. Rollback: GRANT EXECUTE on the same signatures to the same roles.

REVOKE EXECUTE ON FUNCTION public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.newsletter_try_claim_delivery_v1(uuid, text, text, uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.newsletter_list_dispatch_candidates_v1(text, integer) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_upsert_v1(jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_revoke_v1(text, date) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_expire_stale_v1(date) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_list_active_v1(date, jsonb) FROM anon;