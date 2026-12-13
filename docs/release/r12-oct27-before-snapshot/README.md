# R12 — October 27 before-snapshot (read-only evidence)

Captured 2026-12-13 01:44:25 UTC, after the R12 migration and the two SEC function deployments, before the October 27 dry run. No production table was created for this.

- `summary.json` — counts, latest creation time, md5 of the ordered dedupe-key list.
- `sec_filings_all.csv` — every stored SEC filing (678): id, dedupe key, accession, symbol, type, event date, published/created/updated times.
- `sec_filings_oct27_existing.csv` — filings dated 2026-10-27 before the pilot (none).
- `recovery_row.json` — recovery row including the October 26 outcome and the 82 historical anchors.
- `sync_state_row.json` — canonical checkpoint (revision 15, paused).
- `dry_run_result.json` — the single October 27 dry-run response.

Any SEC filing whose dedupe key is absent from `sec_filings_all.csv` was stored after this snapshot.
