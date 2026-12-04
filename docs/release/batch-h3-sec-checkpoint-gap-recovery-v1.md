# Batch H.3 — SEC checkpoint gap recovery (owner activation)

**Do not** repeat the Dec 3 twenty-page Latest Filings dry run. **Do not** call `resume_sec_edgar_ingestion_v1` until recovery reconciles to **fresh** Latest Filings anchors and validation succeeds.

## Production context (H.2 activation)

- Auto-paused **2026-10-26 16:00 UTC** (3× rate limit).
- Ledger **79** applied; resume RPC **uncalled**; `consecutive_failures` **4** after Dec 3 dry run.
- **CHECKPOINT_GAP:** 82 anchors not in 2,000-entry Latest Filings scan.
- Job **52** active; **`ingestion_paused` true**.

## Executable activation sequence (Windows PowerShell)

1. **Keep ingestion paused** — confirm `ingestion_paused=true` on `sec_edgar_sync_state`; do not enable job **52** overlap with recovery (recurring sync returns `RECOVERY_IN_PROGRESS` until reconciled).

2. **Apply SQL** (Lovable, after ledger **79**): `20261204180000`, `20261204190000`, `20261204200000`.

3. **Deploy Edge:** `recover-sec-edgar-gap`, updated `sync-sec-edgar-filings`.

4. **Bootstrap + partitions (write):** for each date **2026-10-26** … **2026-12-03** (≤ yesterday UTC for index finalization):
   - Dry-run preview (no DB writes):  
     `{"mode":"dry_run","partition_date":"YYYY-MM-DD"}`
   - Authorized write:  
     `{"mode":"write","partition_date":"YYYY-MM-DD"}` with `SEC_EDGAR_WRITE_ENABLED=true`

5. **Verify coverage:** `{"mode":"status"}` — all partitions completed; `anchors_missing` empty when historical anchors are present in DB or recovered.

6. **Reconcile to fresh anchors** (not historical gap anchors):  
   `{"mode":"reconcile_checkpoint","authorize_checkpoint_advance":true}`  
   Fetches Latest Filings page 0, verifies overlap with recovered gap-window filings, CAS-advances checkpoint revision with **fresh** anchors. **Does not** set `last_success_at` (pause preserved).

7. **Genuine no-write validation:** one ordinary `sync-sec-edgar-filings` **`dry_run`** — must reach new anchors (ingestion unblocked after reconcile; write still blocked by pause).

8. **Owner authorization** for controlled resume: `resume_sec_edgar_ingestion_v1` + clear pause policy.

9. **One bounded ordinary write** then restore job **52** only after success.

## Modes

| Mode | Persists state | Lease |
| --- | --- | --- |
| `status` | No | No |
| `dry_run` | No | No |
| `write` | Yes | Yes (atomic RPC) |
| `reconcile_checkpoint` | Yes | Yes |

Unsupported modes (e.g. `plan`) → **400**.

## Preserved

Existing filing rows, accession dedupe, rate limits, User-Agent, historical anchors in `historical_anchor_accessions`, pause until validation + authorized resume. No manual checkpoint SQL outside `reconcile_checkpoint`.