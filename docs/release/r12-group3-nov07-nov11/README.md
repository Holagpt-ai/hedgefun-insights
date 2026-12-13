# R12 Recovery Group 3 — November 7 to 11, 2026 (managed evidence)

- Authorization: "R12 — AUTHORIZED RECOVERY GROUP 3". Canonical main `bdfcf6f3403276762ddf2649b2dbdd8003ec997e`; previous managed evidence `f35c341cc08c56921032f7504f56948b3c812b03`. No migration, deployment, secret or cron change.
- Baseline (21:45:12 UTC, Dec 13, 2026) matched the approved values: ledger 98, R08 unapplied, recovery 12/39, 7,564 SEC Catalyst rows (md5 `edbee718…`), issuer evidence 5,911 / 5,911 identities, insertion ledger 6,418, cumulative 7,110, next 2026-11-07, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease, twelve outcomes unchanged.
- Ten requests to `recover-sec-edgar-gap`, sequential, one dry run and one write per date, each sent once through `net.http_post`, no retry, all HTTP 200. Bodies: `invocations.json` (reconstructed from the stored responses). Figures: `summary.json`.

| Date | Outcome | SEC requests | Parsed | Relevant | Catalyst rows | Issuer evidence | Out of scope | Unresolved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-07 (Sat) | no_index, weekend | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11-08 (Sun) | no_index, weekend | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11-09 | completed | 2 (200, 200) | 4,891 | 1,704 | 790 | 566 | 348 | 0 |
| 2026-11-10 | completed | 2 (200, 200) | 5,429 | 1,815 | 767 | 626 | 422 | 0 |
| 2026-11-11 (Veterans Day) | no_index, sec_holiday | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- Calendar days: the function's non-publication calendar classified November 7 and 8 as `weekend` and November 11 as `sec_holiday` ("Veterans Day (federal holiday)", authority `https://www.sec.gov/about/opm-status`). No SEC request was made for those dates; `observed_http_status` is null and `provider_http_statuses` is empty. The absence of an index for November 11 is therefore calendar-based, not provider-observed.
- Each write matched its dry run. November 9 and 10: Catalyst rows = insertion-ledger rows with the same key fingerprint; issuer-evidence rows = distinct identities = rows whose identity equals `sec:{accession}:{cik}:issuer`; every candidate security (4,336 and 5,695) has `verified_filing_target: false`; all `published_at` null, issuer `accepted_at` null and publication status `unavailable`.
- Observation, November 9: 12 of the 790 Catalyst rows, all BBUC (Brookfield Business Corp; eleven 6-K, one 20-F), carry event dates from 2026-03-27 to 2026-08-14 instead of 2026-11-09. One November 10 row carries 2026-11-09, and one November 9 issuer-evidence row carries filing date 2026-11-06. The stored date is the filing date on the index entry. The index lines were not captured, so the reason these entries were listed on November 9 is not confirmed. All are in the insertion ledger under partition 2026-11-09 / 2026-11-10. Because of this, "earlier rows unchanged" was verified by excluding the partition's insertion-ledger keys rather than by event date: the 7,564 pre-group rows are still present with fingerprint `edbee718…`.
- No joint-filer accession and no `NO_ELIGIBLE_TICKER` record on either business date.
- After (21:49:01 UTC): recovery 17/39, next 2026-11-12, cumulative 8,667 (equals the outcome sum), 9,121 SEC Catalyst rows, insertion ledger 7,975 (7,975 distinct keys, none without a Catalyst row), issuer evidence 7,103 / 7,103 identities (5,949 `ISSUER_LEVEL_MULTI_TICKER`, 1,154 `AMBIGUOUS_MULTI_CLASS`), revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease, ledger 98, R08 unapplied.
- Earlier records: the 5,911 pre-group issuer-evidence rows hash to `f0062d9b…` before and after; the October rows keep non-identity fingerprint `40bcdbe1…`; the twelve earlier partition outcomes are byte-identical.
- Protected state: 36 jobs with the same fingerprint (`f2db48c5…`), job 52 unchanged, 2,468 intel events, 12 public intel rows, distribution 2,453 observation / 15 ready. Secrets, Fly and the other switches were not re-checked. Runtime revisions UNKNOWN.
- No interruption (ISS-072 unexercised), no resume call (ISS-073), no coverage extension or reconciliation.
- Stopped before November 12.
