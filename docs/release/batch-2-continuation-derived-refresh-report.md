# Batch 2 continuation — Final derived-data refresh (Lovable Cloud execution)

**Date:** December 8, 2026, 17:45–18:32 UTC
**Execution id:** `batch2-continuation-20261208`
**Transport:** radar bridge v327 (existing connection; values never printed)
**Source:** historical runner source identical to main `94d25b69`; previous record `bf07f731`
**Verdict:** PASS — all three derived steps ran to exhaustion inside the authorized limits. Comprehensive historical data integrity is NOT claimed.

## 1. Failed-security retry

- `53f0b1a8-c375-469e-b299-53ee9dbd9da1` had 0 outcome rows before the retry: the earlier failure wrote nothing.
- Saved evidence holds only `bridge invalid json`; the bridge log for that moment is no longer retained. Cause not determined.
- One retry: 300 records applied, 0 skipped. Not skipped by continuation (first security of pass 1).

## 2. Forward outcomes (batch 25, max 10 batches, max 250 securities per pass)

| Pass | Start after | Securities | Applied | Skipped existing | Failed | Stop | Returned position |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `539c1ca2-ac49-4e4e-8b49-61648115c21e` | 250 | 96,216 | 5,796 | 0 | `max_batches` | `98fe3884-68f2-47e8-9251-4bc052ea15d5` |
| 2 | `98fe3884-…` | 250 | 95,996 | 3,492 | 0 | `max_batches` | `d3bcde15-e730-4025-843b-46a9edfc7b7f` |
| 3 | `d3bcde15-…` | 181 | 66,268 | 3,972 | 0 | `exhausted` | none |
| Total | | 681 of 750 allowed | 258,480 | 13,260 | 0 | | |

## 3. Remaining forward-outcome gaps

- Every stored episode (109,332) and every security with episodes (1,140) now has outcomes. No eligible candidates remain.
- 7 securities have daily history but no episodes; nothing to compute.
- 2,195 outcome records are marked not available: their horizon needs sessions after the last stored one (2026-11-25). Source ingestion, not recomputation.

## 4. Episode-event linkage (batch 50, page 500, max 500 securities per pass)

- First attempt 18:09:57 UTC: fatal `canceling statement due to statement timeout` on the read-only candidate listing (`behavior_profile_list_candidates`), 0 securities, 0 writes. Cause: first read of 258,480 freshly written outcome rows took 10.1 s against the 8 s request limit; the same read measured 0.58 s once warm. Resumed once from the same position; no recurrence.

| Pass | Start after | Candidates | With events | No corporate events | Links written | Failed | Stop |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `77a2437b-801e-43c9-ac78-3276f1741866` | 500 | 81 | 419 | 595 | 0 | `max_securities` → `e42957c7-34d5-44a3-a7ea-a3c78fa3ca6a` |
| 2 | `e42957c7-…` | 125 | 20 | 105 | 83 | 0 | `exhausted` |
| Total | | 625 of 1,000 allowed | 101 | 524 | 678 | 0 | |

- Total writes 678; **net new links 6** (888 → 894); 672 writes replaced existing links.
- 34 of the 101 securities with events produced no link inside the window (genuine no-match).
- The zero-work timed-out attempt is disclosed; two passes processed securities.

## 5. Behavior profiles (batch 50, max 5 batches, max 250 per pass, from the start, no force)

| Pass | Processed | Updated | Skipped current | Failed | Stop | Returned position |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 250 | 160 | 90 | 0 | `max_securities` | `38b40ea1-45d9-4103-9052-5686e4b649a7` |
| 2 | 250 | 214 | 36 | 0 | `max_securities` | `730d6afd-a920-4a61-a205-3c15c5ee104b` |
| 3 | 250 | 220 | 30 | 0 | `max_securities` | `ae1fa3f6-f74e-410e-bb90-900758cb45bf` |
| 4 | 250 | 216 | 34 | 0 | `max_securities` | `e0370cf8-6bea-4901-9e6f-7837d07746ef` |
| 5 | 147 | 127 | 20 | 0 | `exhausted` | none |
| Total | 1,147 of 1,250 allowed | 937 | 210 | 0 | | |

The existing freshness contract (stored vs current D1/D5 outcome counts) selected the profiles; nothing was forced or bypassed. Age-stale profiles with unchanged outcomes were skipped as current.

## 6. Inventory before / after

| Item | Before | After |
| --- | --- | --- |
| Behavior profiles | 1,147 | 1,147 |
| Daily observations | 1,284,595 | 1,284,595 (latest session 2026-11-25) |
| Episodes | 109,332 | 109,332 |
| Forward-outcome records | 178,848 | 437,328 |
| Securities with outcomes | 490 | 1,140 of 1,140 |
| Episodes with outcomes | 44,712 | 109,332 of 109,332 |
| Episode-event links | 888 | 894 (112 securities) |
| Profiles whose outcome counts differ from stored outcomes | 937 (measured after forward outcomes) | 0 |
| Stale profiles by age (inventory, 45-day cutoff) | 132 | 132 (all history ending 2026-09-18) |
| SQL ledger / scheduled jobs | 91 / 35 | 91 / 35, identical fingerprint |

## 7. Final positions

- Forward outcomes: `exhausted`, no position.
- Episode links: `exhausted`, no position.
- Profiles: `exhausted`, no position.

## 8. Repeat Movers

Two read-only bridge requests on records written in this continuation: 12 outcome rows for 3 episodes, 4 link rows for 2 episodes. Refreshed records are reachable on the enrichment path. No screen was opened; no frontend check.

A security missing from Repeat Movers enrichment is now explained by source history or a genuine no-match, not by uncomputed derived data: 161 securities with history ending before 2026-11-25, 2,195 outcome horizons not yet loaded, 524 of 625 link candidates with no corporate event.

## 9. Remaining source-ingestion requirements (separate work, not attempted)

- No observations after 2026-11-25.
- 161 securities with history ending before 2026-11-25; 133 ending 2026-09-18.
- 132 profiles stale by source age.
- 2,195 outcome horizons waiting on later sessions.

## 10. Blockers

None for derived-data completion. Risk noted: the candidate listing aggregates all outcome rows per request and ran 10.1 s cold against an 8 s limit; it can recur after large writes. No change made.

## 11. Protected scope

Unchanged: ledger 91, 35 scheduled jobs (same fingerprint), bridge v327. Not touched: Fly, scanner, activation gates, campaign halt and cursor, run #20, provider reservations, SEC recovery, secrets, SQL, Edge deploys, publish, provider ingestion.

Logs: `batch2-continuation-logs` (user Files).
