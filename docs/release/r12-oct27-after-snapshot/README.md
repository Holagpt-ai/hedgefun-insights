# R12 — October 27 after-snapshot (Gate E/F evidence)

Captured 2026-12-13 12:41:51 UTC, after the single owner-authorized write for partition 2026-10-27 (sent 12:41:15.973 UTC, one invocation, no retry). The before-snapshot in `../r12-oct27-before-snapshot/` is unchanged (file hashes verified).

- `write_result.json` — the single write response (HTTP 200, 2,551 ms service time).
- `summary.json` — counts after the write: 1,146 filings, 1,146 distinct dedupe keys, 1,070 accessions, ordered dedupe-key md5 `589ba2fd9cab60c4247897634b83a30c`.
- `sec_filings_oct27_inserted.csv` — the 468 inserted rows (id, dedupe key, accession, symbol, type, event date, times). Ordered dedupe-key md5 `1c35188ad3f3340b8d30ae4c6a322cf6`.
- `recovery_row.json` — recovery row with both partition outcomes.
- `sync_state_row.json` — canonical checkpoint (revision 15, paused).

Comparison with the before-snapshot: 0 rows removed, 0 prior rows changed, 468 added; the 678 prior dedupe keys still hash to `dc26234b4340aa27cd3f01b1a655cba0`. All 468 new rows have event date 2026-10-27, provider `sec_edgar`, source `SEC EDGAR`, a `https://www.sec.gov/Archives/edgar/data/…` URL and a dedupe key of `sec:<accession>:<symbol>`; none shares an accession with a prior row.
