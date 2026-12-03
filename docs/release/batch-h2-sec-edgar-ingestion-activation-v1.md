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

## Bounded initial sync (after owner authorization)

1. **Read-only Lovable:** `sec_edgar_sync_state`, last 20 `sec_edgar_sync_runs`.
2. If `ingestion_paused` or `WRITE_DISABLED` — fix root cause (checkpoint gap, flags), then:
   - `SELECT resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings');` (after migration **20261203210000** apply)
3. **Dry run:** `POST` `sync-sec-edgar-filings` `{"mode":"dry_run"}` — confirm `ingestion_paused` false, no `CHECKPOINT_GAP`.
4. **Write:** `{"mode":"write"}` once; verify `last_success_at` and new filings rows (accession identity).
5. **Re-enable cron** only if job 52 was disabled — do not change schedule from Cursor.

## Rollback

- Re-pause: `UPDATE sec_edgar_sync_state SET ingestion_paused=true, ingestion_pause_reason='manual' WHERE stream_key='issuer_direct_latest_filings';`
- Disable writes: `SEC_EDGAR_WRITE_ENABLED` unset/false on Edge.

## Deploy (owner)

- Lovable: apply SQL **20261203210000** only if resume latch fix approved; redeploy **`sync-sec-edgar-filings`** from H.2 integration source when code changes land.
- **No** unrestricted historical backfill; **no** checkpoint blind reset.