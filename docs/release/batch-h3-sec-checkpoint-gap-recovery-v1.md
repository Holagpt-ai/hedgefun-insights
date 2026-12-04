# Batch H.3 — SEC checkpoint gap recovery (owner)

**Do not** repeat the Dec 3 twenty-page Latest Filings dry run. **Do not** call `resume_sec_edgar_ingestion_v1` until recovery reconciles anchors.

## Production context (H.2 activation)

- Auto-paused **2026-10-26 16:00 UTC** (3× rate limit).
- Ledger **79** applied; resume RPC **uncalled**; `consecutive_failures` **4** after Dec 3 dry run.
- **CHECKPOINT_GAP:** 82 anchors not in 2,000-entry Latest Filings scan.
- Job **52** active; **ingestion_paused** true.

## Recovery sequence (Lovable Cloud)

1. Keep **`ingestion_paused=true`**; disable write cron overlap (job **52** should not race recovery — pause cron or gate until recovery **completed**).
2. Deploy Edge **`recover-sec-edgar-gap`** (H.3 source) + existing **`sync-sec-edgar-filings`**.
3. Apply migration **`20261204180000_sec_edgar_gap_recovery_state_v1.sql`** only.
4. For each **partition date** **2026-10-26** … **2026-12-03** (daily index, not unbounded Latest Filings pages):
   - `POST recover-sec-edgar-gap` `{"mode":"dry_run","partition_date":"YYYY-MM-DD"}` — fetches/parses index + CIK map, returns `rows_would_insert` (no writes).
   - `{"mode":"write","partition_date":"YYYY-MM-DD"}` when `SEC_EDGAR_WRITE_ENABLED=true` — idempotent insert + progress row.
   - `{"mode":"status"}` — recovery row + checkpoint anchors from `sec_edgar_sync_state`.
   - After all partitions: `{"mode":"reconcile_checkpoint","authorize_checkpoint_advance":true}` — CAS revision bump only when recovery **completed** and anchors persisted.
   - Unsupported modes (e.g. `plan`) return **400**.
5. Prove **required anchor accessions** appear in recovered evidence.
6. Fresh **page-0** observation + **CAS rebase** of `sec_edgar_sync_state` (separate owner SQL/RPC step — not blind reset).
7. Single ordinary **dry_run** → **write**; then **`resume_sec_edgar_ingestion_v1`** with documented pause evidence.

**Preserved:** existing filing rows, accession dedupe, rate limits, User-Agent policy, canonical checkpoint until reconciliation.