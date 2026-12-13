# R12 Recovery Group 1 — October 28 to November 1, 2026 (managed evidence)

- Authorization: "R12 — AUTHORIZED RECOVERY GROUP 1 CONTINUATION". No migration, deployment, coverage extension, reconciliation or resume.
- Baseline (18:27:04 UTC, Dec 13, 2026) matched the approved values exactly: ledger 97, R08 unapplied, recovery 2/39, 692, 1,146 filings (md5 `589ba2fd9cab60c4247897634b83a30c`), issuer evidence 0, insertion ledger 0, next 2026-10-28, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease.
- Nine requests to `recover-sec-edgar-gap`, sequential, each sent once through `net.http_post`, no retry, all HTTP 200. Full bodies: `invocations.json`. The October 28 dry run was the approved one (pg_net 102314) and was not repeated.

| Date | Result | Catalyst rows | Issuer evidence | Provider requests |
| --- | --- | --- | --- | --- |
| 2026-10-28 | completed | 625 | 491 | 2 (200, 200) |
| 2026-10-29 | completed | 794 | 987 | 2 + 2 (200) |
| 2026-10-30 | completed | 505 | 687 | 2 + 2 (200) |
| 2026-10-31 | no_index (weekend) | 0 | 0 | 0 |
| 2026-11-01 | no_index (weekend) | 0 | 0 | 0 |

- After (18:30:56 UTC): recovery 7/39, next 2026-11-02, cumulative Catalyst insertions 2,616 (equals the sum of the seven partition outcomes), stored SEC filings 3,070 (md5 `1fdc600d9aea9fe0fe8ade1a4a90934e`), insertion ledger 1,924 rows / 1,924 distinct keys, issuer evidence 2,165 rows / 2,165 distinct identities, revision 15, 82 anchors / 0 missing, unreconciled, paused (4 failures), no lease.
- Prior rows: the 1,146 rows present before the group still hash to `589ba2fd…`; none updated. October 26 and 27 outcomes are byte-identical (`8852b32c…`, `57461365…`).
- Insertion ledger: every key maps to a stored Catalyst row with the same partition date, and every row inserted in this group has a ledger key. The ledger holds 1,924 keys, not 2,616: October 26 and 27 (692) were inserted before the ledger existed.
- Issuer evidence: one row per issuer-only entry on every date (no duplicates); identity `sec:<accession>:issuer`; reasons `ISSUER_LEVEL_MULTI_TICKER` 1,870 and `AMBIGUOUS_MULTI_CLASS` 295; 231 distinct CIKs; every source URL under `https://www.sec.gov/Archives/edgar/data/`; all 19,875 candidate securities carry `verified_filing_target: false`; `accepted_at` null and publication status `unavailable` on all rows.
- Seven issuer-evidence accessions (3 + 3 + 1) also have a ticker Catalyst row. In each case the ticker row belongs to a different co-filer CIK with a single ticker (for example UBS Group AG -> UBS, while UBS AG is issuer-only). No Catalyst row carries a ticker from an issuer-evidence candidate list, and none shares the issuer-evidence CIK.
- All 1,924 new Catalyst rows: provider `sec_edgar`, source `SEC EDGAR`, sec.gov archive URL, key `sec:<accession>:<symbol>`, reason `SINGLE_CIK_TICKER`, `published_at` null. October 30 has 505 rows over 503 accessions (two filings each attributed to two single-ticker co-filers).
- `attribution_unresolved_entries` equals the issuer-only count on every date (491, 987, 687). It is the legacy counter; the blocking counter `issuer_unresolved_entries` was 0 on every date.
- The dry-run `summary.sec_requests` now reads 2 and matches `provider_requests_attempted`.
- No interruption occurred, so interrupted-write behaviour (ISS-072) was not exercised. No resume call was made (ISS-073).
- Protected state: 36 jobs, same fingerprint `f69f38b1…`; jobs 25, 52, 53, 54 unchanged; 2,468 intel events; 12 public intel rows. The 19 secrets were not recounted.
- Stopped before November 2.
