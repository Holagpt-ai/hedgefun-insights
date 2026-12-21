# Data and services

Postgres, Auth, and Edge Functions belong to Supabase project **`zcjptaolpumhtlwhlemq`**, which is **managed within Lovable Cloud**. Schema changes ship as timestamped files in `supabase/migrations/` in git; **production apply and Edge deploy execution** are Lovable Cloud responsibilities. Cursor owns the repo source, tests, and PRs to GitHub `main`. Production apply state is not stored in git. See `docs/DEPLOYMENT_STATUS.md`.

Do not default to personal Supabase dashboard or CLI access for production. If a management action is needed in production, route it through Lovable Cloud and report any capability gap explicitly.

`drizzle/migrations/` mirrors selected changes for alternate tooling. It is not the production history (`docs/migration-drizzle-supabase-notes.md`).

## Edge Functions

Present under `supabase/functions/` on `main`:

| Area | Functions |
| --- | --- |
| Market data | `market-data`, `refresh-market-data`, `sync-stocks`, `sync-etfs`, `sync-indexes`, `sync-ticker-details`, `sync-ticker-search`, `sync-market-caps`, `sync-market-calendar`, `backfill-sectors` |
| Screeners and Radar | `sync-screener-data`, `sync-screener-stocks`, `sync-screener-52w-baselines`, `radar-worker-bridge`, `radar-historical-context`, `sync-after-hours-movers`, `get-pre-market-workspace` |
| Catalyst and SEC | `sync-catalyst-events`, `sync-catalyst-news`, `sync-catalyst-sec`, `sync-catalyst-ir`, `sync-catalyst-company-events`, `sync-catalyst-reactions`, `sync-catalyst-reconcile`, `sync-catalyst-attribution-correction`, `sync-catalyst-run-recovery`, `sync-sec-edgar-filings` |
| Watchlist and briefs | `get-watchlist-data`, `analyze-watchlist-tickers`, `analyze-watchlist-tickers-v2`, `run-watchlist-analysis-v2-batch`, `build-watchlist-rvol-baselines-v2`, `generate-daily-brief`, `get-daily-brief`, `brief-dispatch`, `evaluate-user-price-alerts` |
| AI | `chat`, `homepage-intelligence`, `mcp` |
| Reference | `sync-news`, `sync-market-news`, `sync-earnings`, `sync-earnings-finnhub`, `invoke-sync-earnings`, `sync-ipos`, `sync-ipo-calendar`, `sync-ipo-news`, `sync-historical-ipos`, `get-stock-history`, `get-corporate-actions`, `sitemap` |
| Billing, mail, game | `stripe-checkout`, `stripe-portal`, `stripe-webhook`, `newsletter-welcome`, `newsletter-unsubscribe`, `newsletter-manage`, `game-join`, `game-trade`, `game-sync-prices` |

`mcp` is generated from `src/lib/mcp/` by `@lovable.dev/mcp-js` `0.20.0`. Manifest: `.lovable/mcp/manifest.json`. Tools: `search_stocks`, `get_stock_quote`, `get_market_movers`, `get_market_news`.

## Workers

| App | Config | Role |
| --- | --- | --- |
| `stocksist-radar-v22-worker` | `fly.radar.toml` | 52-week baseline publisher and Radar V2.2 feed. Image from `services/scanner-stream-worker`. |
| `stocksist-historical-backfill-job` | `fly.historical-backfill.toml` | One-shot historical catch-up. Image from `services/historical-backfill-job`. |
| `stocksist-sec-egress-gateway` | `services/sec-egress-gateway/fly.toml` | Fixed-path SEC fetch. Not a general proxy. |
| `stocksist-ai-trader-shadow-worker` | `services/ai-trader-shadow-worker/fly.toml` | Shadow cycles. Writes nothing while operating mode is `OFF`. Deferred. |
| `stocksist-nautilus-paper-worker` (scaffold) | `services/nautilus-paper-worker/fly.toml` | Delayed paper replay CLI with Stage A fixture replay and opt-in native BacktestNode replay from a bounded Stocksist export. The development viewer opens result files locally. Pytest runs in Docker. **Not deployed.** No production writes. |

Radar and historical jobs call `radar-worker-bridge` with `RADAR_WORKER_SECRET`. They do not receive `SUPABASE_SERVICE_ROLE_KEY`.

V2 publication RPC `replace_radar_v22_candidates_v1` (pending `20261110193000`) writes live rows to `radar_v22_candidates` and, on empty `session_kind='closed'`, copies the last same-date generation into `radar_v22_closed_snapshot` by **named column**. Carryover archive triggers on that table remain `archive_radar_carryover_snapshot`. Do not use `SELECT c.*` for the snapshot insert: production candidates have 62 columns and the snapshot table 64, with attnum 48/49 occupied by `promotion_reason`/`radar_event_lifecycle` on candidates vs `snapshot_kind`/`captured_at` on the snapshot.

## Client domains

| Area | Source |
| --- | --- |
| Scanner / Radar | `src/lib/screeners/`, `src/lib/radar/`, `src/pages/dashboard/Screeners.tsx` |
| Catalyst | `src/lib/catalyst/`, `src/pages/dashboard/Catalyst.tsx` |
| Historical / repeat movers | `src/lib/repeat-movers/`, `scripts/historical/` |
| SEC attribution | `src/lib/catalyst/sec-edgar-events.ts`, `supabase/functions/_shared/sec-edgar/` |
| Watchlist and inboxes | `src/lib/watchlist-v2/`, `src/pages/dashboard/AMInbox.tsx`, `PMInbox.tsx`, watchlist pages |
| Action Center | `src/pages/dashboard/ActionCenter.tsx`, `src/lib/action-center/` |
| AI Analyst | `src/pages/dashboard/AIAnalyst.tsx`, `src/lib/ai-analyst/`, `supabase/functions/chat/` |
| Journal | `src/journal/` |
| Homepage | `src/pages/Index.tsx`, `src/lib/homepage/`, `homepage-intelligence` |
| Charts / visual intelligence | `src/lib/chart/`, `src/components/charts/`, `src/lib/visual-intelligence/`. Client bars still come from `market-data` aggregates (15-minute delayed). |
| Operations Control Center | `src/lib/ops/`, `src/pages/admin/AdminOperationsPage.tsx`. Reads `screener_feed_state`, `radar_v22_feed_state`, and the admin-only RPC `get_ops_scanner_diagnostics_v1` (Batch 213 migration `20261106200000`, not applied until Lovable Cloud approval). |
| Public mover tabs | `src/lib/markets/movers-integrity.ts`, `src/pages/markets/PremarketPage.tsx` |

## Chat catalyst contract

`chat` builds its system prompt in `supabase/functions/chat/index.ts`. Current-catalyst packets go through `buildAnalystIntelligencePromptBlock` in `supabase/functions/chat/analyst-intelligence-delivery.ts`.

- The packet is symbol-aware. Priority facts without both `sourceUrl` and `statement` are dropped.
- Serialized intelligence JSON is capped at 4500 characters (`ANALYST_INTELLIGENCE_MAX_CHARS`), matching `src/config/ai-analyst-intelligence.config.ts`.
- The prompt separates verified filings, confirmed catalyst rows, unverified headlines, historical context, and missing evidence. It tells the model not to describe the packet as a real-time feed.
- If the bounded packet cannot be built, `chat` logs the error and sends an empty intelligence block.
- Non-catalyst prompts keep the existing chat path. The priority block is omitted unless the packet is in current-catalyst mode.
- This repository change does not deploy `chat`. Production behavior changes only after an approved Edge deploy of `chat` and the `_shared/ai-analyst` modules it imports.

## Gates

- SEC scheduled ingestion was historically activated as cron job 52. See `docs/DEPLOYMENT_STATUS.md`. `docs/sec-edgar/unapplied-cron.sql` is a leftover draft, not the live schedule. An app merge does not reapply it.
- `docs/sec-edgar/gate-i3-activation-readiness.md` is the pre-activation procedure. It is not a current live-state reading.
- Catalyst source rows stay off until the activation sequence is approved.
- SEC gateway transport stays off until `SEC_TRANSPORT_MODE=gateway` is set on `sync-catalyst-sec`.

Current pause flags, the write flag, and the latest SEC checkpoint were not re-read for this record.

### Radar replay capture

The development-only Strategy Lab accepts an offline capture with `schema_version: "1"`, `data_delay: "delayed"`, a venue MIC, and three records:

| Capture field | Source and required fields |
| --- | --- |
| `event` | Persisted Radar V2 event: `symbol`, `generation_id`, `trading_date`, `session_kind`, `event_type`, `event_at`. Supports market-session `HOD_BREAK` and `VWAP_RECLAIM`. |
| `candidate` | Original Radar V2 candidate with matching identity, generation and session, plus `last_price`, `last_price_at`, `session_vwap`, `session_high`, `session_low`, `geometry_partial`, `vwap_partial`, `provider_as_of`, `updated_at`. Geometry and VWAP must be complete. |
| `minute_bars` | Delayed canonical chart bars: `symbol`, `interval: "1m"`, `data_delay: "delayed"`, `session_open_utc_ms`, `session_close_utc_ms`, and `bars` using the canonical OHLCV shape. |

Candidate `updated_at` controls replay decision eligibility. The viewer converts the capture locally to the existing native replay export. The worker accepts the downloaded file through `stocksist-paper-replay --native --replay-export FILE --output result.json`.
