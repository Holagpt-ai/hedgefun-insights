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

## Recurring refresh (owner-only; not enabled in git)

| Item | Recommendation |
| --- | --- |
| Cadence | Daily **09:05 ET** (`5 9 * * *` UTC approximate — align in Lovable pg_cron) |
| Body | `{}` or bounded rolling window |
| Auth | `service_role` bearer via `net.http_post` |
| Monitor | `economic_sync_status.last_success_at`; alert on `partial_coverage` / `all_failed` |
| Rollback | Unschedule job; prior events **preserved** (no delete-on-failure) |
| Finnhub | Remain **OFF** (`FINNHUB_ECONOMIC_ENABLED` not `true`) unless separately authorized |

## Deploy

- **Edge only:** `sync-economic-calendar` — **no** SQL reapply (Calendar V4 migrations **0068–0072** / ledger applied).