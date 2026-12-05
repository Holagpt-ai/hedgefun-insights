-- FINAL-07.1 — Harden behavior_profile_list_candidates_v1 (service_role bridge only).
-- Source always intended service_role-only; Lovable default privileges may grant anon/authenticated.
-- Production: verify effective ACL; apply when authorized (not a replay of ledger 89).

REVOKE EXECUTE ON FUNCTION public.behavior_profile_list_candidates_v1(uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.behavior_profile_list_candidates_v1(uuid, integer)
  TO service_role;