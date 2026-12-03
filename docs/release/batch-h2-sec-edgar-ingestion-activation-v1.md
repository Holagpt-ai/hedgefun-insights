# Batch H.2 — SEC EDGAR ingestion activation (owner)

**Status:** **Source ready** — pause/latch/circuit breaker implemented; **production activation not executed** from Cursor.

## Pause mechanism (existing)

| Control | Location |
| --- | --- |
| Write gate | `SEC_EDGAR_WRITE_ENABLED=true` on Edge `sync-sec-edgar-filings` |
| Manual / auto pause | `sec_edgar_sync_state.ingestion_paused` (`manual` or `consecutive_failures` after **3** errors) |
| Resume RPC | `resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings')` — **H.2 migration** also clears `consecutive_failures` |
| Cron | Job **52** `*/30 * * * *` UTC + `sec_edgar_sync_cron_should_invoke_v1()` ET window |

**Not the same path:** `sync-catalyst-sec` intel bot — separate flags.

## Pre-resume checklist (required)

Before calling `resume_sec_edgar_ingestion_v1` or clearing `ingestion_paused`:

1. Record **`ingestion_pause_reason`**, **`ingestion_paused_at`**, and the last **3** qualifying failures from `sec_edgar_sync_runs` (status, error class, checkpoint gap evidence).
2. Confirm root cause is fixed (checkpoint gap, flag/env, upstream EDGAR outage) — resume **does not** repair data by itself.
3. Migration **`20261204130000_resume_sec_edgar_reset_failures_v1.sql`** (applies after **`20261204120000`** on greenfield; unmerged PR renames pre-applied timestamp **`20261203210000`** — do **not** replay production history).

## Bounded initial sync (after owner authorization)

1. **Read-only Lovable:** `sec_edgar_sync_state`, last 20 `sec_edgar_sync_runs`.
2. If `ingestion_paused` or `WRITE_DISABLED` — fix root cause (checkpoint gap, flags), complete pre-resume checklist, then:
   - `SELECT resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings');` (service_role only; **no** anon/authenticated execute)
3. **Dry run:** `POST` `sync-sec-edgar-filings` `{"mode":"dry_run"}` — confirm `ingestion_paused` false, no `CHECKPOINT_GAP`.
4. **Write:** `{"mode":"write"}` once; verify `last_success_at` and new filings rows (accession identity).
5. **Re-enable cron job 52** only after bounded initial sync succeeds — keep `sec_edgar_sync_cron_should_invoke_v1()` so automation does not race the first write pass.

## Rollback

- Re-pause: `UPDATE sec_edgar_sync_state SET ingestion_paused=true, ingestion_pause_reason='manual' WHERE stream_key='issuer_direct_latest_filings';`
- Disable writes: `SEC_EDGAR_WRITE_ENABLED` unset/false on Edge.

## Security contract (unchanged)

- `resume_sec_edgar_ingestion_v1`: **SECURITY DEFINER**, `search_path = public`, **service_role** execute only.
- Resume affects **`issuer_direct_latest_filings`** stream only; other checkpoint state untouched.

## Deploy (owner)

- Lovable: apply SQL **`20261204130000`** only if resume latch fix approved; redeploy **`sync-sec-edgar-filings`** from H.2 integration source when code changes land.
- **No** unrestricted historical backfill; **no** checkpoint blind reset.