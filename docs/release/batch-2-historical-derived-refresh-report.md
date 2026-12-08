# Batch 2 — Bounded historical derived-data production refresh (Lovable Cloud execution)

**Date:** December 8, 2026, 16:57–17:13 UTC
**Execution id:** `batch2-derived-20261208`
**Transport:** radar bridge v327 (existing `RADAR_BRIDGE_URL` / `RADAR_WORKER_SECRET`; values never printed)
**Method:** `npx vite-node --config vitest.config.ts <script>` — one sequence, sequential, no overlap
**Verdict:** PARTIAL — Steps A and C ran to their authorized limits; Step B stopped on one failed security and was not restarted.

## 1. Production inventory before processing

| Item | Value |
| --- | --- |
| Behavior profiles | 1,147 (all v2); computed between 2026-09-22 and 2026-12-02 |
| Stale profiles (inventory RPC, page limit 200, 45-day cutoff, missing included) | 132 stale, 0 missing — one page, continuation exhausted |
| Daily observations | 1,284,595 rows, 1,147 securities, latest session 2026-11-25 |
| Episodes | 109,332 across 1,140 securities |
| Forward outcomes | 92,036 rows, 23,009 episodes, 283 securities |
| Episode-event links | 887 rows, 112 securities |
| Corporate events | 18,251 |
| SQL ledger / scheduled jobs | 91 / 35 (33 active) |

Preflight: `final_01_preflight_ok`, bridge transport. Lifecycle script: mode `disabled`, nothing executed. Project guard verified by the profile runner (`identityVerified: true`).

## 2. Source revision

Editor `1b489204` = integration `83235384` (forward of main `94d25b69`) + one platform commit touching only `src/integrations/supabase/previewAuthStorage.ts`. `git diff 94d25b69 HEAD` is empty for `scripts/historical`, `src/lib/historical-backfill`, `src/lib/security-intelligence`, `src/lib/radar`, `supabase/functions/radar-worker-bridge`.

## 3. Continuation positions used (from December 4 logs)

| Runner | Start position | Evidence |
| --- | --- | --- |
| Profiles | after `0b8a9595-e5cc-4a71-82e6-c1973e7f5f57` | Dec 4 `resumeCursor` |
| Forward outcomes | after `1893a1aa-e37a-462b-be94-b9e02f17735b` | last `forward_outcome_security_done` on Dec 4 |
| Episode links | after `0510abc9-511a-4031-bbad-9e74007b75e1` | last `episode_event_link_security_done` on Dec 4. The Dec 4 runner did not record the position of its 25th candidate, so the last recorded completed security was used; a few event-less securities after it were re-read. |

## 4. Results

| Step | Processed | Result | Failed | Stop reason | Continuation |
| --- | --- | --- | --- | --- | --- |
| A — profiles (50 / 5 / 250) | 250 | 57 updated, 0 created, 193 skipped as current | 0 | `max_securities` | after `45097d4a-196c-47e5-b13e-d9fd8ea9f50c` |
| B — forward outcomes (25 / 10 / 250) | 213 completed in 9 batches | 86,812 records generated and applied; 1,700 skipped as existing | 1 | `failed_security` | after `539c1ca2-ac49-4e4e-8b49-61648115c21e`; retry `53f0b1a8-c375-469e-b299-53ee9dbd9da1` |
| C — episode links (50 / 500 / 500 / 10) | 500 considered: 74 with corporate events, 426 without | 4,661 episodes and 376 events examined; 205 links written by the runner | 0 | `max_securities` | after `77a2437b-801e-43c9-ac78-3276f1741866` |

Exit codes: A 0, B 2, C 0.

**Step B failure.** `53f0b1a8-c375-469e-b299-53ee9dbd9da1` — client error `bridge invalid json` (the bridge reply was not readable JSON). The security has 75 episodes and 265 daily rows; no outcome rows were written for it. Bridge logs showed no error entry; the cause is not determined. It was a single-security failure, not a fatal error or a cancelled statement, so Step C was run; Step B was not restarted.

**Step C net effect.** The table grew by 1 row (887 → 888; securities with links unchanged at 112). The other 204 writes replaced links that already existed.

## 5. Production inventory after processing

| Item | Before | After |
| --- | --- | --- |
| Behavior profiles | 1,147 | 1,147 (57 recomputed today) |
| Stale / missing profiles (inventory RPC) | 132 / 0 | 132 / 0 |
| Forward-outcome rows | 92,036 | 178,848 |
| Episodes with outcomes | 23,009 | 44,712 of 109,332 |
| Securities with outcomes | 283 | 490 of 1,140 |
| Episode-event links | 887 | 888 |
| Daily observations / episodes | 1,284,595 / 109,332 | unchanged |
| SQL ledger / scheduled jobs | 91 / 35 (33 active) | unchanged |

Today's outcome records: 86,416 `AVAILABLE`, 396 `FUTURE_SESSION_NOT_LOADED`; 21,703 episodes × D1/D2/D3/D5.

## 6. Repeat Movers

- Enrichment path reads `forward_outcome_list_by_episodes_v1` and `event_reaction_link_list_for_episodes_v1` through the bridge. Both are internal-only (visitor and signed-in denied) and callable by the bridge.
- Two read-only bridge requests on records written today returned 12 outcome rows for 3 episodes and 3 link rows for 2 episodes. Refreshed records are reachable on that path.
- No Repeat Movers screen was opened; no frontend check.

Classification of what Repeat Movers can still be missing:

| Class | Count | Note |
| --- | --- | --- |
| Incomplete coverage — outcomes not yet computed | 650 securities, all after the Step B position, plus the one failed security | fixable by further bounded runs |
| Stale derived data — profile older than its newest outcomes | 256 profiles (43 before the Dec 4 profile position) | Step A ran before Step B, and positions never returned to the start |
| Missing source history | 161 securities whose daily history ends before 2026-11-25 (133 at 2026-09-18, 5 at 2026-10-20, 1 at 2026-11-20, 22 earlier); no security has data after 2026-11-25 | needs ingestion, which is not authorized |
| Outcome horizon not loaded | 396 records | depends on sessions after the last stored one |
| Genuine no-match | 426 of 500 link candidates had no corporate event; 34 of 74 with events produced no link inside the window | not a defect |

The 132 stale profiles are all stale by age only: computed 2026-09-22 with history ending 2026-09-18. 34 of them were inside the Step A range and were skipped as current, because their source data has not changed. Recomputing does not make them fresh; new source history does.

## 7. Is further derived processing necessary?

Yes, three bounded items, none started:

1. Forward outcomes for the remaining 650 securities, starting with the retry security — about three more runs at the 250 limit.
2. A profile pass from the beginning after outcomes are complete, so profiles include the new outcome statistics.
3. Episode links for the securities after `77a2437b-…` (100 of them have corporate events).

## 8. Blockers and limitations

- One failed security in Step B (above). No other execution blocker.
- The campaign state file is on the owner's machine; the runners recorded `campaignHaltObserved: null`. No copy was read or recreated.
- No retained evidence of a data-integrity anomaly tied to the previously exposed RPCs was examined or found in this run. Historical data integrity is not claimed as comprehensively established.
- Counts in section 4 are runner-reported; sections 1 and 5 are read-only database counts.

## 9. Not modified

No historical ingestion, provider request, campaign state, halt, run #20, Fly worker, scheduler or cron job, SQL migration, Edge deployment, publish, secret, activation gate, Penny Continuation, Catalyst distribution, newsletter delivery, SEC recovery, scanner or Radar logic. Ledger 91 and the 35 scheduled jobs are the same before and after.

Raw logs: `/mnt/documents/batch2-derived-logs/`.
