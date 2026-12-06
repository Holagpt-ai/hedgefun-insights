-- FINAL-07.1 — Canonical mirror of production ledger 89 (already applied in Lovable Cloud).
-- Context: Lovable Cloud grants EXECUTE on new functions directly to anon and authenticated.
-- REVOKE ... FROM PUBLIC alone does not remove those role grants (see FINAL-07 deployment report).
-- Idempotent: safe on fresh databases and on production where ledger 89 already ran.

REVOKE EXECUTE ON FUNCTION public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.newsletter_try_claim_delivery_v1(uuid, text, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.newsletter_try_claim_delivery_v1(uuid, text, text, uuid)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.newsletter_list_dispatch_candidates_v1(text, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.newsletter_list_dispatch_candidates_v1(text, integer)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_upsert_v1(jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.penny_continuation_handoff_upsert_v1(jsonb)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_revoke_v1(text, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.penny_continuation_handoff_revoke_v1(text, date)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_expire_stale_v1(date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.penny_continuation_handoff_expire_stale_v1(date)
  TO service_role;

REVOKE EXECUTE ON FUNCTION public.penny_continuation_handoff_list_active_v1(date, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.penny_continuation_handoff_list_active_v1(date, jsonb)
  TO authenticated, service_role;