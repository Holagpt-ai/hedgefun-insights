# FINAL-07 — Reported RPC access (bounded classification)

**Updated:** 2026-12-06 (FINAL-07.4 closeout)

## Ledger 91 — twelve internal RPCs

**Classification:** service-role-only bridge/runner RPCs. **Contained** in production (ledger **91**). Canonical mirror on `main`: `20261206003500_final073_legacy_rpc_execute_containment_v1.sql`.

## Ledger 90

`behavior_profile_list_candidates_v1(uuid, integer)` — service-role-only. Production ledger **90** applied.

## Remaining four (FINAL-07.4 review — no additional SQL)

| Function | Classification | Action |
| --- | --- | --- |
| `public_catalyst_calendar_range_v1(date, date, integer, integer)` | **Intentionally public read** | Preserve `GRANT EXECUTE TO anon, authenticated` |
| `has_role(uuid, app_role)` | **RLS authorization helper** (SECURITY DEFINER). Used in admin/ops policies; authenticated callers need EXECUTE for policy evaluation. Not a product feature RPC. | **No revoke** — no concrete unnecessary privilege established |
| `archive_radar_carryover_snapshot()` | **Trigger function** (radar carryover tables). Invoked by `EXECUTE FUNCTION` triggers, not PostgREST visitor API. Source intended `service_role`; platform grants do not create a separate visitor API surface. | **No revoke** in FINAL-07.4 |
| `trigger_watchlist_analysis()` | **Trigger function** (watchlist analysis pipeline). Same trigger semantics as above. | **No revoke** in FINAL-07.4 |

Regression: `supabase/tests/database/final074_reported_inventory_helpers_acl_v1.test.sql`.

## MCP

**ISS-058 OPEN** — Zod 4 bundle in git; Lovable MCP runtime not deployed without full publish.