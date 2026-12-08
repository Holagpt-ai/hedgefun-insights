# Restricted RPC — EXECUTE grant authoring (FINAL-07.1)

When adding a **restricted** `SECURITY DEFINER` function in `supabase/migrations/`:

1. `REVOKE ALL` / `REVOKE EXECUTE` from **`PUBLIC`, `anon`, and `authenticated`** (Lovable Cloud grants the latter two directly; `PUBLIC` alone is insufficient).
2. `GRANT EXECUTE` only to the intended roles (`service_role` and/or `authenticated` for read-only inbox/calendar RPCs).
3. Add or extend `supabase/tests/database/*_acl*.test.sql` with `has_function_privilege` checks for **anon**, **authenticated**, and **service_role**.
4. Run `supabase/tests/database/final07_lovable_default_execute_remediation.test.sql` (and `final073_lovable_default_execute_remediation.test.sql` for jsonb-style RPCs) when introducing a new restricted RPC.
5. After batch internal-RPC containment, ledger **91** pattern lists twelve functions in `20261206003500_final073_legacy_rpc_execute_containment_v1.sql`; mirror effective ACL in `final073_rpc_execute_acl_v1.test.sql`.

**Intentionally public** RPCs (e.g. `public_catalyst_calendar_range_v1`) must keep explicit `GRANT EXECUTE TO anon, authenticated` and documented product justification.