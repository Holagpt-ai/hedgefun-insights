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
