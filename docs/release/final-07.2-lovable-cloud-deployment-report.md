# FINAL-07.2 — Targeted production deployment and security closeout (Lovable Cloud execution)

**Executed:** 2026-12-06 00:28–00:32 UTC. **Verdict: PASS (operations) — incident review INCONCLUSIVE for extraction.**

## 1. Editor SHA

`db2510da1dcedba90d32dfe7bdd8e3a87804bd6e` — identical to the approved integration SHA, clean worktree before execution. Main `044d9332` is an ancestor; `supabase/` differs from main only in `sync-screener-data/handler_test.ts` (not deployed). No merge, no change to the synchronization controller.

Blob parity (read from HEAD): contract `d6835047…`, consumer `c34c191c…`, SQL 231400 `3f6e1a2a…`, SQL 231600 `9daffb2f…` — all match.

Fingerprint note: the two SHA-256 values labelled "(LF)" in the assignment are reproduced only by the CRLF form without a final line ending (`8d76d3f3…`, `e857e365…`). The LF repository files hash to `42fb4126…` and `f64051cd…`. Same file content; the label is inaccurate.

## 2. Incident evidence, 2026-12-05 23:01–23:06 UTC

**Log coverage: none.** The log store reachable from Lovable Cloud returned entries no older than about ten minutes for every source (API gateway, database, data API, functions) when queried at 00:29 UTC; the incident window returned zero rows. No log for the window could be preserved or reviewed from here.

**Unauthorized invocation:** no evidence for or against. Function call counting is off in the database (`track_functions = none`).

**Unauthorized mutation: none found.** The only tables the four writing functions can change — Penny handoffs, newsletter delivery recipients — hold 0 rows and show 0 inserts, 0 updates, 0 deletes in database statistics. Newsletter editions 0 rows. Subscribers: 7 rows, 0 inserts/updates/deletes recorded.

**Unauthorized extraction: cannot be ruled out.** `newsletter_list_dispatch_candidates_v1` (returns subscriber emails) was callable for about two minutes and `behavior_profile_list_stale_v1` for about three. A read leaves no trace in table contents. Table scan counters exist but include this project's own verification queries and cannot be attributed.

**Limitations:** no request logs for the window; no function-call statistics; mutation finding rests on row counts and cumulative statistics, not on a log. No subscriber email, token or personal data was read into this report or into Git.

## 3. Legacy visitor-executable SECURITY DEFINER inventory (catalog, before the correction)

17 functions in `public`. Effective EXECUTE for all 17: anon **yes**, authenticated **yes**, service_role **yes**. None contains a role or caller check in its body. PUBLIC grant only where marked.

| Signature | Kind | PUBLIC grant |
| --- | --- | --- |
| `archive_radar_carryover_snapshot()` | trigger | no |
| `behavior_profile_list_candidates_v1(uuid, integer)` | read | no |
| `behavior_profile_upsert_v1(jsonb)` | **write** | no |
| `copy_screener_daily_volume_history_for_finalize_v1(uuid)` | **write** | no |
| `corporate_event_list_for_security_v1(uuid, timestamptz, integer)` | read | no |
| `event_reaction_link_list_for_episodes_v1(uuid[])` | read | no |
| `forward_outcome_aggregate_for_security_v1(uuid)` | read | no |
| `forward_outcome_apply_batch_v1(jsonb)` | **write** | no |
| `forward_outcome_list_by_episodes_v1(uuid[])` | read | no |
| `forward_outcome_list_candidates_v1(uuid, integer)` | read | no |
| `has_role(uuid, app_role)` | read | yes |
| `historical_apply_daily_batch(jsonb)` | **write** | no |
| `historical_apply_episode_batch(jsonb)` | **write** | no |
| `historical_find_interrupted_backfill_job(date, date)` | read | no |
| `historical_rollout_backfilled_symbols(date, date, integer)` | read | no |
| `public_catalyst_calendar_range_v1(date, date, integer, integer)` | read (public by design) | no |
| `trigger_watchlist_analysis()` | trigger | yes |

"Write" = declared volatile and not a trigger; bodies were not executed. After section 5, 16 remain; none of the other 16 was modified.

The seven FINAL-07 functions remain contained (ledger 89): visitor denied on all seven; signed-in allowed only on `penny_continuation_handoff_list_active_v1`.

## 4. Newsletter column

`public.newsletter_subscribers.unsubscribed_at` exists: `timestamp with time zone`, nullable, no default. **Skipped** — migration 231400 not applied. Subscriber records untouched (7 rows before and after).

## 5. Legacy RPC correction

Before: `behavior_profile_list_candidates_v1(uuid, integer)` — anon allowed, authenticated allowed, service_role allowed, no PUBLIC grant. Applied `20261205231600_behavior_profile_list_candidates_execute_hardening_v1.sql` once, in isolation, byte-identical to the repository file (recorded hash `f64051cd…`).

After: anon **denied**, authenticated **denied**, service_role **allowed**. Function body unchanged; function not executed directly. Rollback: `final-07.2-rollback/rollback.sql`.

## 6. SQL ledger

**89 → 90.** Ledger 90 applied 2026-12-06 00:29:32 UTC. Ledgers 86–89 not reapplied; no chain replay, no history repair. Drizzle mirror: `drizzle/migrations/0088_…`.

## 7. `radar-worker-bridge`

| Item | Value |
| --- | --- |
| Previous version | 325 (observed in request logs immediately before) |
| New version | **327** |
| Submitted-source SHA-256 | `fb66a36ae1cbe1aac0a8c78413b24f6c37fcef40b21b0f33a1627a92c403bd3f` |
| Deployment result | success; bundling completed (no `src/` import in the runtime closure) |
| Runtime evidence | v327 serving HTTP 200 from 00:30:05 UTC; no v325 traffic after 00:29:58 UTC |

The fingerprint is of the submitted source by the platform's method, not a digest of the running code.

**Stale-profile inventory (one request, read-only):** action `behavior_profile_list_stale`, page limit 5, cutoff 2026-12-04T00:30:22Z, include missing. HTTP 200, 5 rows, each `v2`, class `stale`, computed 2026-12-02, history through 2026-11-25. No historical processing, no Penny handoff write (table still 0 rows).

## 8. Protected configuration

Unchanged: 35 scheduled jobs with identical before/after fingerprint; 18 secrets, same names; none of the nine activation gates configured; 1,147 profiles (last update Dec 2); SEC recovery 1/39, revision 15, next 2026-10-27, not resumed; no Fly action, email, account deletion, frontend publish or `mcp` deploy; none of the ten FINAL-07 functions, `chat` or SEC functions deployed.

**Version numbers moved without a deployment:** at the moment of the bridge deploy the platform renumbered other functions (source unchanged), as on previous deploys. The function running on the scanner's five-minute schedule now reports **553** (552 immediately before; it was already past 551 before this session). Scanner source is unchanged; "v551" is no longer the number the platform reports.

## 9. Ready for Fly rollout

**Bridge side: yes.** The bridge bundles, serves, and the new inventory action answers. The Penny handoff actions were not exercised (writes prohibited).

## 10. Remaining blockers

1. **Sixteen legacy internal functions are still callable by visitors**, five of them writers (`behavior_profile_upsert_v1`, `forward_outcome_apply_batch_v1`, `historical_apply_daily_batch`, `historical_apply_episode_batch`, `copy_screener_daily_volume_history_for_finalize_v1`). Not modified, per instruction. Needs an approved correction; only `public_catalyst_calendar_range_v1` and `has_role` look intentionally reachable.
2. **Incident extraction question stays open** — no logs exist for the window in this environment.
3. **`mcp`** still on the earlier bundle (publish-only).
