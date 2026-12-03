# Batch H.2 — Economic calendar recurring refresh (owner)

**Status:** **Ingestion source complete** (BLS linked-`<td>` parser #289, Fed FOMC, dedupe, `economic_sync_status`). **Recurring cron OFF**; **Finnhub economic OFF**.

## Source verification (pre-activation)

```powershell
deno test --allow-read supabase/functions/_shared/economic/us-government-economic-ingest_test.ts
```

Fixtures: `fixtures/bls-2026-11-sched-list-official.html`, `fed-2026-december.html`.

## Bounded initial sync (owner)

1. Lovable Edge: deploy **`sync-economic-calendar`** from H.2 Git tip (pick up any handler tweaks).
2. `POST /functions/v1/sync-economic-calendar` with service role / `SYNC_SECRET` — default window (14d past / 45d future) or explicit `from`/`to` for Nov–Dec 2026 acceptance.
3. Verify `economic_sync_status` (`last_success_at`, error class) and UI `useEconomicCalendarMonth` → `ready`.
4. **Idempotent:** repeat POST; row counts stable via `dedupe_key`.
5. **Do not** enable recurring pg_cron until the bounded initial sync above has succeeded and `economic_sync_status` is healthy — same race guard as SEC (initial POST before automation).

## Recurring refresh (owner-only; not enabled in git)

`5 9 * * *` UTC is **not** 09:05 America/New_York (it is 04:05 ET in winter and 05:05 ET in summer). Do **not** use a single fixed UTC minute for “09:05 ET.”

| Item | Recommendation |
| --- | --- |
| Cadence | Daily **09:05 America/New_York** |
| Scheduling pattern | **Option A (recommended):** pg_cron fires hourly (or every 15 minutes) UTC; Edge or SQL gate invokes sync only when local NY time is **09:05** (minute 545), same pattern as `sec_edgar_sync_cron_should_invoke_v1()` ET window. **Option B:** Lovable scheduler with explicit `America/New_York` timezone if the platform supports DST-aware crons. |
| Body | `{}` or bounded rolling window |
| Auth | `service_role` bearer via `net.http_post` |
| Monitor | `economic_sync_status.last_success_at`; alert on `partial_coverage` / `all_failed` |
| Rollback | Unschedule job; prior events **preserved** (no delete-on-failure) |
| Finnhub | Remain **OFF** (`FINNHUB_ECONOMIC_ENABLED` not `true`) unless separately authorized |

Example ET gate (owner implements in SQL or Edge; **not** applied from Cursor):

```sql
-- Illustrative: weekday 09:05–09:06 America/New_York inclusive start, exclusive end+1min
SELECT
  EXTRACT(ISODOW FROM (now() AT TIME ZONE 'America/New_York')) BETWEEN 1 AND 5
  AND EXTRACT(HOUR FROM (now() AT TIME ZONE 'America/New_York')) = 9
  AND EXTRACT(MINUTE FROM (now() AT TIME ZONE 'America/New_York')) = 5;
```

## Deploy

- **Edge only:** `sync-economic-calendar` — **no** SQL reapply (Calendar V4 migrations **0068–0072** / ledger applied).