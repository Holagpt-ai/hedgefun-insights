# R12 Recovery Group 1 — blocked at 2026-10-28 (managed evidence)

- Request: one authenticated dry run, `{"mode":"dry_run","partition_date":"2026-10-28"}`, sent 2026-12-13 15:18:08 UTC (pg_net request 102071), once, no retry.
- Result: HTTP 422 `ISSUER_UNRESOLVED`, service time 1,140 ms, not timed out. `unresolved_count` 491; the response itemises the first 25 (10 CIKs: 18 `ISSUER_LEVEL_MULTI_TICKER`, 7 `AMBIGUOUS_MULTI_CLASS`). Full body: `dry_run_response.json`.
- No write was sent for October 28. October 29, 30, 31 and November 1 were not attempted.
- State after: recovery 2/39, cumulative insertions 692, next 2026-10-28, revision 15, no lease, unreconciled, ingestion paused (4 failures), insertion ledger 0 rows, stored SEC filings 1,146 (ordered dedupe-key md5 `589ba2fd9cab60c4247897634b83a30c`).
- The error response does not carry the provider request summary or parsed/relevant/mapped/out-of-scope counts, so those are not available for this date.
