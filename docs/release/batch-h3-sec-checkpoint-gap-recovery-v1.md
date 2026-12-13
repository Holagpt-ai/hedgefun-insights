# Batch H.3 — SEC checkpoint gap recovery (owner activation)

**R12 (Dec 12, 2026):** Engineering reopened. Production checkpoint remains frozen at revision **15**, **1/39**, next partition **2026-10-27**. Do not reset `issuer_direct_oct26_dec03_v1`. Do not replay **2026-10-26**. Forward migration `20261212220000_r12_sec_gap_recovery_integrity_v1.sql` is **not applied** (ledger stays **94** until owner apply → **95**).

**R12 gates (after merge, Lovable only):**

- **A** Verify recovery row, revision 15, 224 insertions, pause, job 52, no competing lease.
- **B** Apply `20261212220000` if approved; deploy `recover-sec-edgar-gap` and `sync-sec-edgar-filings` only. Keep pause.
- **C** Dry-run then authorized write for **2026-10-27** only. Stop on discrepancy. Revision stays 15.
- **D** Sequential bounded groups through the original window. No uncontrolled loop.
- **E** `extend_sec_edgar_gap_recovery_coverage_v1` only for a finalized cutover date. Do not mark future dates complete.
- **F** `reconcile_checkpoint` requires the write gate, `authorize_checkpoint_advance`, complete partition coverage, and durable fresh-feed bridge evidence bound to the current revision. The atomic RPC is the only checkpoint write. A page-0 overlap is not enough.
- **G** A genuine `sync-sec-edgar-filings` dry run must reach the reconciled checkpoint and record independent validation. Separate owner approval is still required before `resume_sec_edgar_ingestion_v1`. Resume stays blocked until that validation exists. Do not duplicate job 52.

Do not activate recovery from this runbook while the engineering PR is still open. The current procedure starts at the existing checkpoint and **2026-10-27**. Ledger **94** stays in place until the approved apply.

Catalyst distribution stays frozen (R05 backlog unchanged).

**Do not** repeat the Dec 3 twenty-page Latest Filings dry run. **Do not** call `resume_sec_edgar_ingestion_v1` until recovery reconciles to **fresh** Latest Filings anchors and an independent dry run succeeds.

## Production context (H.2 activation)

- Auto-paused **2026-10-26 16:00 UTC** (3× rate limit).
- Ledger **79** applied; resume RPC **uncalled**; `consecutive_failures` **4** after Dec 3 dry run.
- **CHECKPOINT_GAP:** 82 anchors not in 2,000-entry Latest Filings scan.
- Job **52** active; **`ingestion_paused` true**.

## Historical activation sequence — superseded, do not execute

The steps below describe the original December bootstrap. They are not the current procedure. Do not apply the already-applied recovery migrations again, do not bootstrap a new recovery row, and do not process 2026-10-26.

## Executable activation sequence (Windows PowerShell) — historical record only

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