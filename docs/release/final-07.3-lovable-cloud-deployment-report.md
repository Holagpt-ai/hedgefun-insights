# FINAL-07.3 — Targeted legacy RPC security containment (Lovable Cloud execution)

**Executed:** December 6, 2026, ~00:35–00:37 UTC. **Editor:** `334676b354169f3f7e22bc11994cd10c3d39828b` (= approved integration, clean worktree; main `044d9332` is an ancestor).
**Verdict: PASS.** Scope: permissions on the 12 listed RPCs only.

## 1. Functions corrected (12)

All 12 corrected. Matrix columns: anon / authenticated / service_role / PUBLIC (effective EXECUTE, `has_function_privilege`).

| Function (`public.`) | Kind | Before | After |
| --- | --- | --- | --- |
| `behavior_profile_upsert_v1(jsonb)` | write | yes / yes / yes / no | **no / no / yes / no** |
| `forward_outcome_apply_batch_v1(jsonb)` | write | yes / yes / yes / no | **no / no / yes / no** |
| `historical_apply_daily_batch(jsonb)` | write | yes / yes / yes / no | **no / no / yes / no** |
| `historical_apply_episode_batch(jsonb)` | write | yes / yes / yes / no | **no / no / yes / no** |
| `copy_screener_daily_volume_history_for_finalize_v1(uuid)` | write | yes / yes / yes / no | **no / no / yes / no** |
| `corporate_event_list_for_security_v1(uuid, timestamptz, integer)` | read | yes / yes / yes / no | **no / no / yes / no** |
| `event_reaction_link_list_for_episodes_v1(uuid[])` | read | yes / yes / yes / no | **no / no / yes / no** |
| `forward_outcome_aggregate_for_security_v1(uuid)` | read | yes / yes / yes / no | **no / no / yes / no** |
| `forward_outcome_list_by_episodes_v1(uuid[])` | read | yes / yes / yes / no | **no / no / yes / no** |
| `forward_outcome_list_candidates_v1(uuid, integer)` | read | yes / yes / yes / no | **no / no / yes / no** |
| `historical_find_interrupted_backfill_job(date, date)` | read | yes / yes / yes / no | **no / no / yes / no** |
| `historical_rollout_backfilled_symbols(date, date, integer)` | read | yes / yes / yes / no | **no / no / yes / no** |

Function bodies unchanged: `md5(pg_get_functiondef)` identical before and after for all 12.

## 2. Classification evidence (why service-role-only)

- **Source contract:** each of the 12 is created with `REVOKE ALL ... FROM PUBLIC` + `GRANT EXECUTE ... TO service_role` in its origin migration (`20260918213000`, `20260922160000`, `20260922180000`, `20260922210000`, `20260922240000`). The anon/authenticated access came only from platform default grants.
- **Callers (repo search):** `radar-worker-bridge` handlers (client built with the service key); `_shared/repeat-movers/enrich-comparable-episodes.ts` (imported only by the bridge); Node runners under `scripts/` and `src/lib/persistence|security-intelligence|behavior-profile|historical-backfill` (service key via `supabase-server.ts`, or direct `postgres` connection). No browser code calls any of the 12.
- **Catalog:** no RLS policy, view, trigger or cron job references any of the 12. One function body does: `finalize_screener_52w_baseline_publish_v1(uuid)` calls `copy_screener_daily_volume_history_for_finalize_v1`; it is SECURITY DEFINER owned by the same owner (owner execute retained), itself service_role-only, so the call path is unaffected.
- **Legitimate non-service callers found:** none. No exception preserved because none exists.

## 3. Executed SQL

- **File:** `supabase/migrations/20261206003500_final073_legacy_rpc_execute_containment_v1.sql` (managed copy `drizzle/migrations/0089_final073_legacy_rpc_execute_containment_v1.sql`, byte-identical, 3,063 bytes, LF, ASCII, final newline present).
- **SHA-256:** `2a9519dd09bc73cf957c419d1d05dd6f6fe9c0104c1cd3fb0cff41f081d0d488` (equals the hash stored in the ledger row).
- **Git blob SHA-1:** `6b1a86ab713c5117b3fffe504b9c6c687ed6231a`
- **Ledger:** 90 → **91** (one row, applied once, one transaction).

```sql
-- FINAL-07.3 -- Targeted legacy RPC EXECUTE containment (owner-authorized, 12 functions only).
-- Source contract for every function below is REVOKE ALL FROM PUBLIC + GRANT EXECUTE TO service_role;
-- platform default privileges additionally granted anon/authenticated directly. This removes those grants.
-- Permissions only: no function bodies, tables, data, or default privileges are changed.

-- Section 1: write-capable RPCs
REVOKE EXECUTE ON FUNCTION public.behavior_profile_upsert_v1(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_apply_batch_v1(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_apply_daily_batch(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_apply_episode_batch(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.copy_screener_daily_volume_history_for_finalize_v1(uuid) FROM PUBLIC, anon, authenticated;

-- Section 2: internal read RPCs
REVOKE EXECUTE ON FUNCTION public.corporate_event_list_for_security_v1(uuid, timestamptz, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.event_reaction_link_list_for_episodes_v1(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_aggregate_for_security_v1(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_list_by_episodes_v1(uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.forward_outcome_list_candidates_v1(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_find_interrupted_backfill_job(date, date) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.historical_rollout_backfilled_symbols(date, date, integer) FROM PUBLIC, anon, authenticated;

-- Preserve the legitimate caller role
GRANT EXECUTE ON FUNCTION public.behavior_profile_upsert_v1(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_apply_batch_v1(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_apply_daily_batch(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_apply_episode_batch(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.copy_screener_daily_volume_history_for_finalize_v1(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.corporate_event_list_for_security_v1(uuid, timestamptz, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.event_reaction_link_list_for_episodes_v1(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_aggregate_for_security_v1(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_list_by_episodes_v1(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.forward_outcome_list_candidates_v1(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_find_interrupted_backfill_job(date, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.historical_rollout_backfilled_symbols(date, date, integer) TO service_role;
```

Executor note: the managed executor repeated its standing notice about 14 old journal entries it skips (0008–0039 markers/reloads). Nothing was replayed or resubmitted.

## 4. Intentionally unchanged

| Function | anon / authenticated / service_role / PUBLIC (before = after) | Classification for Cursor |
| --- | --- | --- |
| `public_catalyst_calendar_range_v1(date, date, integer, integer)` | yes / yes / yes / no | Public read RPC (visitor calendar) |
| `has_role(uuid, app_role)` | yes / yes / yes / yes | RLS helper |
| `archive_radar_carryover_snapshot()` | yes / yes / yes / no | Trigger function |
| `trigger_watchlist_analysis()` | yes / yes / yes / yes | Trigger function |

Definition hashes unchanged; 3 trigger bindings present; 398 public policies present. Not invoked.

## 5. Earlier corrections intact

- Ledger 89 (seven RPCs): anon denied on all; authenticated allowed only on `penny_continuation_handoff_list_active_v1`; service_role allowed. Unchanged.
- Ledger 90 `behavior_profile_list_candidates_v1`: anon/authenticated denied, service_role allowed. Unchanged.
- `behavior_profile_list_stale_v1`: service_role only. Unchanged.

## 6. Unresolved classifications

None among the 12. Of the 17-function inventory in the FINAL-07.2 report, 13 are now service-role-only and 4 remain reachable by design (section 4); whether the two trigger functions and `has_role` should keep direct visitor EXECUTE is a Cursor decision, not changed here.

## 7. Incident status (unchanged)

Newsletter RPC: temporary unauthorized executability confirmed; seven subscriber records potentially exposed; contained by ledger 89; extraction unverified; incident-window logs unavailable. Not resolved. Log investigation not repeated (no other retained source).
Additional note: the five write RPCs were visitor-executable from their creation (Sept 2026) until this change. Whether they were called by an unauthorized party in that period was not examined here and is not established either way.

## 8. Protected state

Observed after the change (read-only catalog): 35 scheduled jobs, fingerprint `15e19a7f4f542eac4dea335d2bddd042` identical to before; 1,147 behavior profiles; 7 newsletter subscribers.
Not touched and not re-inspected in this assignment: Edge Functions (no deploy; bridge, scanner, mcp), Fly, frontend publish, secrets, activation gates, SEC recovery state, historical campaign. No RPC was executed, no data read through the affected RPCs, no email sent.

## 9. Rollback (not executed)

```sql
GRANT EXECUTE ON FUNCTION public.behavior_profile_upsert_v1(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.forward_outcome_apply_batch_v1(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.historical_apply_daily_batch(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.historical_apply_episode_batch(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.copy_screener_daily_volume_history_for_finalize_v1(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.corporate_event_list_for_security_v1(uuid, timestamptz, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.event_reaction_link_list_for_episodes_v1(uuid[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.forward_outcome_aggregate_for_security_v1(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.forward_outcome_list_by_episodes_v1(uuid[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.forward_outcome_list_candidates_v1(uuid, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.historical_find_interrupted_backfill_job(date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.historical_rollout_backfilled_symbols(date, date, integer) TO anon, authenticated;
```
