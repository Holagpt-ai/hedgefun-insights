# Batch H.3 — SEC checkpoint gap recovery (owner activation)

**Current production (Dec 13, 2026):** Ledger **96**. PR **#333** is deployed. Recovery `issuer_direct_oct26_dec03_v1` is **2/39**. October 26 and October 27 are complete (**224** and **468** Catalyst insertions). Cumulative Catalyst insertions **692**. Stored SEC Catalyst filing rows **1,146**. Recovery insertion ledger **0**. Checkpoint revision **15**. **82** historical anchors, none missing. Reconciliation is unreconciled. Ingestion is paused. Consecutive failures **4**. No active lease. Job **52** is unchanged. Do not replay **2026-10-26** or **2026-10-27**. Those dates do not have exhaustive issuer-level exclusion diagnostics.

**Group 1 stopped before any write.** The October 28 dry run returned HTTP 422 `ISSUER_UNRESOLVED` for **491** filing entries. The itemised sample is not the classification of the whole date. Evidence: `docs/release/r12-group1-oct28-blocked/` on `6a9b96aa36d9dc500545df0f910ec72070cdb6ec`. October 27 snapshots remain `docs/release/r12-oct27-before-snapshot/` and `docs/release/r12-oct27-after-snapshot/`.

**Group 2 continuation is November 2, 2026, after ISS-076 is applied and both SEC functions are deployed.** `20261213170000` is already on production (ledger **97**); do **not** reapply it. Lovable applies only `20261213180000_r12_issuer_security_attribution_conflict_v1.sql` (ledger **97 → 98**), then deploys `recover-sec-edgar-gap` and `sync-sec-edgar-filings` from the same git revision. Run a fresh November 2 dry run before any write. Do not run a partition between apply and deploy. `ISSUER_LEVEL_MULTI_TICKER`, `AMBIGUOUS_MULTI_CLASS`, and verified-issuer `NO_ELIGIBLE_TICKER` rows must be present in `sec_edgar_issuer_filing_evidence` before the partition can complete. They are not Catalyst insertions and do not change the **692** baseline. `NO_USABLE_TICKER`, an invalid ticker universe, and incomplete provider material still stop the group. Applied `20261213140000` stays unchanged (committed SHA-256 `ae6a3c48632d2731ab6e7927c9bcd92d0ccc4f5c5550552190cab186fb5a8dee`, 19,032 bytes).

Each authorized group:

- At most **5** partitions, in calendar order, one worker.
- Existing SEC request-rate and User-Agent safeguards stay in force.
- Stop on the first provider or database error. Do not continue the group.
- Dry-run, then one authorized write, then confirm the insertion ledger and the partition outcome before the next date.
- Do not advance the checkpoint during partition recovery.
- A weekend or holiday returns explicit `no_index` and does not invent an HTTP status.
- Keep ingestion paused. Do not call resume, extend coverage, or reconcile in these groups.

October 26 and October 27 daily-index rows have no publication timestamp. Leave `accepted_at` and `published_at` null. The October 27 remainder of relevant forms (**1,507** forms, **468** persisted rows) was not refetched; later partitions report out-of-scope and unresolved issuers separately.

**R12 (Dec 12, 2026) — superseded by the production record above:** Engineering reopened. Production checkpoint was then revision **15**, **1/39**, next partition **2026-10-27**. Do not reset `issuer_direct_oct26_dec03_v1`. Do not replay **2026-10-26**. Forward migration `20261212220000_r12_sec_gap_recovery_integrity_v1.sql` was later applied (ledger **95**).

**R12 gates (after merge, Lovable only):**

- **A** Verify recovery row, revision 15, 224 insertions, pause, job 52, no competing lease.
- **B** Apply `20261212220000` if approved; deploy `recover-sec-edgar-gap` and `sync-sec-edgar-filings` only. Keep pause.
- **C** Dry-run then authorized write for **2026-10-27** only. Stop on discrepancy. Revision stays 15.
- **D** Sequential bounded groups through the original window. No uncontrolled loop.
- **E** `extend_sec_edgar_gap_recovery_coverage_v1` only for a finalized cutover date. Do not mark future dates complete.
- **F** `reconcile_checkpoint` requires the write gate, `authorize_checkpoint_advance`, complete partition coverage, and durable fresh-feed bridge evidence bound to the current revision. The atomic RPC is the only checkpoint write. A page-0 overlap is not enough.
- **G** A genuine `sync-sec-edgar-filings` dry run must reach the reconciled checkpoint and record independent validation. Separate owner approval is still required before `resume_sec_edgar_ingestion_v1`. Resume stays blocked until that validation exists. Do not duplicate job 52.

Gates A–F above are the completed October 27 record. The current continuation is the October 28 group at the top of this runbook. Ledger **96** already includes `20261213140000`. October 28 waits on `20261213170000` and the matching two-function deploy.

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