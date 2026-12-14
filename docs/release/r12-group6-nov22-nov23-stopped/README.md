# R12 Recovery Group 6 — November 22 recorded, stopped at November 23 (managed evidence)

- Authorization: "R12 — AUTHORIZED RECOVERY GROUP 6" (November 22 to 26). Canonical main `bdfcf6f3403276762ddf2649b2dbdd8003ec997e`; previous managed evidence `1886d8fed87399520b5702f8160e3eba997abd5c`. No source change, migration, deployment, secret, cron or retry-setting change.
- The authorization text received ends mid-sentence in section 5 ("Distinguish calendar-based non-publication"). The established stop conditions and report format were applied for anything after that point.
- **Verdict: PARTIAL.** November 22 recorded (`no_index`, weekend). Stopped at the November 23 dry run: HTTP 429 `PROVIDER_RATE_LIMITED`. No write for November 23; November 24, 25 and 26 not attempted.
- Baseline (14:58:32 UTC, Dec 14, 2026) matched every approved value: ledger 98, R08 unapplied, recovery 27/39, 13,359 SEC Catalyst rows (md5 `93ebf300…`), issuer evidence 11,228 / 11,228 identities (md5 `c8c21b1b…`), insertion ledger 12,213 / 12,213 distinct / 0 orphans, cumulative 12,905 (equals the outcome sum), next 2026-11-22, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no recovery or sync lease, 36 jobs (`f2db48c5…`), intelligence events 2,469 with the INTU record present.
- Three requests to `recover-sec-edgar-gap` (104674, 104675, 104676), sequential, one worker, each sent once through `net.http_post`, no operator retry. Bodies: `invocations.json`. Figures: `summary.json`.

| Date | Outcome | SEC requests (dry run / write) | Catalyst rows | Issuer evidence |
| --- | --- | --- | --- | --- |
| 2026-11-22 (Sun) | no_index, weekend | 0 / 0 | 0 | 0 |
| 2026-11-23 | none; dry run HTTP 429 `PROVIDER_RATE_LIMITED` | not reported / not sent | 0 | 0 |
| 2026-11-24 | not attempted | | | |
| 2026-11-25 | not attempted | | | |
| 2026-11-26 (Thanksgiving) | not attempted | | | |

- November 22: decided from the calendar (label "Saturday or Sunday (UTC calendar day)", authority `https://www.sec.gov/about/opm-status`), `provider_requests_attempted: 0`, `observed_http_status` null, 0 rows, 0 issuer evidence. The 27 earlier outcomes keep `0d307d8e…`.
- November 23 dry run (104676, sent 14:59:34.537 UTC): HTTP 429, body `{"error":"PROVIDER_RATE_LIMITED"}`, `timed_out` false. The body carries no diagnostics. No Retry-After value was returned. Upstream service time header 274 ms. Function logs show only the boot lines.
- From source (not observed in the response): the runner returns this only when the daily-index fetch result has status 429; the recovery requester is created with `retryRateLimit: false`, so it stops on the first 429 with no internal retry; a dry run does not persist a failure state. Unknown: the number of SEC requests made, the SEC Retry-After value, and whether the limit was caused by recovery traffic.
- After (15:00:56 UTC): recovery 28/39, next 2026-11-23, no 2026-11-23 outcome, cumulative 12,905 (equals the sum of 28 outcomes), 13,359 SEC Catalyst rows (md5 `93ebf300…`, identical), insertion ledger 12,213 (12,213 distinct, 0 orphans, none after November 20), issuer evidence 11,228 / 11,228 identities / 880 CIKs (full-row md5 `c8c21b1b…`, identical; 9,153 multi-ticker, 2,075 multi-class), all 96,622 candidates `verified_filing_target: false`, `last_error` null, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no recovery lease, 0 sync-lease rows, ledger 98, R08 unapplied. The stored recovery status reads `running`; that is the stored label, not an active execution.
- Protected state: 36 jobs with the same fingerprint, job 52 unchanged (`cd310b0a…`), intelligence events 2,469 (latest created 14:15:05 UTC, the INTU record, present and unmodified; no new or updated intelligence row during the group), distribution 2,453 observation / 16 ready, 12 public intel rows, the 13 Group 3 off-date rows unchanged (`9b348f0f…`), no recovery request queued. Secrets, Fly and the other switches were not re-checked. Runtime revisions UNKNOWN.
- R02 items recorded, not implemented: targeted verification of the INTU creation path; return provider diagnostics (request count, statuses, Retry-After) on rate-limited recovery responses.
- Not done: November 23 onward, coverage extension, reconciliation, ordinary ingestion, resume, R02.
