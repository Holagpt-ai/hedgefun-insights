# STOCKSIST — H.3 Production Activation Report

**Executed:** 2026-12-04 01:31–01:38 UTC (Dec 3, 20:31–20:38 ET)
**Verdict: PARTIAL** — SQL PASS, Edge PASS, Float cache PASS (with one source defect), SEC recovery BLOCKED, Historical not run (as instructed).

## 1. Editor SHA and source parity
- Editor HEAD at start: `2401b6f698b4db2354dad7f8c751767d5bff5683` (= approved integration). Canonical main `a4f4d513…` is an ancestor. No synchronization needed.
- Five migrations: byte-identical to main (SHA-256 `9d9c7e80…`, `f6a6863c…`, `b0590b90…`, `5771024d…`, `34998f20…`).
- Six functions + `_shared`: byte-identical to main. Only difference in the six folders is `sync-screener-data/handler_test.ts` (test typing, not deployed runtime) — not material.

## 2. SQL ledger (79 → 84)
| Ledger | UTC | Migration | Recorded file vs approved |
| --- | --- | --- | --- |
| 80 | 01:32:46 | 20261204160000 symbol_free_float_observation_v1 | byte-identical |
| 81 | 01:33:57 | 20261204170000 screener_verified_float_shares_v1 | identical except 1 comment byte (see deviations) |
| 82 | 01:34:14 | 20261204180000 sec_edgar_gap_recovery_state_v1 | byte-identical |
| 83 | 01:34:26 | 20261204190000 …partition_outcomes_v1 | byte-identical |
| 84 | 01:34:48 | 20261204200000 …safety_v1 | byte-identical |

- Ledger 76–79 not replayed.
- **Tables** `symbol_free_float_observations`, `sec_edgar_gap_recovery_state`: RLS on, 0 policies; visitor and signed-in roles have no SELECT and no TRUNCATE; service role full access.
- **Functions:** `replace_screener_results_generation_v1` — live body MD5 `ddb54d6c…49aaa` equals approved file body; SECURITY DEFINER, empty search_path, service role only. `try_acquire_…lease_v1` / `release_…lease_v1` — SECURITY DEFINER, search_path=public, service role only; no PUBLIC/visitor/signed-in execute.
- Rollback: pre-migration definition saved at `/mnt/documents/batch-h3-rollback/pre-h3-replace_screener_results_generation_v1-definition.txt` (body MD5 `90295708…5192`).

## 3. Edge deployments (01:35:4x–01:36:0x UTC, one call, six functions only)
| Function | Before | After | Submitted source SHA-256 |
| --- | --- | --- | --- |
| market-data | 808 | 810 | `0bbb4be6…9ec689` |
| sync-screener-data | 543 | 545 | `a435f26d…ddf25d` |
| radar-worker-bridge | 318 | 320 | `3492d181…598a40` |
| warm-symbol-free-float | new | 1 | `7360036e…cf32c0` |
| recover-sec-edgar-gap | new | 1 | `a22396a2…77ed7e` |
| sync-sec-edgar-filings | 258 | 260 | `e0ec5fdf…ccf6b9` |

- Both new functions refuse unauthenticated calls (401).
- Rollback source: Cloud tools cannot retrieve live deployment bytes. Fallback is repo source at H.2 main `330d81b5`. Note sync-screener-data was 543 and SEC sync 258 before this deploy (H.2 report recorded 541 / 256) — versions moved without a deploy by me in between; cause not identified.

## 4. Float coverage (one request, `{"source":"screener_feed","limit":20}`, 01:36:18–01:36:26 UTC, HTTP 200)
- Feed symbols scanned: 42. Attempted: 20.
- **Verified observations stored: 10** — BLRK, CRAQ, EMIS, EOCN, FLD, GIW, GTEN, HSDT, PCAP, ZKP (0.998M–44.98M shares; measurement dates 2026-03-30 … 2026-11-12).
- **Missing/unsupported: 10** (provider returned no float; response does not name them). Feed is heavy in warrants, rights and units.
- Provider errors: 0. Ineligible: 0. Not attempted (over the 20 limit): 22.
- Request run once only. Note: the function does not remember "unavailable" results, so a repeat call would re-request those same 10 first.
- **Propagation: NOT OBSERVED / defect found.** Scanner publishing is in overnight-inactive state, so no publish occurred. Independently of timing, the approved `replace_screener_results_generation_v1` validates `float_shares` but its INSERT still writes `NULL` into that column — so published scanner rows will keep a blank float (currently 0 of 68). Needs a source correction; I did not edit approved SQL.
- Handoff turnover: NOT OBSERVED (computed at late-session capture).
- No fabricated values; warming is outside the scanner publish path.

## 5. SEC checkpoint recovery — BLOCKED before any SEC request
- `recover-sec-edgar-gap` returns **HTTP 500 `VALIDATION_ERROR` in every mode** (status and dry_run both tried once).
- Cause: the function reads a setting named `SEC_EDGAR_USER_AGENT`; the configured secret is `SEC_USER_AGENT` (what `sync-sec-edgar-filings` uses). No secret named `SEC_EDGAR_USER_AGENT` exists.
- Fix requires either a one-line source correction or adding a secret — both outside this authorization, so I stopped.
- Partitions recovered: **0 of 39**. Filings inserted: **0**. Recovery table: 0 rows. SEC requests made: 0.
- Checkpoint reconciliation: **not attempted**. Revision still 15, 82 anchors.
- Ordinary SEC dry run: **not run** (requires a reconciled checkpoint; repeating the failed pagination was prohibited).
- Pause preserved: `ingestion_paused=true`, failures 4, last success 2026-10-26. Job 52 untouched; it continues to record INGESTION_PAUSED. `resume_sec_edgar_ingestion_v1` not called.
- **Second issue to fix in the same correction (from reading the source, not exercised):** a weekday with no SEC index returns `INDEX_NOT_PUBLISHED` and cannot be marked complete. Nov 11 (Veterans Day) and Nov 26 (Thanksgiving) are SEC holidays inside the window, so the recovery could not reach "completed" (all 39 dates required) and reconciliation would stay locked.

## 6. Historical intelligence
Not executed, as instructed. 1,147 securities with profiles; campaign halted; run #20 not started.

## 7. Preserved
Watchlist v362, Chat v739, Economic v12 (no traffic to these since deploy; not redeployed), job 53 (`5 * * * *` with weekday 09:05 ET gate), 35 scheduled jobs unchanged, Finnhub economic off, Option B, delayed data, 18 secrets unchanged, no frontend publish, no Fly change.

## Deviations
1. **Ledger 81 one-byte difference.** The approved file's first comment line contains a Windows-1252 dash (byte 0x97), which is invalid UTF-8 and cannot be sent to the database. Applied with that single comment character as a UTF-8 em dash; all executable SQL identical (verified by diff after encoding conversion and by live body MD5). Recorded hash therefore differs from the file's SHA-256.
2. Two extra requests to `recover-sec-edgar-gap` (status, dry_run) that failed with 500 before doing any work.
3. Three CORS pre-flight (OPTIONS) requests to read deployment versions.

## Genuine blockers
1. SEC recovery function setting-name mismatch (`SEC_EDGAR_USER_AGENT` vs `SEC_USER_AGENT`).
2. SEC recovery cannot complete across weekday SEC holidays (Nov 11, Nov 26).
3. Scanner publish RPC discards float (`NULL` in INSERT) — float never reaches published rows.
