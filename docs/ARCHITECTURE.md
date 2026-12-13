# Architecture

Stocksist is a Vite React SPA with a Supabase backend and a few long-running Fly workers. Production web traffic is served by Vercel at `https://stocksist.com`. The Supabase project (`zcjptaolpumhtlwhlemq`) is **managed in Lovable Cloud**; GitHub `main` holds the authoritative backend source.

**Lovable source forward-sync (Batch 211 proposal):** GitHub `main` remains authoritative. Lovable's connected branch is `cursor/lovable-sync-from-main-20261024`; it has its own Drizzle/metadata/generated overlay. `.github/workflows/lovable-source-forward-sync.yml` uses `scripts/lovable-sync/forward-sync.mjs` to check main ancestry and a narrow overlay allowlist, perform a disposable-worktree ordinary merge, and (only after separate owner activation of `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true`) push a normal fast-forward to the integration branch. Conflict, unknown history, unauthorized drift or concurrent changes fail closed. Lovable editor parity and Edge/Fly/Vercel deployment parity remain separate checks; the controller never deploys. See `docs/release/batch211-lovable-source-forward-sync-v1.md`.

**Unified Release Control (Batch 210):** Immutable **release intent** manifests and append-only **deployment attestation** JSON live under `docs/release/manifests/` (validated against `schema-v1.json` / `schema-attestation-v1.json` via `scripts/release-control/validate-release-manifest.mjs`); integrity rules and duplicate-sequence checks are in `scripts/release-control/manifest-integrity-check.mjs`. Read-only verification: `scripts/release-control/verify-release.mjs` (writes `.urc-verify/`), invoked by `scripts/release-control/ci-verify.mjs` when **`URC_MANIFEST_PATH`** points at an allowed `docs/release/manifests/*.json` path (GitHub Actions workflow passes this via `env`, not shell-interpolated inputs; `permissions: contents: read`). Edge closure hashing walks **git blobs** at pinned SHAs only. Git evidence proves **repository** content at a commit, not the live Edge/Vercel/Fly runtime unless separately attested (**ISS-039**); manual attestations keep runtime **UNKNOWN**.

```text
Browser (Vercel SPA — stocksist.com)
  -> Supabase Auth (Lovable Cloud / project zcjptaolpumhtlwhlemq)
  -> Supabase Edge Functions (market data, screeners, catalyst, SEC, watchlist, chat, sitemap, MCP)
  -> Postgres (schema from supabase/migrations in git; apply via Lovable Cloud)

Fly stocksist-radar-v22-worker
  -> Massive / Polygon feed
  -> Edge radar-worker-bridge
  -> Postgres

Fly stocksist-historical-backfill-job (one-shot)
  -> same bridge
  -> Postgres

Fly stocksist-sec-egress-gateway
  -> SEC HTTPS only, when Catalyst is switched to gateway transport

Fly stocksist-ai-trader-shadow-worker
  -> shadow runtime; operating mode OFF; deferred product
```

## Frontend

- Entry: `src/App.tsx` (React Router 6). Layouts: public, dashboard, smart (auth-aware), admin, standalone chart and newsletter.
- Heavy dashboard and public research routes load via `React.lazy` in `src/lazyPages.ts` with `Suspense` and `RouteLoadingFallback` in `App.tsx` (dashboard trader surfaces, journal, admin, chart, heatmap, inboxes, stock/ETF detail, screener, movers, watchlist, news, earnings, articles). Auth and entitlement wrappers stay on the route tree; lazy loading only defers JS download.
- Brand and canonical origin: `src/config/brand.ts`, `seo-boundaries.ts`, `src/config/seo.ts`.
- Screeners and Radar UI read worker output and Edge helpers under `src/lib/screeners/` and `src/lib/radar/`.
- Public `/markets/premarket` reads the same provider gainers and losers snapshot as the regular mover tabs. A row stays on that tab only when the observation timestamp is inside the 4:00–9:30 a.m. ET premarket window. Regular-session prints stay on the gainers and losers tabs. Missing premarket volume stays blank. The table does not invent RVOL or catalyst.
- Catalyst UI: `src/pages/dashboard/Catalyst.tsx` and `src/lib/catalyst/`.
- AI Analyst UI: `src/pages/dashboard/AIAnalyst.tsx`. Chat execution is the `chat` Edge Function.
- Journal UI: `src/journal/` mounted at `/dashboard/journal`.
- Operations Control Center (Batch 212): `/admin/operations`, `src/pages/admin/AdminOperationsPage.tsx`, read-only adapters and classifiers in `src/lib/ops/`. Reads `screener_feed_state`, `radar_v22_feed_state` (existing SELECT grants), public GitHub REST, and bundled attestations; no writes. Service-role-only job rows and Edge logs show as Unknown. Publication freshness (`synced_at`) is independent of provider freshness. Persisted `provider_as_of` is Polygon snapshot `updated`; during an extended session that clock alone is unverified quote age. Radar diagnosis keeps checkpoint age, provider-event age, `last_receive_at`, and `v2_synced_at` separate, and treats `feed_stale` as the only stored evidence of an intentional V2 pause. A Fly attestation digest is the last attested deployment, not proof of the process running now.
- MCP tool source: `src/lib/mcp/`. The deployed handler is the generated file `supabase/functions/mcp/index.ts`.

## Backend

- Supabase project id in repo config: `zcjptaolpumhtlwhlemq` (`supabase/config.toml`). Production Supabase operations (deploy Edge Functions, apply migrations, secrets, logs) run through **Lovable Cloud**, not a separate personal Supabase account by default.
- **Cursor / GitHub:** backend code, migrations as files, Edge Function source, tests, and PRs to `main`.
- **Lovable Cloud:** executes production Supabase deploys and configuration against that project.
- **Vercel:** hosts the public SPA at `https://stocksist.com`.
- Edge Functions live in `supabase/functions/`. Shared code is `supabase/functions/_shared/`.
- The Radar worker image is `services/scanner-stream-worker` (`fly.radar.toml`). It publishes the 52-week baseline and, while it holds the lease, the Radar V2.2 board. It does not hold the service-role key. V2 replace (`replace_radar_v22_candidates_v1`) copies closed-session rows into `radar_v22_closed_snapshot` with **named columns** (pending `20261110193000`); `SELECT c.*` is unsafe because snapshot metadata columns sit at different physical ordinals than later candidate attributes.
- Historical catch-up is `services/historical-backfill-job` (`fly.historical-backfill.toml`). Queue uses exclusive symbol cursor `HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL` over sorted eligible tickers; deferred identity outcomes skip windows without discarding eligibility; wrap-once yields `queue_cycle_exhausted`. Orchestration scripts live in `scripts/historical/`; campaign state, journal, backups, run log and the shared lock live in the external store `%LOCALAPPDATA%Stocksisthistorical-campaign<campaignId>` (never a worktree). A failing worker emits `catch_up_failed`; the orchestrator halts `worker_failed` and the owner retires the execution explicitly (`docs/historical-intelligence/historical-operational-reliability-v2.md`). Worker stays one-shot / preflight-gated until owner activation.
- **Behavior profiles** are derived aggregates in `security_behavior_profiles`, built client-side in `src/lib/behavior-profile/` from existing daily history and episodes. Production activation uses `scripts/historical/behavior-profile-recompute-prod.ts` via **radar-worker-bridge** (preferred) or direct Postgres + `behavior_profile_*_v1` RPCs; it does not run inside the Fly catch-up worker and does not fetch market data (`docs/historical-intelligence/behavior-profile-activation-v1.md`).
- SEC egress is `services/sec-egress-gateway`. Catalyst remains on direct Supabase egress until `SEC_TRANSPORT_MODE=gateway` is set. That switch is not part of ordinary app merges.
- AI Trader shadow orchestration is `services/ai-trader-shadow-worker`. Product work is deferred.

## Request paths that matter

| User action | Path |
| --- | --- |
| Public page | Vercel rewrite to `index.html`, except `/sitemap.xml` which rewrites to the `sitemap` Edge Function |
| Dashboard screeners | Client reads Radar/screener data exposed through Edge and Postgres |
| Catalyst page | Client reads catalyst intelligence already stored by sync functions |
| AI Analyst | Client calls `chat`. Current-catalyst questions attach a bounded evidence packet; other questions use the same function without that priority block |
| Watchlist | `get-watchlist-data` and watchlist analysis functions |
| Pre-market / after-hours | `get-pre-market-workspace`, `get-daily-brief`, inbox pages |

Public distribution of stored intel events (ISS-067) uses evidence source type, not the event label. Any evidence row whose registered source is `SEC_FILINGS` stays frozen, including financing and M&A classifications and rows already marked ready. A missing source catalog fails closed. Dry-run and authorized writes load existing public dedupe keys before evaluation. A public upsert is confirmed only when a read-back finds that row's dedupe key. A failed or unconfirmed write stops the page, and the backlog cursor does not move past that candidate. `runIntelDistributionBacklog` pages stored events with an explicit limit and does not refetch providers. The four distribution gates stay off until an operator sets them. Earnings schedule announcements (`earnings_disposition: schedule_announced`, inferred IR text, or announcement date before scheduled earnings date) are rejected for public `earnings` projection; only `results_reported` may publish as `earnings`. Calendar collision checks include scheduled earnings dates, not only the projected announcement date.

## AI Analyst catalyst evidence

The dashboard still calls `chat`. For a current-catalyst question, the client packet and the Edge fresh-search path classify evidence before the model sees it:

- Verified SEC or company filings and confirmed catalyst rows can lead the answer when they match the asked symbol and are current for the session.
- Unverified headlines stay secondary.
- Events older than 45 days are historical context, not today's cause.
- A missing source, timestamp, or figure stays null. The prompt says null means unavailable.
- `supabase/functions/chat/analyst-intelligence-delivery.ts` keeps the serialized packet at or under 4500 characters and keeps sourced priority facts ahead of lower-priority rows.

General questions use the same `chat` function. The priority catalyst block is added only when the packet is in current-catalyst mode. This path does not write Postgres, does not change scanner ranking, and does not change SEC ingestion. Production chat behavior changes only after an approved deploy of `chat`.

## Scanner, Radar, and catalyst surfacing

Volume-first ranking and Radar promotion stay on market momentum. The Fly scanner worker (`services/scanner-stream-worker`) does not fetch catalyst rows for rank or promotion; shared contract `supabase/functions/_shared/radar-v22/scanner-catalyst-surfacing.ts` documents client-side enrichment only.

**Verified free float (Batch H.3 / H.3.1):** `market-data` float requests persist verified free float (not shares outstanding) to `symbol_free_float_observations` with provider provenance and `observed_at`. `sync-screener-data` loads the durable cache and overlays `float_shares` on publish rows (`overlay-verified-float.ts`) before `replace_screener_results_generation_v1` (migration `20261204170000` validates positive `float_shares`; **`20261204210000`** fixes INSERT persistence after production activation defect). No per-symbol provider calls on the screener critical path; empty cache leaves `float_shares` null. Owner-bounded warming: Edge `warm-symbol-free-float` (`warm-free-float-batch.ts`) fills cache misses from current `screener_results` symbols. Handoffs compute `float_turnover` as session-compatible volume ÷ verified float (`capture-late-session-handoffs.ts`, `radar-worker-bridge/handler.ts`). Client surfaces (Stock Detail, Watchlist, Catalyst, AI Analyst) continue to use `useRadarFloatForSymbols` / `verifiedFloatRecordForDisplay` for display freshness.

**SEC checkpoint-gap recovery (Batch H.3 / H.3.1 / H.3.3):** Oct 26–Dec 3 partitions use official daily master indexes (`daily-index.ts`, `gap-recovery-runner.ts`), not unbounded Latest Filings paging. `recover-sec-edgar-gap` store dedupe and accession lookups batch `.in(...)` filters at **100 keys** with encoded-size guards (`gap-recovery-lookup-batching.ts`), aggregate across batches, fail closed on any lookup error, and paginate gap-window accession reads (**ISS-052**). Weekend and federal SEC closure days (`sec-non-publication-calendar.ts`, e.g. **2026-11-11**, **2026-11-26**) complete from the operating calendar **before** an index request. HTTP **403** does not establish closure. Unexpected weekday 404 fails; business-day **403**/**429** are provider errors. Daily master index filing dates accept official compact **YYYYMMDD** as well as ISO dates. Checkpoint reads use the full `sec_edgar_sync_state` projection (`SEC_CHECKPOINT_SELECT_COLUMNS`). Edge `recover-sec-edgar-gap` uses production **`SEC_USER_AGENT`** (same contract as `sync-sec-edgar-filings`). Modes: `dry_run`, `write`, `status`, `extend_coverage`, `reconcile_checkpoint` (explicit `authorize_checkpoint_advance` plus the server write gate). Partition completion goes through `commit_sec_edgar_gap_partition_outcome_v1` under the active lease. Coverage changes only through `extend_sec_edgar_gap_recovery_coverage_v1`. Reconciliation requires complete coverage and durable fresh-feed bridge evidence (`gap-recovery-bridge.ts`, 20-page cap). `resume_sec_edgar_ingestion_v1` stays blocked until a reconciled ordinary dry run records independent validation for the new checkpoint revision. Progress in `sec_edgar_gap_recovery_state`; canonical checkpoint unchanged until reconcile. `sync-sec-edgar-filings` returns `RECOVERY_IN_PROGRESS` while recovery is `pending`/`running` or completed but unreconciled.

**Screener publication (Edge):** Cron-driven `sync-screener-data` evaluates the full provider universe, builds six tab row sets plus `tab_evaluation_evidence`, and atomically replaces a generation via `replace_screener_results_generation_v1`. Before publish, standard-tab rows may receive observation-coherent `rvol_5m` from the current Radar V2 generation (`load-radar-intraday-metric-overlay.ts` / `attach-rvol-5m-to-published-rows.ts`; migration `20261129103000`). **Layer C (ISS-024):** migration `20261116153000` persists the same evidence object on `screener_sync_generation_jobs` at atomic staged publish for historical per-generation audit (not applied until Lovable approves). **Gappers evidence (Batch 191.1):** `split_scale_suppressed_count` separates `impliesSplitScale` gap suppression from true **unresolved** prior-close / open inputs so staged finalize is not blocked by split/CUADS guard false positives (`evaluation-evidence.ts`, `evaluation-evidence-chunk.ts`). Extended-session qualification volume uses observation-session semantics (`session-volume.ts`, D1 / PR **#193**). PR **#194** reduced redundant passes but **17:30/17:35 UTC CPU Time exceeded** before publish (**ISS-034** open). **Batch 190 (Architecture A, gated):** when `SCREENER_SYNC_STAGED=1` and migration `20261028200000` is applied, the same function runs **chunked** evaluation (2200 symbols per invocation) with durable rows in `screener_sync_generation_jobs`, self-continue via `SYNC_SECRET`, then **finalize** merges global top-20 selections and calls the same atomic RPC. Default remains monolithic when `SCREENER_SYNC_STAGED=0`. **Batch 190.15** (canonical SQL `supabase/migrations/20261104230000…`, **reported applied** Lovable Cloud 2026-11-04 via Drizzle **ledger idx 68**; **`supabase_migrations.schema_migrations`** has no matching row — see `docs/migration-drizzle-supabase-notes.md`) returns a small `control` object from advance, publish, and publish-record RPCs. Claim still returns the full job because finalize ranks Gainers/Losers from `all_tickers` and captures lifecycle rows from that universe. Baseline drift during finalize reads generation identity from `screener_52w_baseline_state` only. Runbook: `docs/release/batch190-cpu-safe-screener-sync-v1.md`.

**Session gate (Batch 215):** the staged `cron` action starts a new generation only when `resolveEquitySession` (`_shared/markets/equity-session-control.ts`, plus the `market_session_calendar` exceptions) is scan-eligible.

**Radar tape expectation (R07):** Fly worker WebSocket health uses `_shared/markets/radar-tape-session.ts` (same schedule contract as Edge). `tape_expected` follows scan-eligible phases when 23×5 env flags are set and `OVERNIGHT_SCANNER_PIPELINE_READY` is true; overnight low activity suppresses silent-market delayed downgrade (transport ≠ entitlement failure). Cleanup, reconcile, resume, `continue`, and `finalize` are never gated. The 23×5 overnight phase is modeled but disabled by default. **Batch 221** adds overnight volume/observation semantics while `OVERNIGHT_SCANNER_PIPELINE_READY` stays false. Runbooks: `docs/release/batch215-unified-scanner-session-control-v1.md`, `docs/release/batch221-overnight-scanner-pipeline-v1.md`.

**Penny Continuation V1 (Batches 222–226 + FINAL-06):** Radar **penny panel** stays discovery-only. Evaluator/integration/handoff modules unchanged. **FINAL-06** adds gated post-publish capture (`capture-penny-continuation-from-v22.ts`, `PENNY_CONTINUATION_PUBLISH_ENABLED` default off) on `radar-worker-bridge`, plus AM Inbox badge enrichment via `penny_continuation_handoff_list_active_v1`. Migration `20261112103000_penny_continuation_workflow_handoffs_v1.sql` remains **pending production activation**. Not on `sync-screener-data` critical path or Five Pillars. Runbooks: `batch222`–`batch226`, `final-06-advanced-market-intelligence-v1.md`.

Verified catalyst copy on Screeners, Day Trade Radar, and the Catalyst tab uses:

- `src/lib/catalyst/enrichment.ts` for per-symbol selection, SEC freshness gates, and invalidated-row exclusion.
- `catalystDisplayCategoryFromEvent()` / `catalystDisplayLabelFromEvent()` for SEC EDGAR taxonomy (8-K items, offerings, and so on) instead of generic `sec_filing_news` labels.
- Catalyst tab filters in `src/lib/catalyst/catalyst-filters.ts`, including an **SEC EDGAR** provider chip that does not raise the global feed fetch limit.

Symbol handoffs from Radar to Action Center use `workflowSymbolRoutes()` so `?symbol=` (and optional `securityId`) persist across Screeners → Catalyst → AI Analyst → Watchlist → Journal → Action Center.

### Momentum Radar + catalyst discovery (V2)

Catalyst tab discovery uses existing `catalyst_events` rows only (`catalyst-discovery-priority.ts`): **Market-moving** category filter, **Market-moving priority** vs **Newest** sort, and preserved **SEC EDGAR** provider filter. No fetch limit increase.

Radar news cells distinguish **verified catalyst** vs **historical catalyst context** vs **unverified news** vs unavailable (`radar-momentum-catalyst-context.ts`, `radar-news-display.ts`). Association is display-only and does not affect scanner rank or promotion.

Client-side attribution integrity (Batch 181, tightened in Batch 195.1): `hydrateCatalystEventVerification()` recomputes headline attribution and reconciles overstated persisted classes except for authoritative providers (SEC EDGAR, earnings calendar, company IR). **Nov 27 (PR #283):** Opinion-editorial demotion (Motley Fool, Zacks, etc.) at ingest, UI, **`classifyCatalystPrecedence`** (client + Edge), AI Analyst `scoreCatalystRow` / `rankCurrentCatalysts`. Reuters/Bloomberg factual M&A reporting is **not** demoted. Watchlist V2 separates refresh **request** outcome from **prior analysis** availability. AM/PM brief (`AIBriefCard`): keyed inner **`AIBriefCardScoped`** per `userId:briefType`; generation-scoped in-flight guard; live-clock AM supersession; **authorized** fetch only; in-memory last-good (no `sessionStorage`); opinion-editorial catalyst rows cannot re-promote via headline keyword rules in `classifyCatalystPrecedence` (no cron changes). A headline is a direct issuer event only when that company or ticker is in the opening subject. A later mention stays related-symbol evidence and is not labeled as that symbol's earnings release or press release. Generic identity words such as "pharmaceuticals" and "holdings" do not establish the subject. Editorial sources, including Motley Fool and Zacks, display as News. A verified wire (GlobeNewswire, Business Wire, and the same wire list) or company IR displays as Press Release only for a direct issuer event. `catalystSourceBadge` for `provider="polygon"` uses that same split, so the card source chip and the row category label agree. A related or unverified association does not receive either direct-issuer label. For non-authoritative providers, both unknown `attribution_class` and unknown `ticker_specific` prevent treating the wire name alone as an issuer release; `CatalystDetailPanel` hides EPS and surprise Market Facts for related or unverified issuer associations. Shared labels and publisher/source lines live in `catalyst-attribution-presentation.ts` and `presentation.ts`. Radar recent-news tiers require `headlineQualifiesForTickerScopedNews()`. Watchlist Action Center company_event rows use `watchlist-company-event-attribution.ts` so mismatched headlines are labeled, not implied as direct catalysts.

Day Trade Five Pillars transparency (Batch 182): `buildFivePillarsTransparencyView()` in `src/lib/day-trade/five-pillars-transparency.ts` evaluates price, move, float, participation, and freshness from the same scanner row fields as `day-trade-strategy` and `day-trade-freshness`, merged with persisted `day_trade_qualification_state` for grace, monitoring, and desk lifecycle. Radar detail renders `FivePillarsQualificationSection`. Ranking and desk selection are unchanged.

Desktop Day Trade Radar workspace tabs (Batch 183): `MultiRadarWorkspace` on desktop shows one of Live Radar, Momentum, Historical, Signals, or Settings via `desktop-radar-workspace-tabs.ts`. Existing `RadarPanelBoard` / carryover / repeat-movers components are reused; mobile keeps per-panel tabs. Status rail and qualification counts stay above the workspace.

**Public catalyst calendar (V4):** `/calendar` and `HomepageTradingCalendar` call `public_catalyst_calendar_range_v1` via `fetchPublicCatalystCalendarRange` (no direct guest `catalyst_events` SELECT). Contract in `src/lib/calendar-v4/`. Handoff: `calDate`, `calTab`, `calFilter`. Macro: `economic_events` + `economic_sync_status` (narrow `service_role` grants in creation migrations `20261126180000` / `20261126230000` + idempotent `20261126250000`; singleton init via owner SQL or Edge upsert). `sync-economic-calendar` (Finnhub gated by `FINNHUB_ECONOMIC_ENABLED`; entitlement POST `verify_only`) ingests US government schedules from BLS monthly list pages `https://www.bls.gov/schedule/{year}/{MM}_sched_list.htm` (replaces retired `news_release/current_year.htm`) plus Federal Reserve monthly `newsevents/{year}-{month}.htm`. Activation runbook: `docs/release/catalyst-calendar-v4-production-activation-v1.md`. Production activation **reported 2026-11-29** (ledger **0067–0073**); TRUNCATE remediation `20261128180000` applied as **0067** (separate historical **56**-combination finding preserved).

**Account, newsletter, commercial foundation (Batch 6 / R08):** `/account` and `/account/billing` use `buildSubscriptionPresentation()` (`src/lib/commercial/`). Public newsletter signup requires explicit consent (`newsletter-welcome`). Authenticated newsletter status and subscribe/unsubscribe use Edge `newsletter-manage` (JWT). Client `src/lib/payments/` `PaymentProvider` remains **null**; SPA self-service requires `VITE_SELF_SERVICE_BILLING_ENABLED` **and** a registered provider. **R08** adds provider-neutral Edge `_shared/commercial/` (trusted plan catalog, server activation gates, idempotent webhook processor) and entrypoints `commercial-checkout` / `commercial-portal` / `commercial-webhook` (legacy `stripe-*` aliases). Server billing is fail-closed unless `SELF_SERVICE_BILLING_ENABLED`, `PAYMENT_OWNER_AUTHORIZED`, and `PAYMENT_PROCESSOR` (+ secrets) are set in Lovable — **not** from Cursor. Optional migration `20261211210000_payment_provider_events_r08.sql` adds webhook dedup table (**ledger 92** until owner applies). **ISS-011** activation still owner-gated.

**Community, alerts & notifications (R10 / batch 209):** In-app price alerts use `evaluate-user-price-alerts` → `apply_user_price_alert_evaluation_v1` (service_role RPC, partial JSON observation patches, migration file unapplied). Toast listener freshness prefers `quote_observed_at`. Community waitlist uses `community-waitlist-enroll` / `community-waitlist-withdraw` + `community_waitlist_enrollments` (separate from `newsletter_subscribers`); SPA gated by `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED` until migration + Edge deploy (`docs/release/r10-community-alerts-activation-v1.md`). External email/push/SMS contracts exist but remain **disabled**. Market Pulse homepage layout unchanged; enrichment boundary in `market-pulse-enrichment-boundary.ts` (no AI generation).

**Broker connectivity vs execution (R09 / batch 207):** Read-only brokerage is **`src/lib/broker-connectivity/`** (`ReadOnlyBrokerAdapter`, `BrokerConnectionService`, `BrokerSyncService` contract, `BrokerCredentialStore` interface — no live credentials). Connection attempts are **fail-closed** until owner authorizes a provider and a server credential store is configured; fixture adapter is test-only. Normalized broker executions import through **`src/journal/import/broker/`** into existing `journal_import_*` RPCs with account-scoped execution identity keys; Journal SQL (`journal_integrations`, `journal_provider_accounts`, `journal_sync_cursors`, …) is reused — **no new migration in R09**. Order submission remains **`src/lib/execution/`** (`BrokerAdapter`, `ExecutionRouter`, `RiskGateway`). Paper mode requires `executionSurface: "simulation"` on the adapter (`simulation.ts`); live modes stay blocked. AI output does not submit orders (`intelligence-boundary.ts` unchanged). Customer-facing broker connect UI stays inactive (`ComingSoonCard`, settings copy).

Trader discovery routes: `momentumWorkflowRoutes()` links Radar/Screeners, Catalyst, AI Analyst, Watchlist, Journal, and Action Center with `?symbol=`.

Production Fly worker **`stocksist-radar-v22-worker` v45** (digest `sha256:47ff670c…`) matches approved worker behavior on `main` through `ce68e0d8`; image git SHA is not labeled by Fly.

Market movers: Polygon snapshot `day.v=0` is treated as **missing** volume (`polygonSnapshotVolume` in `movers-integrity.ts`). Verified zero from cache/RPC still sorts before unknown volume.

Live-market acceptance report: `docs/release/scanner-live-market-acceptance-v1.md`.

## What is not in this repo

A separate Next.js SEO stack is described in `src/config/seo.ts` and is not part of this Vite app. Do not duplicate programmatic SEO pages here.

Detailed service inventory: `docs/DATA_AND_SERVICES.md`. Routes: `docs/ROUTE_MAP.md`.
