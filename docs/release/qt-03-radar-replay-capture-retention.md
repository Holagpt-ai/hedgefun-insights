# QT-03 genuine replay capture retention

December 29 Lovable Cloud readback at 18:40 UTC found that real persisted triggers exist but their original candidate generation is overwritten. December 21 had 3,519 HOD_BREAK records; current generation 8e495065-2eef-4bc1-b9e3-e31d0bbb2ef8 contained 176 rows and zero qualifying candidates. The permanent trigger log has no price, VWAP, or high. No complete capture was recovered. Scanner alert metadata and later trigger breakdown were not inspected because Lovable credits ran out.

The migration `20261229185000_qt03_radar_replay_capture_v1.sql` preserves complete qualifying same-generation geometry as private evidence at event insertion, associates feed-state telemetry when the corresponding generation is written, and follows existing event retention. It does not backfill, activate AI Trader, request bars, or change scanner qualification. Production migration is pending authorization and appropriate database verification.

After approved migration, retrieve one earliest complete candidate using a privileged read-only session:

```sql
select jsonb_build_object(
  'symbol', symbol, 'generation_id', generation_id,
  'trading_date', trading_date, 'session_kind', session_kind,
  'event_type', event_type, 'event_at', event_at
) as event, candidate, market_data_provider, market_data_feed_mode,
feed_telemetry_stale
from public.radar_v22_replay_capture_v1
where market_data_feed_mode = 'delayed'
  and market_data_provider in ('massive', 'polygon')
  and feed_telemetry_stale is false
order by event_at asc
limit 1;
```

Verify the feed entitlement and market session hours independently, then fetch canonical adjusted 1-minute bars for the exact ticker and session. Pass the persisted event and candidate plus the delayed tape and known venue to the existing `serializeRadarReplayCapture` converter. Run existing native offline replay and reconcile fills, fees, and realized P&L. Never relabel a non-delayed/unknown feed or construct a synthetic replacement. If the first capture is empty or rejected, report that fact.

No production deployment, migration, permission, or runtime change performed. Historical replay remains open until one genuine filled capture reconciles.

## December 29 migration verification

Applied the repository's entire isolated Radar PostgreSQL migration chain (bootstrap, 17 prerequisite migrations, QT-03 migration) in disposable PostgreSQL 19.0. Exercised the actual `replace_radar_v22_candidates_v1` RPC. Four targeted checks passed: complete qualifying same-generation capture and feed telemetry while excluding partial, below-HOD and non-trigger rows; survival across generation replacement and idempotent duplicate event; private access; event deletion cascade. No production data was used. Deployment still requires Lovable Cloud production source/schema parity and post-apply readback. #410 merged at `73e64fe7d02ddd0bcbaf288603c46504fbeeb9fe` and Vercel deployment `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` is READY.


## 2026-12-29 — SEC-01 Calendar recovery and QT-03 genuine replay closeout

- **SEC-01 Calendar filing visibility: CLOSED for the reported Dec 28 defect.** Existing #410 Vercel production release `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` recovered without further changes. Signed-in live Calendar shows 27,465 displayed month catalysts, 1,265 deduplicated Dec 28 events, ADTN Form 8-K with SEC EDGAR source and linked accession `0001193125-26-508891`, and “Show more events (20 of 1265).” The public HTTP RPC separately returned 200, 500 rows, total 1,274 in 3.65 seconds. The prior transient retrieval error was not reproduced; its precise transport cause is unverified. No new patch, release, or SEC ingestion/checkpoint/scheduler changes.
- **QT-03 genuine filled offline replay: PASS / CLOSED.** Earliest retained qualifying SGOV VWAP_RECLAIM event `13412070-b1cc-4581-9d53-5aae0cc7ecfd`, event 18:42:00 UTC, detection 18:57:04.428 UTC, price/HOD 100.39, VWAP 100.38675013729059, LOD 100.38; production capture telemetry Polygon/delayed/non-stale with complete geometry. Canonical adjusted minute tape HTTP 200 at 19:15:29 UTC; 270 regular-session bars from 14:30 UTC through completed 19:00 UTC, preselected replay horizon, every bar at least 15 minutes old. Provider delay response header was `unknown`; not treated as an entitlement claim. December 11 account dashboard previously reported Stocks Starter; Massive's published plan independently lists delayed minute aggregates (https://massive.com/pricing). Current account subscription and redistribution license were not freshly reverified; no licensing/real-time activation. Provider reference returned XNYS, confirmed by issuer (https://www.ishares.com/us/literature/press-release/blackrock-exchange-transition-pr-stamped.pdf); ordinary NYSE session hours from https://www.nyse.com/trade/hours-calendars.
- Native worker from current main, Nautilus 1.231.0, run `a30d2eea-351b-4734-ae73-17f99b06fa78`: BUY 124 @ 100.39 at 18:58 UTC, SELL 124 @ 100.38 at 19:00 UTC (replay_end, not market close); fee 0.62 per fill; gross -1.24, fees 1.24, net -2.48, ending cash/equity 24,997.52, no remaining position, zero rejected signals, eight lifecycle events and reconciliation true. Independent arithmetic matched. Capture/export/result SHA-256 respectively `43a9ddd3398e778cb010783d7eec33b8d4e83c926aab92bb88d4e6dc7133c6e0`, `5bf2cd6d0f75699409fd556b3341a036e87392507e11788a512b3aab3d0430c0`, `ecbc6b8e39c0db5e91f792851c5cd389c9969978a9791802f745bd537bf5c9ba`. Tape SHA-256 `f85711b954b4ff8410d4440ac7f7ec7686ca670eb3ae70b798e4feef29f7e7c9`; raw licensed input not added to repo. Existing migration is already live; do not reapply; managed ledger registration remains separately unverified. No hosted worker, AI Trader activation, broker, or actual money movement.

