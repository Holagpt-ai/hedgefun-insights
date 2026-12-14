# R12 Recovery Group 5 — November 17 to 21 (managed evidence)

- Authorization: "R12 — AUTHORIZED RECOVERY GROUP 5". Canonical main `bdfcf6f3403276762ddf2649b2dbdd8003ec997e`; previous managed evidence `3791a000debdaa603d2da14aeb809ba43ed7fab9`. No source change, migration, deployment, secret, cron or retry-setting change.
- **Verdict: COMPLETE.** Stopped before November 22.
- Baseline (14:34:51 UTC, Dec 14, 2026) matched every approved recovery value: ledger 98, R08 unapplied, recovery 22/39, 11,883 SEC Catalyst rows (md5 `37a2ec1c…`), issuer evidence 9,192 / 9,192 identities (md5 `ce6658db…`), insertion ledger 10,737 / 10,737 distinct / 0 orphans, cumulative 11,429 (equals the outcome sum), next 2026-11-17, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no recovery or sync lease, 36 jobs (`f2db48c5…`), job 52 unchanged.
- **Baseline difference outside the recovery:** `catalyst_intel_events` held 2,469 rows, not 2,468, before any Group 5 request. The extra row (`ci:INTU:OTHER_MATERIAL_EVENT:e8dd5fae5d69`, source `investors.intuit.com`, status `ready`) was created at 14:15:05 UTC, 20 minutes before the first request. Distribution is 2,453 observation / 16 ready (was 15). Public intel rows stayed 12. The process that wrote it was not traced; the row was not modified. The count was 2,469 before and after Group 5.
- Ten requests to `recover-sec-edgar-gap` (104614 to 104627), sequential, one worker, each sent once through `net.http_post`, no operator retry, all HTTP 200. Bodies: `invocations.json` (written field by field from the stored responses). Figures: `summary.json`.

| Date | Outcome | SEC requests (dry run / write) | Parsed | Relevant | Catalyst rows | Issuer evidence | Out of scope | Unresolved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-17 | completed | 2 [200, 200] / 2 [200, 200] | 5,333 | 1,549 | 406 | 697 | 446 | 0 |
| 2026-11-18 | completed | 2 [200, 200] / 2 [200, 200] | 4,269 | 1,025 | 336 | 447 | 242 | 0 |
| 2026-11-19 | completed | 2 [200, 200] / 2 [200, 200] | 4,022 | 1,329 | 392 | 471 | 466 | 0 |
| 2026-11-20 | completed | 2 [200, 200] / 2 [200, 200] | 4,136 | 1,060 | 342 | 421 | 297 | 0 |
| 2026-11-21 (Sat) | no_index, weekend | 0 / 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- Clean-invocation gate: all eight business-day requests reported 2 attempted, 2 completed, `[200, 200]`, no null status, no internal retry, 0 malformed, 0 unresolved. Durations (dry run / write, ms): 1,222 / 3,979; 1,024 / 2,742; 557 / 2,653; 1,474 / 3,003. Each write matched its dry run.
- November 21: decided from the calendar, `provider_requests_attempted: 0`, `observed_http_status` null, 0 rows, 0 issuer evidence.
- Per date, Catalyst rows = insertion-ledger rows with the same key fingerprint: Nov 17 `b99745ad…` (306 symbols), Nov 18 `3adebaec…` (291), Nov 19 `5c9e64da…` (312), Nov 20 `3eb93e55…` (285). All `published_at` null.
- Issuer evidence per date, rows = distinct identities = exact `sec:{accession}:{cik}:issuer` keys: Nov 17 697 (87 CIKs, 628 `ISSUER_LEVEL_MULTI_TICKER` / 69 `AMBIGUOUS_MULTI_CLASS`), Nov 18 447 (77, 383 / 64), Nov 19 471 (77, 407 / 64), Nov 20 421 (73, 357 / 64). All filing dates equal the partition date, `accepted_at` null, publication status `unavailable`. Candidate securities 6,598 / 3,842 / 4,017 / 3,627, all `verified_filing_target: false`. No joint-filer accession on any date.
- Off-date filings: one new Catalyst row. `sec:0001493152-26-052463:GOTV` ("GOTV filed Form 10-Q") was stored from the November 17 partition with event date 2026-11-16. Preserved as stored; cause not observed (the index line was not captured). No new off-date issuer evidence. The 13 Group 3 off-date rows keep fingerprint `9b348f0f…`.
- Earlier inventory, verified by inserted keys before each write and at the end: the 11,883 pre-group Catalyst keys keep `37a2ec1c…`; the 9,192 pre-group issuer rows keep full-row fingerprint `ce6658db…`; the 22 earlier outcomes keep `cb7974f7…`.
- After (14:40:17 UTC): recovery 27/39, next 2026-11-22, cumulative 12,905 (equals the sum of 27 outcomes), 13,359 SEC Catalyst rows (md5 `93ebf300…`), insertion ledger 12,213 (12,213 distinct, 0 orphans, none after November 20), issuer evidence 11,228 / 11,228 identities / 880 CIKs (9,153 multi-ticker, 2,075 multi-class), revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no recovery lease, 0 sync-lease rows, ledger 98, R08 unapplied. The stored recovery status reads `running`; that is the stored label, not an active execution.
- Protected state: 36 jobs with the same fingerprint, job 52 unchanged, 12 public intel rows, no recovery request queued or sent after 104627. Secrets, Fly and the other switches were not re-checked. Runtime revisions UNKNOWN.
- Not done: November 22 onward, coverage extension, reconciliation, ordinary ingestion, resume, R02.
