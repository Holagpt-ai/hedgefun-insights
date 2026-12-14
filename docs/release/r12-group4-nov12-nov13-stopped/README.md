# R12 Recovery Group 4 — November 12 recovered, stopped at November 13 (managed evidence)

- Authorization: "R12 — AUTHORIZED RECOVERY GROUP 4" (November 12 to 16). Canonical main `bdfcf6f3403276762ddf2649b2dbdd8003ec997e`; previous managed evidence `0cac32d3610537bf0399c0c96fb183beec532b8a`. No migration, deployment, secret or cron change.
- **Verdict: PARTIAL.** November 12 is complete. November 13 was dry-run only; its write was withheld under the "Provider timeout" stop condition. November 14, 15 and 16 were not attempted.
- Baseline (00:36:26 UTC, Dec 14, 2026) matched the approved values: ledger 98, R08 unapplied, recovery 17/39, 9,121 SEC Catalyst rows (md5 `52ea3397…`), issuer evidence 7,103 / 7,103 identities, insertion ledger 7,975, cumulative 8,667, next 2026-11-12, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease, job 52 unchanged.
- Three requests to `recover-sec-edgar-gap`, sequential, each sent once through `net.http_post`, no retry by the operator, all HTTP 200. Bodies: `invocations.json` (transcribed from the stored responses). Figures: `summary.json`.

| Date | Outcome | SEC requests | Parsed | Relevant | Catalyst rows | Issuer evidence | Out of scope | Unresolved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-12 | completed | 2 (200, 200) | 7,805 | 2,331 | 1,101 | 769 | 461 | 0 |
| 2026-11-13 | dry run only, write withheld | 3 (no response, 200, 200) | 7,471 | 1,665 | 737 would insert | 623 would persist | 305 | 0 |
| 2026-11-14 (Sat) | not attempted | | | | | | | |
| 2026-11-15 (Sun) | not attempted | | | | | | | |
| 2026-11-16 | not attempted | | | | | | | |

- November 12: the write matched its dry run. 1,101 Catalyst rows = 1,101 insertion-ledger rows with the same key fingerprint (`eb2e3144…`), 768 symbols, all dated 2026-11-12, all `published_at` null. 769 issuer-evidence rows = 769 distinct identities = 769 rows whose identity equals `sec:{accession}:{cik}:issuer`, 197 CIKs, 548 `ISSUER_LEVEL_MULTI_TICKER` / 221 `AMBIGUOUS_MULTI_CLASS`, all filing dates 2026-11-12, `accepted_at` null, publication status `unavailable`. 5,705 candidate securities, all `verified_filing_target: false`. No joint-filer accession. Terminal outcome `completed`, rows_inserted 1,101, issuer evidence expected 769 / persisted 769.
- Earlier inventory, verified by inserted keys rather than event date: the 9,121 pre-group Catalyst keys keep fingerprint `52ea3397…`; the 7,103 pre-group issuer rows keep full-row fingerprint `818b1bd8…`; the 17 earlier partition outcomes are byte-identical.
- November 13 stop: the dry run returned `dry_run_validated` (0 malformed, 0 unresolved), but `provider_http_statuses` is `[null, 200, 200]` with 3 attempted / 2 completed and a duration of 11,897 ms. The requester records `null` when `fetch` throws, for a timeout (8,000 ms limit) or a network error, and does not record which; it then repeats the request itself. The duration is consistent with one 8-second timeout, which is an inference, not an observation. "Provider timeout" is an immediate stop condition, so the write was not sent and the dry run was not repeated. State after the dry run is unchanged (next 2026-11-13, no outcome for that date, no lease).
- Off-date filings: none new on November 12. The 13 Group 3 off-date rows (12 BBUC from 2026-11-09, one from 2026-11-10) are still present with fingerprint `9b348f0f…` over key and event date; no update was sent to them. A field-level before/after hash of those rows was not taken in Group 3.
- After (00:38:44 UTC): recovery 18/39, next 2026-11-13, cumulative 9,768 (equals the outcome sum), 10,222 SEC Catalyst rows, insertion ledger 9,076 (9,076 distinct keys, none without a Catalyst row), issuer evidence 7,872 / 7,872 identities / 676 CIKs (6,497 multi-ticker, 1,375 multi-class), revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease, ledger 98, R08 unapplied.
- Protected state: 36 jobs with the same fingerprint (`f2db48c5…`), job 52 unchanged, 2,468 intel events, 12 public intel rows, distribution 2,453 observation / 15 ready. Secrets, Fly and the other switches were not re-checked. Runtime revisions UNKNOWN.
- R02 acceptance item recorded (not implemented): verify historical filings recovered through later indexes cannot generate false current-day Catalyst freshness, scanner signals or alerts.
- Needed to continue: an owner decision on whether a single SEC request that got no response and succeeded on the function's own repeat is a stop, then a fresh November 13 dry run.
