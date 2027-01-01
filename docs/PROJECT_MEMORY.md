## 2027-01-01 — CLOUD-01 release blocker

Lovable managed native read-only diagnostic `umsg_01mb94tp2yfm18tcjqmms53x2x` confirmed Cloud backend paused, `zero_balance`, 0.00 spendable Cloud credits; production and PR #411 preview Calendar/macro and authentication are affected. External auth/REST probes HTTP 503; managed SQL UNAVAILABLE. See CLOUD-01 in `docs/ISSUE_REGISTER.md` for evidence and caveats. Owner/billing administrator must replenish Cloud credits; resume only if required and authorized. Verify backend health, SEC job 52/cursor and catch-up, then complete mobile acceptance before merging #411. Prior PRO preview entitlement/watchlist/filing smoke passed before pause; Free preview and independent phone-width preview checks are unverified. Owner permits individual Free account audit later, not a false backend pass. No production or application-code changes in this diagnostic. PERF-01 index already applied; do not reapply.

## 2026-12-31 — PERF-01 market news index and MOBILE-01 preview acceptance

- **PERF-01 runtime optimization: verified on production Lovable Cloud** (project `zcjptaolpumhtlwhlemq`, Lovable project `417e2d28-74eb-46af-bc29-6f03aed6facf`). Owner authorized the index. Applied `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_market_news_published_at ON public.market_news USING btree (published_at DESC)` via Lovable SQL. Catalog readback confirms ready/valid, 1,336 kB. No other schema, data, Edge Function, cron or frontend changes.
- Baseline exact homepage latest-12 query used sequential scan of 65,182 rows plus top-N sort, 1,712.454 ms execution, 7,776 shared reads. Post-change same projection/order/limit used `idx_market_news_published_at` Index Scan, 0.191 / 0.220 / 0.867 ms, 14 shared hits and zero reads in each run. These are database EXPLAIN ANALYZE execution times, not browser latency. Six anonymous REST requests returned HTTP 200, 12 rows each, descending timestamps (2.400–5.138 s client elapsed; includes network). The prior intermittent HTTP 500 could not be reproduced; original error payload unavailable, so database timeout is probable rather than proven.
- **Migration history caveat:** Lovable SQL explicitly reported that the direct schema change is not recorded in its managed migrations. Do not add a duplicate migration file for the applied change; Lovable warned it could fail its migration replay. If future schema migration fails because this object exists, work with Lovable support to reconcile the already-applied index. No migration-history repair attempted. Runtime index is verified, migration-history reconciliation remains open.
- **MOBILE-01:** PR #411 source head `61b4e85cf15dfa60249e92c884d1fcb54049cd2c` (base `07f3c04bc02bd28f59674fdc0b01137b2d5246e2`), tested preview `dpl_61i3y6x94tsZzYTg716tJuc3FMT1`. No mobile or desktop source changes made in PERF-01. After indexing, signed-out preview homepage at 1363px loaded 7 news articles, filings, no horizontal overflow (scrollWidth 1348), no application console errors. Full Calendar Dec 29 shows 963 events; /news, /screener and /stocks/ADC rendered expected headings without application console errors. Prior acceptance matched desktop heading positions/heights at equivalent signed-out state, and Claude local testing covered 320/390/400x512/767px and 768/1024/1440px. Independent phone-width and signed-in Free/PRO preview checks remain unverified; Viewer cannot access Vercel runtime logs. PR #411 remains open, unmerged. No frontend publish or Vercel production deployment authorized in this step.

## 2026-12-29 — SEC-01 Calendar recovery and QT-03 genuine replay closeout

- **SEC-01 Calendar filing visibility: CLOSED for the reported Dec 28 defect.** Existing #410 Vercel production release `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` recovered without further changes. Signed-in live Calendar shows 27,465 displayed month catalysts, 1,265 deduplicated Dec 28 events, ADTN Form 8-K with SEC EDGAR source and linked accession `0001193125-26-508891`, and “Show more events (20 of 1265).” The public HTTP RPC separately returned 200, 500 rows, total 1,274 in 3.65 seconds. The prior transient retrieval error was not reproduced; its precise transport cause is unverified. No new patch, release, or SEC ingestion/checkpoint/scheduler changes.
- **QT-03 genuine filled offline replay: PASS / CLOSED.** Earliest retained qualifying SGOV VWAP_RECLAIM event `13412070-b1cc-4581-9d53-5aae0cc7ecfd`, event 18:42:00 UTC, detection 18:57:04.428 UTC, price/HOD 100.39, VWAP 100.38675013729059, LOD 100.38; production capture telemetry Polygon/delayed/non-stale with complete geometry. Canonical adjusted minute tape HTTP 200 at 19:15:29 UTC; 270 regular-session bars from 14:30 UTC through completed 19:00 UTC, preselected replay horizon, every bar at least 15 minutes old. Provider delay response header was `unknown`; not treated as an entitlement claim. December 11 account dashboard previously reported Stocks Starter; Massive's published plan independently lists delayed minute aggregates (https://massive.com/pricing). Current account subscription and redistribution license were not freshly reverified; no licensing/real-time activation. Provider reference returned XNYS, confirmed by issuer (https://www.ishares.com/us/literature/press-release/blackrock-exchange-transition-pr-stamped.pdf); ordinary NYSE session hours from https://www.nyse.com/trade/hours-calendars.
- Native worker from current main, Nautilus 1.231.0, run `a30d2eea-351b-4734-ae73-17f99b06fa78`: BUY 124 @ 100.39 at 18:58 UTC, SELL 124 @ 100.38 at 19:00 UTC (replay_end, not market close); fee 0.62 per fill; gross -1.24, fees 1.24, net -2.48, ending cash/equity 24,997.52, no remaining position, zero rejected signals, eight lifecycle events and reconciliation true. Independent arithmetic matched. Capture/export/result SHA-256 respectively `43a9ddd3398e778cb010783d7eec33b8d4e83c926aab92bb88d4e6dc7133c6e0`, `5bf2cd6d0f75699409fd556b3341a036e87392507e11788a512b3aab3d0430c0`, `ecbc6b8e39c0db5e91f792851c5cd389c9969978a9791802f745bd537bf5c9ba`. Tape SHA-256 `f85711b954b4ff8410d4440ac7f7ec7686ca670eb3ae70b798e4feef29f7e7c9`; raw licensed input not added to repo. Existing migration is already live; do not reapply; managed ledger registration remains separately unverified. No hosted worker, AI Trader activation, broker, or actual money movement.

## 2026-12-29 — SEC-01 and QT-03 release status

- PR #410 squash merge `73e64fe7d02ddd0bcbaf288603c46504fbeeb9fe`; Vercel production `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` READY. Live Dec 28 Calendar now shows loading then “Events for this date are temporarily unavailable or incomplete”; filing visibility remains OPEN, not an ingestion failure. Native Lovable Cloud SQL returns all 1,274 events in 500/500/274 rows, authenticated EXECUTE true, ADTN 8-K present in offset 500, and 301 public SEC filings on Dec 28. Prior readback confirmed revision 16 active, generation 39 through Dec 28, no failures, 844 private issuer rows. Next development: isolate browser RPC/transport failure and restore display; do not replay SEC dates or mutate ingestion.
- PR #360 squash merge `d02528e0b2d89c8ad50f42a5494e54edad655139`. Migration `20261229185000_qt03_radar_replay_capture_v1.sql` passed isolated PostgreSQL RPC, retention, idempotency, ACL and cascade checks. Owner-authorized exact SQL applied transactionally via native Lovable Cloud SQL editor. Production readback: private capture table exists, RLS on, anon/authenticated SELECT false, service SELECT true, two triggers enabled, one cascade FK and **3 genuine capture rows**. Live Radar generation `24964d31-8d3a-4bc2-94f5-e17696a8ed22`, 176 candidates, delayed mode, synced 18:58:11.708 UTC. No Edge/Fly deployment or SEC change. Supabase migration ledger has no entry for this version after direct SQL; managed ledger bookkeeping remains unverified, **do not reapply this SQL**. QT-03 capture implementation/release complete; only genuine filled offline replay with independently validated bars and reconciliation remains. No AI Trader activation.

## 2026-12-29 — SEC-01 Calendar day recovery and #407 release

PR #407 merged at `fa9d3f50a3e673ff41ca904d0f869981f58d67c4`; Vercel production `dpl_77wGiArFQYNqVJFdz5rrqcHURCu1` READY. Lovable Cloud readback 18:40 UTC confirmed job 52 run 628319, response 3612 HTTP 200, revision 16 active, generation 39 through December 28, zero failures, 301 public and 844 private records. Calendar RPC returned 1,274 events including all 301 SEC rows; ADTN Form 8-K (79f203f5-38c6-42ce-8135-6553a0878899) is a verified RPC sample. December 28 insertion at 09:00:06 UTC matched run 626740; response expired. Live signed-in Calendar on Dec 28 with All and SEC filings enabled displayed only 7 macro catalysts, and day view said no verified events. Selected-day retrieval was gated on a successful incomplete month result. This branch starts the selected day independently before month pagination, distinguishes pending/unavailable from empty, and permits access to rows past the initial 20. Production fix not yet released; confirm RPC and rendered ticker/form after release. QT-03 #360 remains open pending genuine qualifying capture. Lovable found the original candidate generation is overwritten and trigger log lacks geometry; #360 now includes a private retention migration and retrieval instructions; migration is unapplied. No backend changes.

## 2026-12-28 — SEC-01 Massive replay blocker

Job 52 dispatched on schedule. The worker returned HTTP 409 `MASSIVE_INVALID_RESPONSE` on the December 21 replay before reaching the next filing date. Lovable Cloud verified revision 16 enabled, generation 5 through December 23, and zero December 28 rows in both filing stores. The managed provider diagnostic found one accession/CIK pair with identical metadata and two excluded form types. [PR #409](https://github.com/Holagpt-ai/hedgefun-insights/pull/409) keeps rejection for eligible-form conflicts and differing metadata. Implementation and tests at `9c603e578c262d7ed23c62d732631a839f74b395`. Three targeted regression cases passed locally. Production merge, scoped worker deploy, and live cursor and Calendar verification are pending. The writer considers December 28 finalized starting December 29 ET.

## 2026-12-27 — SEC-01 Massive cutover production closeout

The managed December 24 cutover already succeeded. A read-only Lovable Cloud check on December 27 confirmed ingestion enabled at revision 16 with zero consecutive failures, recovery reconciled through December 22, and a completed bridge with 276 public and 553 private overlap records. The recorded independent December 23 official EDGAR comparison passed with 1,187 eligible accession/CIK pairs. The cutover response recorded provider `massive`, generation 1 through December 23, 307 public inserts and 536 private issuer inserts. The live database still contains those counts. The December 24 17:30 UTC scheduler record succeeded (job 52, run 611181), and the contemporaneous managed readback recorded generation 2 through December 23 after that run.

The live Massive cursor is now generation 5 through December 23, last updated December 24 at 19:00 UTC. This confirms activation and the first scheduled sync. Current filing coverage beyond December 23 is unverified. Scheduler success alone does not establish a completed provider write. No migration, deploy, replay, checkpoint mutation or scheduler change was performed in this readback. QT-03 continues; QC and SEO are deferred.

December 27 managed update: only December 24 and 25 were added to the Massive checkpoint's approved empty dates. Live readback confirmed revision 16 active and generation 5 still through December 23. Job 52 first becomes eligible Monday, December 28 at 4:00 a.m. ET. Keep SEC-01 open until a scheduled Massive commit advances the cursor. QT-03 remains active. QC moves to a later pass. SEO is removed from the Stocksist closeout backlog because the owner is building a separate SEO system.

## 2026-12-27 — LAUNCH-01 Homepage and chart loading

[PR #406](https://github.com/Holagpt-ai/hedgefun-insights/pull/406), implementation `0ed0898e2209cdb8ca2dd71fcce2cd583343db73`. The signed-out 390 px lab used locally served builds, the public backend and 4× CPU slowdown. Two baseline and candidate runs showed VBIO chart readiness at 18.9–48.2 s versus 15.0–19.5 s. Homepage filing rows appeared at 24.4–32.2 s versus 24.6–26.4 s. Homepage hero timing was slower in both runs, even with a smaller initial JavaScript payload. Production verification is pending. SEO remains deferred.

## 2026-12-29 — LAUNCH-01 filing load follow-up

[PR #407](https://github.com/Holagpt-ai/hedgefun-insights/pull/407) recorded slower filing rows in both paired runs. Commits `769f859f` and `ed902c93` let the card render independently of coverage, consume concurrent dates newest first and stop further older pagination once six rows qualify. Timing remains unverified. No tests or production changes in this follow-up. Include filing timing in final acceptance.

## 2026-12-27 — LAUNCH-01 Homepage hero first render

[PR #407](https://github.com/Holagpt-ai/hedgefun-insights/pull/407), implementation `0871f948fbc4638ec3a60875ce7fb6ebe288eda4`. The signed-out 390 px lab measured the hero at 2.8–3.8 s on the baseline and 2.1–2.6 s on the candidate. Filing rows took 14.8–16.1 s and 16.7 s, respectively. Initial JavaScript fell from 2.29 MB to 1.54 MB uncompressed. Production verification remains open. SEO stays deferred.

## 2026-12-27 — LAUNCH-01 signed-out stock catalyst summary

[PR #405](https://github.com/Holagpt-ai/hedgefun-insights/pull/405) at implementation `730d9ee9eaa2e5703a7e0e64292641fc9f1e73de` routes guest stock summaries through the existing public catalyst feed. In signed-out 390 px tests, production VBIO rendered its chart but the private catalyst lookup returned HTTP 401. The candidate rendered its chart and showed the no-verified-event state after four HTTP 200 public feed responses. The Catalyst workspace requires sign-in. Production verification is pending a Vercel release.

## 2026-12-27 — LAUNCH-01 Calendar load time

[PR #404](https://github.com/Holagpt-ai/hedgefun-insights/pull/404), implementation `e613addc1f7823e076058999c238de9fe17f22d7`. The Calendar now reads up to six public RPC pages in parallel across the full month and week window, with a sequential fallback for changing page boundaries. DDC deduplication still applies. Production verification is pending.

## 2026-12-26 — CAL-01 Calendar coverage

[PR #403](https://github.com/Holagpt-ai/hedgefun-insights/pull/403) reads the full visible month and week range from the existing public catalyst RPC and collapses same-wire headline copies in Calendar. The homepage widget retains its bounded fetch. Production acceptance is pending a Vercel release.

## 2026-12-24 - SEC prevalidated checkpoint

Massive cutover bridges the completed recovery ledger by exact filing-date identities and independently compares the next finalized date with the official EDGAR daily master index. The activation RPC commits revision 16, the filing-date cursor, and the first successful Massive write in one transaction. Direct-feed anchors stay historical. Production remains paused at revision 15 pending both live gates.

The recovery worker independently re-fetches Latest Filings against the proposed anchors before bridge writes. The service-only v2 reconcile RPC advances the canonical revision and records independent validation in the same transaction. A rejected validation leaves the prior revision paused. Production remains paused at rev 15. Dec 22 Massive overlap and Dec 23 attribution passed. The recovery bridge can read up to 100 pages with a checked overlap between adjacent pages. Ordinary ingestion keeps its 20-page limit. The cutover still requires the live SEC bridge, independent prevalidation, managed migrations and writer setup, and a successful first Massive sync.

## 2026-12-23 — SEC Massive feed cutover preparation

Official EDGAR backfill is complete through December 22 (58/58). Dec 14–22 ledger totals: 2,359 public Catalyst rows and 3,056 private issuer rows. Recurring SEC ingestion remains paused at canonical revision 15. Massive Dec 22 matched 276/276 public and 553/553 issuer ledger records by accession and CIK. The Dec 23 query before finalization returned zero.

PR #390 adds a read-only `massive_diagnostic` plus an opt-in `SEC_EDGAR_FEED_PROVIDER=massive` recurring writer. The separate filing-date cursor advances at most one finalized Eastern date per run and rotates through the previous seven calendar dates for late arrivals. Its transaction verifies first-run public and private recovery overlap, rejects shrinking previously observed eligible coverage, writes both row types idempotently, and commits the cursor only after readback. Reconciliation and independent validation at canonical revision 16 or later are required. Production remains paused at revision 15. The migration is unapplied and does not seed the cursor. Following verified cutover, seed `through_date` and `replay_date` at the proven recovery boundary, pin the validated SEC issuer-universe snapshot, and explicitly configure any verified weekday closures. Existing direct SEC mode remains the default. Local adapter fixtures, strict shared-module typecheck and isolated PostgreSQL checks passed. Hosted verification and managed migration/deployment remain pending.

## 2026-12-23 — Polygon guest calendar coverage

Managed run `5a9ca2d1-2294-49c0-99fc-52dcb86f415c` published DDC event `be6ae3f7-363e-44a8-bee2-afd7672930b1`. The public daily RPC returns that row. The guest calendar omitted it when the monthly feed hit its 6,000-row cap before local ticker filtering. The source correction supplements a capped month with the existing public daily feed for the selected date. Preview and production verification pending. SEC remains paused.

## 2026-12-23 — Chart and catalyst closeout

Stock detail now proposes the existing Candles style as its 1D default. The full chart carries the selected style in its URL. The production CPHI check showed Area before this change and reported a market-data cooldown.

Lovable reports deploying `sync-catalyst-news` from #386 source `3183753cb6d30ad9cdbfdf864d52db9f6b41e6d9`. Serving revision advanced 264 → 266. Job 55 reached write mode. The two observed runs produced zero eligible public stories. SEC remains paused at revision 15.

## R05 Polygon news scheduling and public distribution

Job 55 `catalyst-intel-news` runs every 15 minutes. The first scheduled run (`33120510-6585-4761-a970-c70221ad9492`) completed on December 23 at 00:08 UTC with HTTP 200 on revision 259, 8 new raw stories and 6 new internal events. Global distribution remains off. A Polygon-specific publication gate is prepared in source. Guest publication verification remains open pending deployment and activation.

SEC recovery remains paused. `recover-sec-edgar-gap` uses a direct requester for daily indexes and ticker data. `SEC_TRANSPORT_MODE=gateway` applies to Catalyst’s separate feed. Both December 14 refusals predate diagnostic source changes, so the rejected URL, response classification and observed egress IP remain unverified. Verify the live diagnostic closure before any separately authorized request on the existing path.

## VI-09 — Stock detail first load

The Vite build generates `.tmp/middleware-assets.js` from its verified entry files. Vercel middleware embeds the generated paths, with no runtime asset-manifest lookup.

## VI-08 — TradeCanvas viewport fit

TradeCanvas fits the supplied history when the series window changes. The daily, weekly and monthly labels describe bar intervals. Stocksist remains the source for delayed price bars.

## VI-04 — TradeCanvas comparison, calendar and sparklines

Dedicated comparison and sparkline surfaces use TradeCanvas finance charts. Calendar full price charts use the shared OHLCV renderer. Inputs remain the existing Stocksist market-data series.

## VI-03 — TradeCanvas chart default

TradeCanvas is the source default for shared market price charts. The adapter consumes Stocksist bars with vendor streaming and trading disabled. Lightweight Charts remains available as a fallback.

## 2026-12-21 — R02 ACL activation and closeout

Managed migration `20261221230000` applied by itself from `ebb4a84e`, ledger 99→100. The canonical SQL SHA-256 is `6e4d7cca66f0c6702304b2760e65b4cde7cb69ffd95933c971ed8ed40553f6d9`. Independent production catalog checks found no anon or authenticated TRUNCATE grants on all 20 targets, no app-role EXECUTE on both trigger functions, three trigger bindings and all target RLS and service-role privileges retained. Job count remains 36. Welcome remains on and bulk/execute/admin stay off. No Edge deploy or email change. Lovable recorded its tracking overlay at `e3f98fa2`. R02 verdict is conditional: ACL remediation verified; 12 unexpected Edge revision increments remain unattributed and GA4 conversion delivery and separate Free-session acceptance remain unverified. QT-03 draft #360 passed a genuine offline rejection replay on the original SGOV event and 24 Polygon minute bars (`below_vwap`, zero fills, reconciliation passed). A qualifying real capture still needs a filled-trade replay. SEC read-only state confirms 42/49, next 2026-12-07, revision 15, unreconciled with no lease. No new provider clearance found after the recorded 403; no provider probe, writes or resume.

## 2026-12-21 — R02 launch acceptance and ACL remediation

R02 found 20 public tables with effective TRUNCATE grants for anon and authenticated. Two trigger-only routines also grant those roles direct EXECUTE. The targeted migration changes only those ACLs. R02 also observed 12 Edge revision changes outside the two requested deployables. Live provenance remains unknown. Launch closeout is held pending the scoped ACL apply and deployment attribution.

## 2026-12-21 — R03 welcome-only activation

Managed `newsletter-welcome` deployment used [PR #361](https://github.com/Holagpt-ai/hedgefun-insights/pull/361) merge `ec4d7378532da57d555e527ea7463147856de397`. Lovable verified the source import closure. Live bundle readback and a runtime version ID were unavailable. The controlled signup recorded consent and one welcome, and owner screenshots confirmed Gmail Promotions delivery at 4:52 p.m. ET. On separate owner approval, Lovable saved `NEWSLETTER_WELCOME_ENABLED=1` for future consenting signups. `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE`, and `NEWSLETTER_ADMIN_NOTIFICATION_ENABLED` stayed `0`. At 22:00:12 UTC the no-send preview returned HTTP 200 with no subscriber, provider contact, or send. The preview does not expose live flag propagation. Await a normal new signup for post-activation delivery evidence.

## 2026-12-21 — R03 welcome delivery retries

Welcome sends use a Resend idempotency key scoped to the subscriber and consent cycle. Delivery status writes are conditional on the subscriber still being active in that cycle. Sender-domain verification and a managed welcome-only acceptance run remain pending. QT-03 is parked in draft PR #360 pending a qualifying capture with delayed minute bars.

## 2026-12-21 — QT-02 Strategy Lab

QT-01 merged via PR #358 at `03dac6af1c180ba54e6869c72e79ed93e8c87b71`. [Actions run 50702208061](https://github.com/Holagpt-ai/hedgefun-insights/actions/runs/50702208061) passed at PR head `966f9fd4`. The worker is a delayed paper replay foundation. Fly deployment remains deferred. QT-02 adds a bounded export serializer for canonical Stocksist minute bars and scanner signals, offline Nautilus BacktestNode execution, and a development-only result viewer. Native bar-close execution has its own reconciled golden result. Automated market-data export collection and hosted activation remain deferred.

## 2026-12-20 — VI-02 site-wide visual intelligence (merged)

Quick View + envelope Explain via `homepage-intelligence`; lazy chart AI panel behind copilot flag. See `docs/release/vi-02-site-wide-visual-intelligence-v1.md`.

## 2026-12-20 — VI-01 unified chart platform (merged)

Canonical chart types, `StocksistChart`, delayed `StocksistMarketDataFeed`, Chart Workspace, Ticker Quick View and `IntelligenceContextEnvelope` shipped on `main` **#356**. TradeCanvas remains a disabled candidate. Chart Copilot stays isolated from public `chat`.

## 2026-12-19 — Homepage AI contextual rollout complete

PR **#355** merged at `29f9d4243eac4f5138826d75a5760e1e2fc1fe5c`. Homepage contextual Explain shares the hero's server-verified eligibility. `homepage-intelligence` is deployed. Allowlisted production acceptance succeeded, including the heatmap Explain path. Keep the rollout in **pilot** mode. Daily quota copy still comes from the private budget ledger and may be omitted when that read is unavailable. Public AI Analyst (`chat`) remains separate. ISS-077 is closed.

## 2026-12-19 — Homepage AI pilot acceptance and integration policy

The allowlisted `carlos.acosta@holagpt.es` account completed one production Quick request successfully. The answer returned delayed market facts, timestamped citations, follow-ups and the server-resolved `fast` tier. Keep the rollout in pilot mode. Homepage contextual actions must share the same server-verified eligibility state as the hero; no card may maintain an independent activation flag. Daily quota copy must come from the existing private budget ledger and may be omitted when that read is unavailable. Market-overview evidence should prefer stronger publishers and publisher diversity without inventing a source or changing the public AI Analyst route.

## 2026-12-18 — Homepage pilot client eligibility path

The private homepage pilot client uses an authenticated, allowlist-checked status request before enabling AI controls for a signed-in user. The status path returns before profile lookup, quota reservation, evidence loading or provider work, so it has no model cost. Non-allowlisted and signed-out visitors remain gated. Public rollout mode is unchanged.

## 2026-12-18 — Homepage pilot model isolation

Prepared source isolation so the private homepage pilot can evaluate Haiku, Sonnet and Opus 5.5 without changing the existing public AI Analyst chat. Homepage routing uses scoped `HOMEPAGE_AI_*` settings and remains behind the existing master gate, pilot mode and UUID allowlist. Global router settings remain unchanged. No production configuration or deployment was performed.

## 2026-12-18 — Claude tier synthetic test

PR #351 merged as `8e82510a808f68f183809d65a4062e910aa6a2b2`. Lovable reported 9/9 HTTP 200 from its private workspace for Haiku, Sonnet and Opus 5.5, using synthetic evidence and the existing Anthropic key. All responses cited S1 and had correct figures. Haiku case 1 and Opus case 3 reached the 500-token limit. Mean latency was 2.36s, 2.87s and 4.32s respectively. This establishes limited API compatibility, not deployed Edge or tool compatibility. No gates, secrets or deployments changed. See `docs/release/ai-model-router-v1.md`.

## 2026-12-18 — Claude financial tiers, source preparation

Prepare opt-in candidate IDs for Haiku 5.5, Sonnet 5.5 and Opus 5.5 via existing router settings. Defaults and entitlements remain unchanged. Added synthetic tier benchmark and routing tests. Amazon Ergo 1.0 is a future Bedrock benchmark candidate, with no AWS integration or spend authorized. No deployment or activation performed.

## 2026-12-17 — AI model router v1 (source only)

- A shared server router covers homepage answers and the AI Analyst answer/continuation stream. Anthropic remains the default. DeepSeek and Qwen are opt-in free-tier routes, with a separate private-chat opt-in and attachment exclusion.
- Preserve existing entitlement and quota policy. Provider usage logs include optional configured USD estimates. The synthetic benchmark defaults to dry run.
- No provider calls, migrations, deployments or activation were performed. See `docs/release/ai-model-router-v1.md` for configuration and acceptance.

## 2026-12-17 — Homepage Edge deployment verified

- PR #345 merged at `310ec78946d4f21e58092bf33adcc3af77832200`. Lovable reports deploying only `homepage-intelligence` from synced revision `e2494b49fa59de092d7d29155a5de2528c5b2932`, with the function closure and config matching main.
- Gateway probes returned 401 for missing and invalid bearer tokens. The public anon bearer reached the disabled gate and returned 503. The platform did not expose a deployment version or live bundle readback.
- AI remains disabled. The managed budget migration is already applied at Drizzle ledger 99. Lovable reported 0 budget rows and 36 unchanged scheduled jobs. No frontend was published.

## 2026-12-17 — Homepage Edge deployment and JWT correction

- PR #344 merged at `ce72bb84b50a8fb317e8696bb0a31657f01d92d5`. Lovable deployed only `homepage-intelligence` from synced source `d366f6d82303c1f632af15aa631daf0399d3954f`; the function dependency closure matched main. Deployment version was not exposed.
- The disabled gate returned 503. Gateway JWT verification was off because the function lacked a config entry. The source fix sets `verify_jwt = true` for this function only. Redeploy after merge and verify gateway rejection of missing and invalid JWTs. AI remains off.
- The budget migration remains applied once at Drizzle ledger 99. No frontend publish, other function deployment or cron change was reported.

## 2026-12-17 — Homepage Edge bundle correction

- Managed budget migration was applied once through Lovable. Drizzle ledger advanced from 98 to 99 with hash `9e05e561beba8126505d2eb9d974b54fbc0bc77487d364e4cda1ce36a33d335f`. Read-only postflight passed all nine checks. Do not replay the migration.
- The homepage Edge deployment failed at bundling because it imported from the chat function directory. This source correction moves shared model IDs into `_shared`, preserving chat exports. Only `homepage-intelligence` needs deployment after merge. AI remains disabled.

## 2026-12-17 — Homepage AI rollout preparation

- PR #342 merged as `eba9788836b0ffc8e9756b16c1d144038f38cfed`. Vercel reported success and the owner supplied a live homepage screenshot. Interactive production acceptance remains unverified.
- A source-only follow-up adds explicit server rollout modes and a verified-user pilot allowlist, plus a read-only postflight SQL check and release/rollback sequence in `docs/release/homepage-ai-controlled-rollout-v1.md`. Both gates remain off. No production migration, function deployment or provider call was made.
- Isolated PostgreSQL quota and postflight tests passed. Nine Deno policy/evidence tests and Edge typecheck against mirrored pinned upstream dependencies passed.

## 2026-12-17 — Homepage layout approved for integration review

- Owner approved the visual direction for integration with ongoing fine-tuning. Homepage spacing, card padding, rail width and page dimensions are controlled by scoped CSS custom properties in `src/components/home/v21/homepage-v21.css`. Existing responsive rules and visual defaults are retained.
- AI remains gated on client and server. The budget migration and Edge deployment require separate production authorization.

## 2026-12-16 — Homepage Phase B local acceptance

- Branch `cursor/homepage-intelligence-phase-a-20261216` passed the local Vite build, project typecheck, 17 focused Vitest tests, 8 Deno policy/evidence tests, migration ordering and integrity checks.
- The isolated PostgreSQL runner `scripts/supabase/homepage-ai-budget-pg-test.mjs` verified role ACLs, invalid identity, minute/daily limits and concurrent global/deep caps. No remote database was connected.
- Desktop/mobile local browser smoke checks passed with mocked data. A synthetic Pro session verified model locks, heatmap preview, Spanish switching and chart navigation. These checks do not establish production readiness.
- Edge handler typechecked successfully against the pinned esm.sh Supabase JS 2.45.0 dependency graph via a local HTTP mirror of the upstream responses. Direct Deno network access is blocked. GitHub reports Vercel preview success for commit 73393a66; the preview requires Vercel sign-in. AI remains disabled; no deployment to production, migration or production activation occurred.

## 2026-12-16 — Homepage intelligence Phase B (source only)

- Branch `cursor/homepage-intelligence-phase-a-20261216` wires contextual homepage actions to an isolated `homepage-intelligence` Edge function. The client constant and server environment gate remain disabled by default.
- Public filings use the existing paginated public catalyst RPC, bounded to seven days and three pages. SEC coverage remains paused and may be incomplete. No SEC ingestion or checkpoint was changed.
- The prepared `20261216230000_homepage_ai_budget_v1.sql` migration reserves per-user, minute, global and deep-model budgets atomically through a service-role-only RPC. It has not been applied. The endpoint requires a verified signed-in user, server-read plan and successful reservation before any provider request.
- AI answers use stored, source-linked evidence and bounded history. Follow-ups are generated from intent and available context. No new provider credentials or live feeds were activated.

## 2026-12-16 — Homepage intelligence Phase A (branch only)

- Branch `cursor/homepage-intelligence-phase-a-20261216` contains the isolated frontend implementation from Lovable draft `drft_01ma0hkjzheavah8tptpsyeeav` at `e284ab4d1d4c7c60831b74d68afcd2022fc6e047`, transplanted onto main `196dd91b1ddfd2fd513a5835c600d044cc0f9c8a`.
- The homepage uses the existing shell, scoped styles, EN/ES copy, a unified composer, heatmap and ticker previews, plan-aware model choices and market context. Both heatmap and table ticker links target the chart.
- Homepage AI remains fail-closed via `HOMEPAGE_AI_ENABLED`. Model selection is presentation only. Server-side entitlement and abuse controls must be verified before activation. No production changes were made.
- The filings card and sourced AI explanations remain unconnected. Historical heatmap periods remain unavailable. Continue Phase B on this branch with separately scoped backend wiring and acceptance. Do not enable real-time feeds or billing.

## 2026-12-15 — Stocksist GA4 property

- Created Google Analytics account Stocksist and web property/stream Stocksist Web for https://stocksist.com. Measurement ID `G-R6SRCT2JB0`. GTM `GTM-MZP5DFWF` version 2 reports live with the Google tag and `signup_complete` and successful `newsletter_subscribe` event tags scoped to `stocksist.com`. The previous ID was `G-BK613PL2H1`.
- GTM controls loading through `index.html`; the public source constant is aligned to the new stream. Live event receipt and conversion delivery in GA4 remain unverified. Do not fabricate conversions. Newsletter delivery gates are unchanged.

## 2026-12-15 — R03 welcome-only activation preparation

- R03 welcome-only activation is prepared in source. Set `NEWSLETTER_SEND_DOMAIN=send.stocksist.com`, confirm the domain-restricted `RESEND_API_KEY`, and enable `NEWSLETTER_WELCOME_ENABLED=1` only after deploying newsletter-welcome. Keep bulk delivery and admin notifications disabled. Verify with a consenting test signup after activation. GA4 ownership and GTM publication are recorded in the Stocksist GA4 checkpoint. No production changes from this source batch.

# Project memory

## December 15, 2026 — R02-SYNC

PR #336 merged at b7c04a40551cc28611721b9eb5472c7a0432e8c8. Managed evidence 912858482223af27fbbb1b7cae62b147719c4021 records nine Edge deployments from 8107fdf48e44d978644e87a721314784a8b048f7. Runtime bundle bytes were unavailable. Ledger 98, revision 15, jobs 50 and 52 unchanged. Original window 39/39, extended recovery 42/49 through the Dec 13 target. Dec 7–13 remain outstanding. Ingestion stays paused and unreconciled. Catalyst sec-latest-filings.enabled = false. Job 50 attempted zero sources. SEC access restoration remains unverified.

Owner direction on Dec 15 is to finish the site before returning to SEC. Preserve containment and the stale coverage warning. No probes or checkpoint edits. Continue only outstanding R03 delivery and consent, R05 non-SEC sources and R06 provider readiness. Reserve authenticated checks and security for one final R02 pass. No acceptance verdict yet. The Dec 15 workstation report closes R04 recovery. Run #19 was conservatively retired at journal sequence 2 on Dec 2. Keep the DTCX halt and Run #20 suspension.

## Verified continuity checkpoint — December 14, 2026 (R12.1 SEC access diagnostics)

- **GitHub `main`:** **`bdfcf6f3403276762ddf2649b2dbdd8003ec997e`**. Managed evidence **`2ad76778429aa323642410df0baa4fb3c480f8b0`**. SQL ledger **98**. R08 **unapplied**.
- **SEC production (preserve):** Original recovery **39/39** complete. Extended recovery **42/49**. Next **2026-12-07**. Coverage end **2026-12-13**. Catalyst rows **16,089**. Private issuer evidence **16,743**. Insertion ledger **14,943**. Cumulative insertions **15,635**. Revision **15**. **82** anchors, zero missing. Unreconciled. Ingestion paused. No lease. Job **52** unchanged.
- **Access restriction:** December 14 HTTP 429 at 14:59:34 UTC, then HTTP 403 at 18:25:07 UTC and again at 20:26:34 UTC after a two-hour wait. The SEC page was not retained. Do not probe sec.gov from Cursor. A webmaster request needs the platform egress IP, which is not in the stored evidence. AI Analyst must not fetch SEC documents with the generic User-Agent while this restriction stands.

## Verified continuity checkpoint — December 13, 2026 (ISS-076 security attribution conflict)

- **GitHub `main`:** **`e96f8df527201af12d82d3381652b0c8b3f0364a`** (PR **#334**). SQL ledger **97** includes applied `20261213170000`. Forward migration for ISS-076: `20261213180000` only (**unapplied** until ledger **98**). R08 **unapplied**.
- **SEC production (preserve):** Recovery **7/39**. SEC Catalyst rows **3,070**. Private issuer evidence **2,165**. Insertion ledger **1,924**. Cumulative recovery insertions **2,616**. Next partition **2026-11-02**. Revision **15**. **82** historical anchors. Ingestion paused. Job **52** unchanged. November 2 dry-run blocker: one false `NO_ELIGIBLE_TICKER` (ISS-076).

## Verified continuity checkpoint — December 13, 2026 (ISS-075 issuer-level SEC evidence)

- **GitHub `main`:** **`e96f8df527201af12d82d3381652b0c8b3f0364a`**. PR **#334**. SQL ledger **97** with applied `20261213170000`. R08 payment migration **unapplied**.
- **Applied recovery migration:** `20261213140000_r12_recovery_accounting_and_resume_v1.sql`. Committed bytes are **19,032**, Git blob **`fc663a29b728a228dc7f21eb17d280f1a6f242b3`**, SHA-256 **`ae6a3c48632d2731ab6e7927c9bcd92d0ccc4f5c5550552190cab186fb5a8dee`**. The earlier 19,552-byte fingerprint was CRLF-normalized content, not the Git blob.
- **ISS-075:** Confirmed. October 28 dry run returned HTTP 422 `ISSUER_UNRESOLVED` with **491** unresolved filing entries. The first 25 were itemised across 10 CIKs: **18** `ISSUER_LEVEL_MULTI_TICKER` and **7** `AMBIGUOUS_MULTI_CLASS`. Those sample counts are not the classification of all 491. No write was attempted. Evidence is `docs/release/r12-group1-oct28-blocked/` on integration **`6a9b96aa36d9dc500545df0f910ec72070cdb6ec`**.
- **SEC production, unchanged by this engineering change:** Recovery **2/39**. October 26: **224** inserted. October 27: **468** inserted. Cumulative Catalyst insertions **692**. Stored SEC Catalyst filing rows **1,146**. Recovery insertion ledger **0** rows. Next partition **2026-10-28**. Checkpoint revision **15**. **82** historical anchors. Ingestion paused. Consecutive failures **4**. No active lease. Job **52** unchanged. Do not replay October 26 or October 27, and do not treat their incomplete issuer-level diagnostics as exhaustive coverage.
- **ISS-072 / ISS-073 / ISS-074 production limits that remain:** daily-index publication timestamps for October 26 and October 27 are null; the October 27 relevant-form remainder (**1,507 − 468**) was not reclassified; the insertion ledger was not backfilled.
- **Evidence retained on the integration branch:** `docs/release/r12-oct27-before-snapshot/` and `docs/release/r12-oct27-after-snapshot/`. Registering those paths in the overlay policy stays an R02 item.
- **Applied:** `20261213170000_r12_issuer_filing_evidence_v1.sql` (ledger **97**). **Forward:** `20261213180000` (ISS-076).

## Verified continuity checkpoint — December 13, 2026 (R12 operational closeout)

- **GitHub `main`:** **`b096f9a63d3d4c79b8b581143cde3f6005fdf358`** (PR **#332** merged). Ledger **95**. R12 migration `20261212220000` **applied**. Two SEC functions deployed. R08 payment migration **unapplied**.
- **Lovable evidence (do not reverse-merge):** Gates A–D **`634a423fd5eae89e99b60b508dd5b34d0cc6b129`**. Gates E–F **`5a6e083ef77710bf6d877062b0266bdbed49bd25`**.
- **SEC production:** Recovery `issuer_direct_oct26_dec03_v1`, original window October 26–December 3, **2/39** completed. October 26: **224** inserted, **3,545** parsed. October 27: **468** inserted, **5,071** parsed, **2,551 ms**. Cumulative insertions **692**. Stored SEC filing rows **1,146**. Next partition **2026-10-28**. Checkpoint revision **15**. Historical anchors **82**, zero missing. Reconciliation **unreconciled**. Ingestion **paused**. Consecutive failures **4**. No active lease. Job **52** unchanged. ISS-052 source and runtime **closed**. Do not replay October 26 or October 27.
- **Closeout (later deployed as PR #333, ledger 96):** ISS-072, ISS-073, and ISS-074 are in `20261213140000_r12_recovery_accounting_and_resume_v1.sql`. The committed fingerprint is the 19,032-byte blob recorded in the ISS-075 checkpoint above. An invalid ticker map fails closed, resume validation is bound to the current pause episode, and a new partition outcome keeps earlier recovery insertions out of the pre-existing count. October 26 and October 27 daily-index rows keep null publication timestamps.

## Verified continuity checkpoint — December 12, 2026 (R12 release-blocker corrections on PR #332)

- **GitHub `main`:** **`2375d2a166480260b25b9e433e8b3029424f4200`**. Ledger **94**. R12 corrections are PR **#332**, implemented at **`3600b141e9738bc188262e8edbd4effd199fb003`**, and are **not merged**. Migration `20261212220000` **unapplied** (SHA-256 `0a99a405e089af018380d06f0b02cebae9be4c75ee39300fdaf1ec340f6ed631`). No production SEC writes.
- **SEC:** Revision **15**, **1/39**, October 26 completed with **224** insertions, **82** historical anchors, next **2026-10-27**, ingestion paused, job **52** preserved. H.3 tslib pin is the reviewed lock hash `ebce3cd5facb654623020337f867b426ba95f71596ba87acc9e6c6f4e55905ca`.

## Verified continuity checkpoint — December 12, 2026 (R12 closeout on PR #332)

- **GitHub `main`:** **`2375d2a166480260b25b9e433e8b3029424f4200`**. Ledger **94**. R12 closeout is PR **#332** @ **`597a83b70e83b4ee9b909fa5766c9a2f6f70a31a`** and is **not merged**. Migration `20261212220000` **unapplied** (SHA-256 `a3b232f4f64488063232b2839051c83bcc5c6ad15c17b658eba982b0dbc57a25`). No production SEC writes.
- **SEC:** Revision **15**, **1/39**, October 26 completed with **224** insertions, next **2026-10-27**, ingestion paused, job **52** preserved. Bridge, partition commit, and independent-validation gates are in the unapplied migration and Edge code only.

## Verified continuity checkpoint — December 12, 2026 (R12 SEC recovery engineering reopened)

- **GitHub `main`:** **`2375d2a166480260b25b9e433e8b3029424f4200`** (PR **#331** merged). Vercel production check **SUCCESS**. Ledger **94**. ISS-071 closed. R08 payment migration **unapplied**. Lovable evidence through **`fdf91066`**. **66/213** anon write grants remain an R02 acceptance item.
- **SEC:** Owner reopened recovery **engineering**. Production checkpoint still recorded at revision **15**, **1/39**, next **2026-10-27**. **Not advanced** from Cursor. ISS-052 bounded lookup is on `main` (PR **#306**); production Edge still last attested **v5** until Lovable deploy. Forward migration `20261212220000` prepared, **unapplied**.

## Verified continuity checkpoint — December 12, 2026 (R10 + ISS-071 production)

- **GitHub `main`:** **`bcbd8302e5e534c4166e3bcc1e51534f7e4d4b5e`** (R10 stabilization **#330** merged). R10 Lovable evidence **`30098cf2`**; ISS-071 evidence **`6c8a0f68`**, **`fdf91066`**. Production SQL ledger **94** — `20261212210000_iss071_revoke_anon_user_price_alert_table_grants_v1.sql` applied **2026-12-12 21:48:55 UTC** (SHA-256 **`769d30d2f6789e5c875207aec349a0014e9899820f10a3efdc70d3538f2bc561`**); anon table grants revoked on price-alert tables; authenticated/service_role + 14 R10 function ACLs intact. Prior ledger **93** migration `20261212153000` (SHA-256 `ddfe9ec4…`). Four R10 Edge functions deployed 20:56 UTC; Community UI **OFF**; fail-closed evaluator **not** deployed. R08 payment migration **unapplied**.
- **Edge type-check reconciliation (engineering):** five-file type-only PR pending on `main` (integration `8e46441f`); no Edge redeploy from that PR.
- **R02 security note (observation only):** **66** of **213** non-price-alert tables retain anonymous table-level write grants in production inventory; effective exposure **UNVERIFIED** — targeted R02 acceptance; no blanket ACL work from Cursor.

## Verified continuity checkpoint — December 11, 2026 (R08 commercial platform)

- **GitHub `main`:** `0acd2d17baba28dc0ef6cd6855b17fc3409c2bd8` (R07 **#325** merged). R08 adds provider-neutral commercial Edge (`_shared/commercial/`, `commercial-checkout` / `portal` / `webhook`); **no payment activation**; `payments === null`; Massive data-provider upgrade **deferred by owner** until development complete.
- **R07 deployed:** Lovable Edge `841ebe77`; Fly Radar **v53** image `deployment-01M9KPR3C2KCPEKZX4FV7KM4PK`; rollback v52 `deployment-01M9BT6RYNTHGG83QNRR859TT5`.

## Verified continuity checkpoint — December 11, 2026 (R07 real-time & 23×5 engineering)

- **GitHub `main` (pre-R07 merge):** `6d9ae3d4d2530dbcd8f772550b7eaf7328654263` (R06 **#324**). R07: `radar-tape-session.ts` unifies Fly worker tape expectation with `equity-session-control`; overnight WebSocket silence does not trigger delayed downgrade when 23×5 flags + pipeline ready.
- **Exchange:** Nasdaq/NYSE Arca 23×5 effective overnight trade date **`2026-12-07`** (`CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE`). Production overnight **off** until owner env + `OVERNIGHT_SCANNER_PIPELINE_READY` flip + provider volume verification (`OVERNIGHT_PROVIDER_SESSION_VOLUME_VERIFIED` stays false).
- **Provider:** Massive/Polygon — `wss://socket.massive.com/stocks` vs `wss://delayed.massive.com/stocks`; FMV-only plans insufficient for volume qualification. Bounded REST probe: `massive-entitlement-assessment.ts`. **Production feed remains intentional 15m delayed** until authorized activation.
- **R06 deployed:** Lovable evidence **`9a0f9088`**; AI Edge closures attested. Anthropic funding + R02 acceptance pending.
- **R04/R05:** R04 recovery closed per Dec 15 workstation report; R05 partial activation; **`8e64d24b`** evidence; ISS-068/069/070 open; jobs **36**; security impact **UNVERIFIED**.

## December 15, 2026 — R05 calendar status

ISS-068/069 add separate opt-in source keys for publisher-filtered Polygon news and HPE issuer schedules. Neither has proven runtime coverage. ISS-070 separates pending Fed month URLs from sync errors only after a verified current Eastern month and successful BLS ingestion. No deployment, provider activation, schedule change or historical execution. The Dec 15 workstation report confirms the live R04 checkpoint matches journal sequence 2. Run #19 was retired conservatively. Preserve 9,071 used and 10,014 uncertain including the 2,500 for Run #19. No pending reservations. Keep the halt at DTCX and Run #20 suspended. Reserve production acceptance for R02.

## Verified continuity checkpoint — December 11, 2026 (R06 AI reliability engineering)

- **GitHub `main` (pre-R06 merge):** `d3ad841944534cd397e371533f62727cc3dfe969` (PR **#323** GTM). **R06 PR pending:** catalyst row attribution enrichment + `AI_ENTITLEMENT_ERROR` mapping; does **not** deploy Edge or regenerate briefs.
- **Anthropic (Dec 11 owner evidence):** Negative balance / API suspension — treat Pre-Market brief and Watchlist refresh failures as **provider account** until funded; app must not retry billing/auth errors or label stale analysis as fresh success.
- **AI Analyst catalyst selection:** `scoreCatalystRow(row, { symbol })` must enrich omitted attribution fields before precedence — production ingestion path already classified rows; tests and packet builders required explicit enrichment (MRVL regression class). **Official source URLs** require `ISSUER_APEX_HOST` or SEC issuer match — never `investor.*` prefix + title alone.
- **ISS-015:** Production `chat` runtime still not attested to latest closure until Lovable deploy after R06 merge.
- **Protected:** MCP undeployed; ledger **92**; jobs **36** (econ **53**, company-events **54**); catalyst distribution **OFF**; SEC frozen.

## Verified continuity checkpoint — December 11, 2026 (R01 closeout + R03 GTM bootstrap)

- **GitHub `main`:** `8f002d1f8376e7aefa8deb6a6b2d4c0bda485591` (PR **#322** merged). **Lovable integration Git:** `20f3d19cb42a94efa1a8b760eabc950dfeda0a4b` (forward-sync workflow **`48675925102`** SUCCESS). **Lovable evidence:** editor **`dfc37f84`**, managed commit **`9cd2f863`**.
- **ISS-058 / MCP:** **CLOSED** — runtime **undeployed** 2026-12-11 ~14:11–14:12 UTC; MCP routes **404**; git closure SHA-256 **`448d620960f9d23db4a17cd93ea1569c4a2f40665e298a19645bce71891d293e`**. **Do not publish Lovable frontend** (would redeploy MCP).
- **Security incidents (ISS-056 / legacy RPC):** **CONTAINED** (ledgers **89–91**); historical unauthorized access **UNVERIFIED** — owner qualified disposition pending.
- **R03 (Dec 15):** GTM-MZP5DFWF loader merged in #323. The inspected workspace had no tags and Search Console listed no submitted sitemaps for the domain property. No matching GA4 destination confirmed. Keep delivery off. ISS-064 preview and signed-in renewal changes require Edge deployment. R06 credit purchase reported, runtime remains unverified.
- **Protected:** ledger **92**, jobs **35**, Penny publisher **ON**, Catalyst auto distribution **OFF**, newsletter delivery gates **OFF**, SEC **1/39** rev **15**, historical halt preserved.

## Verified continuity checkpoint — December 10, 2026 (Closeout Assignment 3 — launch readiness; development freeze)

- **GitHub `main`:** `d976c7ca4c2921625f7655fadb509b65b2352246` (PR **#321**). **Vercel** @ `d976c7ca` (`index-uhCp0-U8.js`). **Core roadmap source: complete** — no further dev batches without material defect or explicit post-launch approval.
- **Lovable evidence:** Closeout 1 **`516c354c`** (four Edge deploy + INTU remediation); Closeout 2 **`0cf6c5fb`** (Catalyst campaign **PASS**, 250 evaluations, 0 writes). Reports + `closeout-assignment-2-evidence/` imported; **no** reverse-merge of integration into `main`.
- **Catalyst disposition:** Durable cursor `2026-10-06T17:45:03.831217+00:00` / `d0a51705-c118-4824-968a-b8c383bdf669`. **2,208** remaining (**2,182** SEC-backed). **Park** further distribution until SEC recovery reopened; `sec_frozen` ≠ permanent eligibility consumption. Automatic distribution **off**.
- **Collectors:** `sync-catalyst-ir` runtime accepted (Closeout 1). `sync-catalyst-news` / `sync-catalyst-company-events`: **auth smoke only** (OPTIONS/403) — **not** ingestion acceptance.
- **Public SEO:** Page meta **PASS**; ETF sitemap exact **SPY** `<loc>` count **UNVERIFIED** (curl **28** @ 60 s / 180 s) → GSC coverage.
- **Penny:** publisher **ON**; logging + handoffs established; next-AM / AM Inbox **pending** natural session.
- **Newsletter:** ISS-064 **owner configuration**; delivery **off**; 7 legacy subs / 0 delivery consent.
- **Launch verdict (Closeout 3):** **CONDITIONAL GO** — `closeout-assignment-3-final-production-acceptance-report.md`.
- **Protected:** ledger **92**, jobs **35**, Radar **v52** attested / rollback **v51**, SEC **1/39** rev **15**, historical **v102** / **DTCX** / run **#20** unauthorized.

## Verified continuity checkpoint — December 9, 2026 (Assignment 3 source; production checkpoint from managed activation)

- **GitHub `main` at Assignment 3 start:** `3c9b99d0f866c55a762e41a923de96bcc6380ec5` (PR **#320** merged).
- **Assignment 2 managed activation** (`docs/release/assignment-2-penny-catalyst-managed-activation-report.md` @ `f290439e`): Penny **`PENNY_CONTINUATION_PUBLISH_ENABLED` ON** (only intentional optional gate); Catalyst trial **13** confirmed writes / **15** promotions / **0** failures; backlog cursor `2026-10-02T22:25:07.483108+00:00` / `994f8c1c-67cf-40ce-93cb-bdb9d4761de7`; four persistent Catalyst write gates absent; collisions `earnings:INTU:2026-08-25`, `earnings:AYI:2026-10-01`.
- **Known production defect (remediation documented, not executed in Cursor):** `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb` — INTU schedule announcement published as `earnings` on announcement date. Source fix in Assignment 3; public row requires owner DELETE/republish per `assignment-3-catalyst-remediation-procedure.md`.
- **Nine optional gates** remain disabled except Penny publisher. Ledger **92**. Radar **v52** / rollback **v51**. SEC **1/39** frozen. Historical worker **v102** suspended. Campaign halted **DTCX**. Run **#20** unauthorized.

## Verified continuity checkpoint — December 9, 2026 (Assignment 1 merged @ `3c9b99d0`)

- **GitHub `main`:** `3c9b99d0f866c55a762e41a923de96bcc6380ec5` (PR **#320**). Ops runtime reliability source.
- **ISS-067 deployed.** Lovable Cloud deployed `sync-catalyst-news`, `sync-catalyst-ir`, and `sync-catalyst-company-events` from that main. Evidence: `docs/release/iss067-final-production-deployment-report.md` (commit `6d48739eee5aff66df0b739536a6932b6f235365`). Public writes stayed off. `sync-catalyst-sec` was not deployed. SEC recovery stays frozen at **1/39**.
- **SQL ledger 92.** Radar Fly **v52** (`deployment-01M9BT6RYNTHGG83QNRR859TT5`, digest `sha256:dd098e89da1d3a1246102cea1b5939ea20aba582e94a226c67971a1cd668ba9c`, machine `8e4192a73d09e8`, region `iad`). Rollback **v51**. Structured attestation: `docs/release/manifests/attestations/batch-32b.fly-radar-v52.provenance.v1.001.json`. That record is the last attested deployment. It is not a live observation of the running process.
- **Historical derived processing** is complete. Historical worker stays suspended at **v102**. Campaign stays halted at **DTCX**. Run **#20** stays unauthorized.
- **All ten optional activation gates** were absent after the ISS-067 deploy. Newsletter INSERT containment stays in place. Delayed-data policy unchanged.
- **OPS-01 / OPS-02 / OPS-03** are source corrections in this assignment. Production acceptance is not complete until the Operations frontend is deployed and checked. Customer price impact for the December 8 scanner generation remains unresolved: published rows never stored `lastTrade.t` or `min.t`.

## Verified continuity checkpoint — December 6, 2026 (FINAL-07.5 Fly scanner worker rollout)

- **GitHub `main`:** **`db14c713871304698c042814b14bf287e863f7ad`** (PR **#313** merged @ `5afd4f24`).
- **Fly `stocksist-radar-v22-worker`:** **v51** — image `deployment-01M9652AQDPDSKT69HHYQWN4A7`, digest `sha256:5ee8f961…`. Deployed from `db14c713`. Rollback: **v50** `deployment-01M7QXBMQERTR1FCQZVCT4V00M`.
- **SQL ledger 91**; bridge **v327**; scanner Edge **v553**; **`mcp`** undeployed; all optional gates **off**.
- **Acceptance:** closed-session health OK; bridge HTTP 200; live-market acceptance **pending**.
- Report: `docs/release/final-07-5-fly-scanner-worker-deployment-report.md`.

## Verified continuity checkpoint — December 6, 2026 (FINAL-07.4 security closeout) — merged @ `db14c713`

## Verified continuity checkpoint — December 5, 2026 (FINAL-07 production partial + FINAL-07.1 corrections) — superseded by ledger 91 + bridge v327

## Verified continuity checkpoint — December 5, 2026 (FINAL-06 — advanced market intelligence) — merged @ `e60ef2ca`

- Gated Penny Continuation publisher + catalyst distribution dry-run; Fly producer for verified evidence. **Activation** tied to bridge deploy + flags.

## Verified continuity checkpoint — December 5, 2026 (FINAL-05 — account, newsletter & public platform) — merged @ `73498b03`

- Self-service account deletion + export; newsletter assembly/delivery (**disabled by default**); SEO + conversion dedupe. Activation: `final-05-account-newsletter-public-platform-v1.md`.
- **FINAL-04 (merged):** historical derived continuation, post-market lifecycle safety, stale-profile RPC source; **automation OFF by default**; production SQL/Edge activation still owner/Lovable.
- **Campaign halt + run #20** unchanged.

## Verified continuity checkpoint — December 5, 2026 (FINAL-04 — historical intelligence completion) — merged @ `9be215e1`

- Derived runner continuation contracts; bridge stale-profile inventory source; Repeat Movers derived freshness; post-market lifecycle (**disabled by default**). **Campaign halt + run #20** unchanged.
- **Historical baseline preserved:** **1,147** profiles; forward outcomes **35,516**; episode links **11**; halt **`incomplete_terminal_evidence`**; cursor **`DTCX`**.
- **Activation gap (FINAL-04):** SQL `20261205140000_behavior_profile_list_stale_v1` (canonical `supabase/migrations/`; managed mirror `drizzle/migrations/20261205140000_*.sql`; **not** production ledger index 0068) + Edge `behavior_profile_list_stale` — owner/Lovable only.

## Verified continuity checkpoint — December 5, 2026 (FINAL-03 — security & application corrections) — merged @ `6705bd4e`

- **zod 4.6.7** / npm audit **0**; stock quote-state (ISS-054); calendar month TZ (ISS-053); economic source attribution; admin analytics (ISS-055); AM Inbox presentation. **Vercel activation** per owner deploy record only.
- **FINAL-02 activation (owner record):** Vercel **`91277a4b`**, bundle **`index-B8A5VoOT.js`**, Scanner **v551**, SQL ledger **85**, float **42**, profiles **1,147**, historical halt preserved.

## Verified continuity checkpoint — December 4, 2026 (FINAL-01 — launch completion)

- **GitHub `main` (pre-#307):** **`a019ffdc7c0bfad68dd040a96e82e10484c97fd1`** (PR **#306** merged). **FINAL-01**: scanner session publish guard, historical bounded scripts, Catalyst SEC disclosure, ISS-051 partial remediation.
- **Roadmap:** FINAL-01 → FINAL-02 activation → SEC recovery (ISS-052) **post-launch**. **No SEC development** in FINAL-01.
- **SEC preserve:** **1/39**, Oct 26 **224** inserts, revision **15**, ingestion paused, resume RPC uncalled.
- **ISS-034:** Safeguard shipped; CPU root cause **not closed**. **ISS-051:** **4** high (**zod** only); React Router **7** + Vite **6** in FINAL-01 — see `iss051-dependency-disposition-final-01.md`.

## Verified continuity checkpoint — December 4, 2026 (Batch H.3.3 — SEC dedupe lookup, ISS-052) — superseded by FINAL-01 header

- **GitHub `main`:** **`13b985f77970d027ee9c05cea00423d04f1712ce`** (H.3.2 merged). **H.3.3** branch **`cursor/batch-h3-3-sec-dedupe-lookup`**: bounded dedupe/accession lookups in **`recover-sec-edgar-gap`** (`gap-recovery-lookup-batching.ts`); fail closed; sanitized lookup diagnostics.
- **Lovable activation:** **`dfc91e24`**; production **`recover-sec-edgar-gap` v5** (pre-fix). Oct 26 partition **completed** — **1/39**, **224** new filings; checkpoint revision **15**, **82** anchors. Oct 27–28 dry runs failed on oversized dedupe `.in(...)` lookups — **ISS-052** (fix in H.3.3 source, not yet deployed).
- **Float persistence:** **complete** (ledger **85**). 42 verified observations. Do not reopen H.3.1 float INSERT fix.
- **Preserve:** ingestion paused; resume RPC uncalled; jobs **52**/**53**; historical campaign halt; run **#20** unauthorized. **ISS-034**, **ISS-051** open.

## Verified continuity checkpoint — December 4, 2026 (Batch H.3.2 — SEC recovery completion) — superseded by H.3.3 header

- H.3.2 merged **`13b985f7`**: checkpoint projection, `YYYYMMDD` index dates, calendar-first non-publication. Checkpoint loading verified in production before Oct 26 write.

## Verified continuity checkpoint — December 4, 2026 (Batch H.3.1 — activation defect corrections)

- **GitHub `main`:** **`a4f4d513`** (H.3 merged PR **#303**). **H.3.1** corrective branch fixes: **`SEC_USER_AGENT`** on **`recover-sec-edgar-gap`**, SEC federal-holiday non-publication in gap recovery (**2026-11-11**, **2026-11-26**), **`float_shares` INSERT** via migration **`20261204210000`**.
- **H.3 Lovable activation:** record **`54e507e3`**; ledger **80–84** applied (do not replay). Ledger **81** comment-character deviation vs git recorded; SQL semantics unchanged.
- **Production edges (owner-reported):** **market-data v810**, **sync-screener-data v545**, **radar-worker-bridge v320**, **sync-sec-edgar-filings v260**, **warm-symbol-free-float v1**, **recover-sec-edgar-gap v1**; Chat **v739**, Economic **v12**, Watchlist **v362**.
- **SEC recovery state (preserve):** **0/39** partitions, **0** requests, checkpoint revision **15**, ingestion paused, resume RPC uncalled. Float cache: **10** verified observations stored.
- **ISS-051 OPEN**. Campaign **halted**; run **#20** unauthorized; **1,147** profiles; Option B **ON**; delayed data preserved.

## Verified continuity checkpoint — December 3, 2026 (Batch H.3 — merged) — superseded by H.3.1 header

- **H.3** PR **#303** merged @ **`a4f4d513`**; partial production activation per **`54e507e3`**.

## Verified continuity checkpoint — December 3, 2026 (Batch H.2 — merged & partially activated) — superseded by H.3 header

- **H.2:** PR **#302** → **`9c15c25d`**; Chat/Economic/SEC SQL per owner Lovable activation record.

## Verified continuity checkpoint — December 3, 2026 (Batch H.1 — activated)

- **Owner-approved roadmap:** **H.1** **activated** (git + Vercel + Lovable source sync) · **H.2** AI & Catalyst (next) · **H.3** Market & Historical.
- **GitHub `main`:** **`dd5ee7616cbe0070da68060555d1f92a3bd5f9c7`** (PR **#301**).
- **Vercel production:** attested **`dd5ee761`**; live **`index-DfItirpV.js`**.
- **Lovable integration:** **`e9ed800dc52d7f52e90bb390533aa6a569814b6f`**; alignment **`12b047ab`**.
- **Lovable Edge (owner):** deploy **`analyze-watchlist-tickers-v2` only** — pending.
- **ISS-051:** **OPEN** — npm **16** advisories (**8** high).
- **Preserved:** ledger **76–78**; Option B; delayed-data; campaign halted; run **#20** unauthorized; **1,147** profiles.

## Verified continuity checkpoint — December 3, 2026 (final development closeout — conditional GO)

- **Development status:** **COMPLETE** for owner-approved scope. **Production acceptance:** **CONDITIONAL GO** (Lovable consolidated inspection; no confirmed launch-critical functional defects on available evidence).
- **GitHub `main`:** **`b7cd3f3cc5741399aeecd93cfd5fcc654a0a3b05`** — PR **#299** and **#300** merged and **activated** (Vercel production attested on merge).
- **Lovable:** integration/editor tip **`5ee78f57`** on `cursor/lovable-sync-from-main-20261024` (contains `b7cd3f3`); **Drizzle deviation** — platform-generated `drizzle.config.ts` env bracket syntax only (recorded in commit message; not application logic).
- **SQL ledger:** **76**, **77** (`20261203153000` radar/AH safe-delete), **78** (`20261204120000` TRUNCATE v2 ×43 private tables).
- **TRUNCATE v2:** **43** manifest tables; **86/86** unauthorized `anon`/`authenticated` TRUNCATE combinations denied post-apply (includes **PUBLIC** / inherited grants); **v1** ×28 preserved in ledger **0067** — do not replay.
- **Edge fingerprints (owner-reported):** `sync-screener-data` **`05fd9acc…c0d0`**; `analyze-watchlist-tickers-v2` **`d090607e…2a97`**.
- **Runtime preserves:** **Option B enabled**; existing **delayed-data** configuration; **1,147** behavior profiles; historical campaign **halted**; run **#20** **unauthorized**.
- **Dependency security (unchanged disposition):** **`npm audit`** **18** advisories (**8** high, **10** moderate) on toolchain/SPA transitives — **no `--force`**, **no** React Router 7.x without explicit owner approval; Lovable **0** reflects production scan scope, not contradiction. **Cursor does not accept risk on the owner's behalf.**
- **Public launch:** requires owner approval and explicit disposition of outstanding release and security items (see `ISSUE_REGISTER.md` maintenance backlog).

## Superseded — December 3, 2026 (Batch G.1 — interim acceptance defects)

- Pre-merge G.1 scope on **`d2d84dd3`** — superseded by **`b7cd3f3c`** activation closeout above.

## Verified continuity checkpoint — December 3, 2026 (Batch G — production activation prep)

- **GitHub `main`:** **`d2d84dd330fdbb8a548d1a6556072a4186cfcdc7`** (PR **#299** merged — Batch G launch corrections).
- **Lovable integration:** **`69b963ab7ee2df642ccf1274f379ff8b19815598`** on `cursor/lovable-sync-from-main-20261024`; guarded forward-sync **SYNCED** (Actions **`47153508417`**). Source sync **does not** deploy Edge or SQL.
- **Vercel:** Production deployment attested for **`d2d84dd3`** via GitHub (**`8260046930`**, `success`); **`stocksist.com`** serving Vercel production bundle.
- **Pending owner (Lovable only):** SQL **`20261203153000`**; Edge **`sync-screener-data`**, **`analyze-watchlist-tickers-v2`**.

## Superseded — December 3, 2026 (Batch G — PR #299 implementation closeout)

- **GitHub `main` baseline:** **`80092c8978ae69470ff18fcbedb93616753cf89a`** (PR **#298** merged). Launch corrections in **PR #299** — **merged** as **`d2d84dd3`**.
- **Behavior profiles:** **1,147**; **zero** missing; **zero** processing failures (unchanged).
- **Campaign:** **halted**; run **#19** retired; run **#20** **unauthorized**; **19/20** / **18** reconciled; **9071**/**10014**; **`DTCX`**.
- **ISS-049:** Fly **v50** failure backoff shipped — **preserve**. Safe-delete migration **`20261203153000`** addresses Lovable **unqualified DELETE** guard on Radar/AH replace RPCs — **distinct** from historical **statement cancellation** bursts; do not collapse root causes.
- **Layer C + `rvol_5m`:** already applied in production — **never reapply**. Bootstrap **`20260611190000_*`** = local CI only.
- **Lovable integration tip (prior):** **`e73a09ccf8f538f6ab0dde66b321c41a52cb8e5d`** SYNCED to `main` — editor parity **ISS-040** still open.
- **Owner deploy after merge:** Vercel frontend; Edge `sync-screener-data` + `analyze-watchlist-tickers-v2`; forward SQL **`20261203153000` only**.

## Superseded — December 2, 2026 (Launch closeout — source complete)

- Prior checkpoint cited **`main` `53871c51`** as latest; superseded by **`80092c89`** + Batch G PR **#299** corrections branch.

## Decision — December 2, 2026 (Historical Operational Reliability V2)

- **Campaign state is never stored in a Git worktree.** Canonical store: `%LOCALAPPDATA%\Stocksist\historical-campaign\<campaignId>\` (state, journal, backups, runs log, shared lock). Do not recreate `scripts/historical/campaign-state.nov26.json`.
- **Checkpoints change only through** `Save-CatchupCampaignStateFile` or the owner commands; hand edits and git restores are rejected by the journal (`stale_or_modified_checkpoint`). Recovery is explicit (`Restore-CatchupCampaignCheckpoint.ps1`), never automatic.
- **Failed executions** are retired only with `Resolve-CatchupFailedExecution.ps1` (Evidence needs a measured count; Conservative keeps the reservation uncertain). Retirement never clears the halt.

## Verified continuity checkpoint — December 2, 2026 (Launch closeout — source complete) — **superseded**

- **Hard deadline:** **2026-12-05** project completion. **Feature freeze** — final inspection and owner-authorized deploys only.
- **GitHub `main`:** **`53871c5100ddd52cf7bf49e9438588967c456a1b`** (PRs **#295–#297** merged).
- **Behavior profiles (production):** **1,147** active; **zero** missing; **zero** processing failures (Batch C activation complete).
- **Launch-critical source:** implementation **complete** in git across Scanner/Radar, Repeat Movers consumers, AI Analyst/Catalyst/Briefs, Watchlist/Inbox/Journal/Action Center, and public/account surfaces — remaining work is **runtime acceptance and production activation**, not net-new features.
- **Historical Fly:** **`deployment-01M8S6EMW7KBFCZNTERZ8DSTCA`**; **0** machines; preflight **on**; scheduler **off**; cursor **`DTCX`**.
- **Campaign (halted):** **19/20** consumed (**18** reconciled); **`9071`** / **`10014`** uncertain; run **#19** **retired** (Option B Conservative, local store); **`pendingRun` false**; halt **`incomplete_terminal_evidence`**; run **#20** **not** authorized.
- **Inventory (reported 2026-12-01):** **1147** securities / **1.28M** daily rows / **109k** episodes / **187** profiles — estimates; RPC candidate list is authoritative.
- **Launch tracks complete (preserved):** Calendar V4, TRUNCATE remediation, entitlement gate recovery.
- **Production already applied (never reapply from git batches):** Layer C tab-evidence SQL; **`screener_results.rvol_5m`** (Lovable **0073**). Outstanding: **`rvol_5m` publication** and Scanner/Radar **runtime acceptance** (final inspection); DBI/DT + repeat-mover recompute deferred. Local migration chain: **`20260611190000_*`** is **CI/local init only**, not production DDL.
- **Coordination:** Claude Code — historical ops V2 + campaign recovery; Cursor — profiles + continuity; Lovable — authorized production SQL/Edge.
- **Reports:** `final-closeout-batch2d-report-v1.md`, `final-closeout-batch-c-report-v1.md`.

## Superseded — December 1, 2026 (Final Closeout Batch 2D)

- Run **#19** failed reconciliation on **`8858e090`**. Superseded by Batch C counters above.

## Superseded — December 1, 2026 (orchestration release / 2C)

- PR **#292** merged; gate-only **PASS** at **9068**/**7514** before Batch **2D**. Report: `final-closeout-batch2c-report-v1.md`.

## Verified continuity checkpoint — December 1, 2026 (Conservative reservation recovery + gate-only)

- **GitHub `main`:** **`ba8669d449a2fccb4f7aa5e8b78f7c3533098a5e`** (PR **#291** merged).
- **Historical Fly:** **`deployment-01M8S6EMW7KBFCZNTERZ8DSTCA`**; **0** machines; preflight **on**; queue **`DTCX`**; scheduler **off**.
- **Campaign (operator JSON):** **18/20**; halt **still active** (`provider_entitlement_failure`); **9068** measured; **7514** uncertain (**includes** permanently retained unrecoverable **14**); pending marker **0**. Integrated **`-EntitlementGateOnly` PASS** (exit **0**, `probesUsed` **3**).
- **Writes #19–#20:** **BLOCKED** until owner clears halt (entitlement gate no longer blocking).
- **Report:** `final-closeout-batch2c-report-v1.md` (addendum).

## Superseded checkpoint — December 1, 2026 (Final Closeout Batch 2A — entitlement fix + continuity)

- **#291** was pending merge at 2A; **2C** confirms merge on **`ba8669d`**.
- **Scanner/Radar (partial):** Dec 1 ~11:14 ET screenshot — **106** rows, six tabs, ten **7/7** generations; attestation `batch2a.2026-12-01.partial-scanner-radar.v1.json` — does **not** close opening-bell / AH / multi-day acceptance.
- **Economic calendar (unchanged):** `sync-economic-calendar` fingerprint **`750089959cccdb4e686e2c62918433875bca7293f4c94182e6f2d00063901a30`**; Finnhub off; recurring off.

## Superseded checkpoint — November 29, 2026 (Historical v78 / pre-#290)

- Prior **`4f2daf8a`** baseline and run **#18** `pending_execution_unreconciled` state superseded by Batch 1 reconciliation and **v93** deploy (see above).

## Verified continuity checkpoint — November 29, 2026 (Calendar V4 + DB security + RVOL activation closeout)

- **Production activation** **18:13–18:20 UTC** Nov 29 preserved below.
- **Database security:** `20261128180000…` applied as Lovable history **0067**; TRUNCATE allowed combinations **53/56 → 0/56** at execution; original **56** excessive-combination inventory **preserved** in docs (not conflated with post-remediation count).
- **Calendar V4:** migrations **0068–0072** applied; both economic tables present; public paginated calendar RPC HTTP **200**; anon direct `catalyst_events` reads denied; narrow economic `service_role` grants verified.
- **Persistent RVOL:** `20261129103000…` applied as **0073**; column present; publish RPC remains `service_role`-only; Layer C objects **preserved**. Natural scanner `rvol_5m` publication acceptance **pending**.
- **Edge (reported fingerprints only):** `sync-economic-calendar` **`c30be3f0…`**; `sync-screener-data` **`af758645…`** (ten authorized functions deployed). **Do not** assert scanner **v530** as verified current running revision after this deploy.
- **Migration ledger:** **68 → 75** entries; Lovable editor commit **`e5f0a011`** (seven applied artifacts + regenerated types). Four SQL files byte-identical to GitHub; three differ only by trailing newline. **Do not** delete/replay/reconcile history or blindly import Lovable-generated types into `main`.
- **AI provider:** Anthropic failure confirmed **credit exhaustion**; **2,507** successful Watchlist analyses Nov 27; both Daily Briefs stored. LESL/NVVE market-data errors + unexplained AI-stage errors remain final-acceptance observations.
- **Calendar ingest:** initial gov sync HTTP **200** partial coverage; one Fed event persisted; **BLS HTTP 404** was confirmed source defect (corrected in pending PR). Deduplication runtime acceptance **pending**. Finnhub economic ingest **disabled**; recurring economic cron **disabled**.

## Development checkpoint — November 29, 2026 (Standard-tab 5m RVOL publish — merged #287)

- **`main` baseline:** **`0b3c2751ef096e1b08297cff16e91efbd20fce3b`** (PR **#286** merged — Calendar V4 migration safeguards + TRUNCATE remediation source). PR pending: Edge `sync-screener-data` persists **`rvol_5m`** on standard-tab `screener_results` via read-only Radar V2 overlay at publish (migration `20261129103000`; **not applied**).
- **Lovable Nov 28 evidence:** **28** affected tables, **30** broad RLS policies (**27** SELECT, **3** INSERT), **56** excessive `anon`/`authenticated` TRUNCATE grants; corrected source parity **PASS**; read-only catalog verification **supported**; isolated production SQL execution **BLOCKED**; **no** production mutations from this channel.
- **5m RVOL:** trusted Radar V2 values only; session/skew coherence; null when unavailable — **no** provider refetch in scanner finalize.

## Development checkpoint — November 28, 2026 (Calendar V4 + DB security recovery — git only)

- **`main` baseline:** **`547da36923e4e7b4b05f2678351e427da11e8b4c`** (PR **#285** merged — Historical Intelligence execution safeguards source complete). **Open:** Calendar V4 **isolated production activation** (owner/Lovable); TRUNCATE remediation migration **separate** authorization; runtime calendar acceptance **deferred**.
- **Nov 26 Lovable evidence (retrieved Nov 28):** **28** tables, **30** broad SELECT policies (mostly intentional), **56** excessive `anon`/`authenticated` **TRUNCATE** grants; CRUD matrix **not** retained. Calendar blockers: **RLS-before-GRANT** on `20261126180000` / `20261126230000`; missing in-file `service_role` grants; rejected singleton `INSERT` — **source corrected** (GRANT-before-RLS, narrow grants, owner SQL + Edge upsert init). **Do not** `GRANT ALL` to bypass executor.
- **Historical:** worker **suspended**, **BKH**, **16/20**, provider **7432+7500/50000**; recurring historical + calendar cron **disabled**.

## Development checkpoint — November 28, 2026 (PR #285 execution safety final — git only)

- **`main` baseline:** **`1959c6490fee611241524023e8ee1f03fc69312e`** (PR **#284** merged). PR **#285** merged @ **`547da369`** — strict worker-exit reconciliation, pending-run restart blocking (exit **5**), durable halts before lock release.
- **Reconciliation contract:** terminal JSON alone insufficient; `catch_up_queue_state` + provider counters required for same `pendingExecutionRun`; `lastReconciledExecutionRun` prevents duplicate release. Production checkpoint **unchanged** (v57, BKH, 16/20, worker suspended).
- **Batch 6:** merged on `main`; newsletter Edge still deploy-pending; billing **ISS-011** deferred.
- **#283 brief architecture:** keyed inner **`AIBriefCardScoped`** (`userId:briefType`); generation guards; **not** `briefFetchStillValid`.
- **5m RVOL (standard tabs):** persisted on Edge publish in git (Radar V2 overlay at finalize); requires migration + `sync-screener-data` deploy; client overlay still fills gaps when DB null.

## Development checkpoint — November 27, 2026 (Catalyst & AI intelligence — git only)

- **`main` baseline:** **`c6278fde450df6ca58f5fc7f38c9c68ddcb52480`** (PR **#282** merged).
- **Catalyst editorial integrity:** Motley Fool / editorial publishers no longer inherit merger/earnings/etc. corporate labels from headline regex alone — `classifyCatalyst` + `reconcileIngestCatalystEventType` on `sync-catalyst-events`, UI via `reconcileCatalystEventTypeForPresentation`, AI Analyst via `catalyst-selection` demotion (AWK merger-chatter case).
- **Watchlist V2:** failed refresh keeps prior analysis but **`requestStatus` stays `failed`**; `priorAnalysisAvailable`, `refreshFailedWithPriorAnalysis`, `analysisFreshness` are separate (`watchlist-analysis-availability.ts`).
- **Catalyst reconcile:** `classifyCatalystPrecedence` entry (client + Edge); opinion vs factual news publishers split (`OPINION_EDITORIAL_SOURCE` vs Reuters/Bloomberg).
- **Brief card:** in-memory last-good brief scoped per `userId` + brief type; no `sessionStorage`; fetch generation invalidates stale responses; early AM window not cached when a later window is expected.
- **Not fixed without deploy/evidence:** Watchlist `AI_PROVIDER_ERROR` fast failures (~130–171 ms); AM/PM brief regeneration on page load; ISS-006 distribution activation; Calendar V4 SQL.
- **Preserved:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C, historical **BKH**, AI Trader shelved **2027**.

## Development checkpoint — November 27, 2026 (Scanner & market intelligence — git only)

- **`main`:** **`c921fae011187c33a909bbbe29a2df05966d1657`** (PR **#281** historical execution safety merged).
- **Scanner consumer fixes:** tab-local session alignment (NHL), intraday overlay breadth, PM early-close gate, float partial availability, trust/provenance ordering.
- **Not deployed:** Vercel frontend + any Edge changes; 5m RVOL on published `screener_results` rows remains **Radar overlay + activation**, not a new sync-screener publish path.
- **Historical:** source merged in **#281**; worker **suspended**, activation per `historical-catchup-activation-procedure-v1.md`.
- **Preserved:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C, 15m delayed data.

## Development checkpoint — November 27, 2026 (Historical Intelligence completion — git only)

- **GitHub `main`:** PR **#280** merged **`b0c6f46b0853e08a858c08eee8d02f359c24d1ea`** (Homepage My Assets + AI Trader nav shelve). Homepage runtime acceptance **deferred to final inspection**. AI Trader nav removed in Git; product **shelved until 2027**.
- **Historical queue (v57 BKH class):** Confirmed mechanism — dense **200-symbol** all-deferred windows (`ambiguous_identity` / `unsupported_ticker`), `maxEmptyResolutionBatches` abort before jobs, exclusive cursor failing to progress past the belt, campaign replaying identical empty burns. **Git correction:** exclusive advance past deferred windows, wrap-once `queue_cycle_exhausted`, empty-window bound **3**, per-run queue secret refresh, `stuck_queue_cursor` halt. **Worker remains suspended** (0 machines, preflight on). Campaign state preserved **16/20**, provider **7432+7500/50000**, cursor **`BKH`**, durable **599 / 340,797 / 32,939**, eligible ~**4735**, target **2026-11-25**, floor **2021-11-29**.
- **Episodes / Repeat Movers:** Source pipeline + Edge `apikey` already in place; freshness is **activation** after catch-up writes (stale since Oct 20 until backfill resumes). No client rebuild.
- **Recurring catch-up:** Engineering ready; scheduler **not** activated. Procedure: `docs/historical-intelligence/historical-catchup-activation-procedure-v1.md`.
- **Calendar:** Source recovery complete in git; production **still blocked** until owner/Lovable **isolated** five-file apply + Edge deploy; Nov 28 evidence: 28 tables / 30 policies / 56 TRUNCATE grants.
- **Preserved:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C. Development first; consolidated final inspection last.

## Development checkpoint — November 27, 2026 (Homepage Watchlist fix + AI Trader shelved)

- **GitHub `main`:** PR **#280** @ **`b0c6f46b`** (from PR **#279** @ **`56153eae`**). Lovable source synchronization **reportedly completed** (editor/runtime identity still independently unverified).
- **Calendar production:** Activation **blocked before changes** (migration safeguard conflicts + singleton INSERT rejection). **Source corrected** on `main` after **#285**. Inventory: **28** tables, **30** policies, **56** TRUNCATE grants (evidence Nov 28). SQL/Edge/ingest/cron **unactivated**.
- **Homepage My Assets:** Fixed in git (PR **#280**); **runtime acceptance deferred to final inspection**.
- **AI Trader:** removed from customer navigation; **deferred until 2027**. Infrastructure preserved OFF.
- **Preserved:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C; historical catch-up was still **suspended at `BKH`** pending this completion PR.

## Development checkpoint — November 26, 2026 (Catalyst Calendar V4 — merged; activation blocked)

- **GitHub `main`:** PR **#278** merged **`5d45869905cdf77c5abe9d85f7ab660214797417`** (Catalyst Calendar V4). Homepage V21 **`a7ddec2`** (PR **#277**). Later recovery merged as PR **#279** @ **`56153eae`**.
- **Production activation:** Lovable attempt **stopped before SQL** (ledger ambiguity + missing `service_role` grants on `economic_events` / `economic_sync_status`). Recovery migration **`20261126250000_economic_calendar_service_role_grants_v1.sql`** + runbook `docs/release/catalyst-calendar-v4-production-activation-v1.md` (five-file sequence).
- **Public catalyst read:** `public_catalyst_calendar_range_v1` RPC — no anon `SELECT` on `catalyst_events`.
- **Macro feed:** Finnhub gated by `FINNHUB_ECONOMIC_ENABLED`; entitlement via authorized POST `verify_only` only (GET does not probe Finnhub).
- **Lovable security:** Critical report — **28** tables “broad access” — inventory **pending**; do **not** Fix All in calendar recovery (`docs/release/lovable-rls-broad-access-finding-2026-11-26.md`).
- **AI on calendar:** `useCalendarCachedIntelligence` (read-only, no alerts/realtime); relevance guard for selected date. AI Analyst `prompt` handoff with scheduled vs reported tense.

## Verified continuity checkpoint — November 26, 2026 (Historical provider entitlement floor)

- **Polygon/Massive (current key, no upgrade):** five-year **rolling** boundary (moves daily with execution ET date). **Do not** treat Fly `HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE` as permanent — orchestrator should resolve per write (`automatic-entitlement-floor-v1.md`). Stored rows **before** the floor are **preserved** (gap semantics only for new fetches).
- **Historical catch-up Nov 26:** PR **#276** deployed as Fly **v57** `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK`. Pilot + 2 writing runs still the only durable progress (**599** securities / **340,797** rows / **32,939** episodes). v57 scans advanced a symbol cursor then **stuck at `BKH`** (repeated 200-symbol empty windows, **~4735** eligible unchanged). Campaign **16/20** executions; provider **7432** measured + **7500** reserved / **50000**. Worker **0** machines, preflight **on**. Do not resume until wrap/cursor cycling on deferred symbols is fixed.

## Verified continuity checkpoint — November 25, 2026 (scanner v530 + Option B ON; Layer C activated outside ledger)

- **GitHub `main`:** `9a86c34e0778f07bbd12db29e0a855d80737ff6c` (pre–authenticated-defects batch).
- **Scanner Edge v530**; Option B **ON**; Fly **v50**; ISS-043 **CLOSED**.
- **PR #272** eight-event alert CHECK + Layer C `20261116153000` + reconcile `20261125203000` applied **direct Lovable SQL outside migration ledger** @ **19:34:12 UTC** Nov 25; verification **19:34:12 UTC**; pubs **19:35** / **19:40** UTC (**107** / **108** rows, six durable tab evidence). **Migration ledger not marked applied.**
- **Authenticated launch defects (Nov 25):** Watchlist AI `AI_PROVIDER_ERROR` at ~130–171 ms with batch exhaustion — **precise Anthropic cause UNVERIFIED** (auth/model/billing vs other) without sanitized HTTP status/type from Edge logs; PR #275 adds surface-isolated model env, batch provider-wide containment, and fail-fast single-request behavior. Repeat Movers: episode table **staleness since Oct 20 confirmed**; ingestion failure mechanism **UNVERIFIED**; backfill owner-authorized only.
- **ISS-024 Layer D / ISS-034 / ISS-044** acceptance remain **OPEN** (degraded Gappers, opening-bell, closed-session).

## Verified continuity checkpoint — November 25, 2026 (ISS-034 boundary fix; historical)

- **Nov 25 Lovable read-only (16:36 UTC):** Scanner pubs Nov 23 **63/68/48** PM/RTH/AH; Nov 24 **49/62/0**; Nov 25 partial **65/18** PM/RTH; Nov 24 **58** consecutive retains (Gappers). Opening Nov 24 **09:30** / Nov 25 **09:40**: **7/7**, last marker `finalize_stage:merge_selections`, ~12 s after chunks, stale abort ~30 min, **no** established CPU/lease/DB cause, **no** Edge logs. **Root cause UNVERIFIED.**
- **Git fix (pending deploy):** Persist durable finalize marker after merge selection work + after `load_volume_baselines` — prior enter-only `merge_selections` marker misattributed kills in the merge→baseline gap.
- **ISS-043:** **PASS** Nov 23–25 (generations **04:00–19:55 ET**); no cron change.
- **Option B:** PR **#261** merged on `main`; prod **OFF**; compatible pre–Layer C DB; activation = Edge + owner flag (+ optional Vercel), **not** authorized here.
- **Preserved:** Nov 18 Edge fp e16fba30…; Fly v50; Layer C **BLOCKED**; PR **#272** migration **not applied**; ISS-034 **P0 OPEN**.

## Verified continuity checkpoint — November 22, 2026 (post-PR #265; docs-only, no deploy)

- **GitHub main:** be8659df81157a8964f709cce1d4a4caacf24243 (PR #265 merged). **Fly Radar worker v50** deployed November 18 ~18:06 UTC from PR #264 / 47f2136b; Radar V2 writes HTTP 200 and bridge timeout_ms=130000. v49 image deployment-01M7JK8SMFV0RP648PH6VBDN4G is recovery reference. **ISS-049 OPEN** for natural-timeout/backoff acceptance and historical burst correlation; no further Fly deployment approved.
- **ISS-034:** sync-screener-data-only Edge deploy November 18 ~17:10 UTC; submitted fingerprint e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd; Option B **OFF**; natural 17:15 UTC publish 7/7, 103 rows, six tabs evaluated, zero Gappers unresolved. Later latest published timestamp Nov 21 00:55 UTC (read-only), but **full Batch 191 multi-session acceptance OPEN**; actual running Edge revision ID unavailable.
- **AM Inbox ACL security correction COMPLETED in production:** PR #265 SQL applied **directly through Lovable Cloud, outside migration ledger**, after the normal migration mechanism stopped due to ambiguous Supabase/Drizzle history. Verified anon EXECUTE=false, authenticated=true, service_role=true, unchanged SECURITY DEFINER and function hash df1282e91f6667bb2dd45c704abbfca6. **Do not mark migration 20261118193000 ledger-applied or repair/replay migration history.** The existing Lovable deno.lock change was untouched. ISS-025 authenticated UI acceptance remains OPEN.
- **ISS-044 OPEN:** read-only Nov 22 radar_v22_closed_snapshot had **0** rows. Need naturally observed 20:00 ET closed-park evidence on Fly v50, not another speculative redeploy.
- **Known mitigations, no duplicate implementation:** Batch 37 Upstash market-data shared cache verified production, zero 429s in sampled 3 days; >20-symbol Radar history batches and continuation RVOL/AM Inbox qualified fallback present in deployed client. Authenticated history/UI acceptance unresolved. Watchlist temporary false Data Unavailable loading-state warning remains reported/unverified.
- **Canonical detailed session snapshot:** docs/release/stocksist-session-handoff-2026-11-22.md. GitHub source-sync does NOT deploy Edge, SQL, Fly or Vercel. Continue launch-critical, tightly scoped work; Nov 29 public launch target, no scope creep into AI Trader/billing/brokers/real-time feed upgrades.


Canonical constraints for Stocksist. Batch runbooks under `docs/` stay the detailed history. This file is the short version agents must keep true.

## Verified live checkpoint — November 15, 2026 (Batch 202 public site — git only)

- **GitHub `main`:** **`87759b67f1a0a3fe944d628b7011132afe45f3e2`**; Batch **202** branch pending — **ISS-038** copy fixes, **not deployed**.
- **ISS-044:** branch `cursor/iss044-closed-session-evidence` @ **`159c62c7`** (independent).

## Verified live checkpoint — November 14, 2026 (ISS-034 Nov 13 opening-bell evidence)

- **GitHub `main`:** **`72c1a57ca9e6aa77fea5b15cc6a0ed8606f481db`** (Batch **233** PR **#251** merged November **12**).
- **ISS-048:** source implementation **complete**; remains **OPEN only for authenticated production acceptance**.
- **GitHub → Lovable source sync:** Actions run **`43319836884`** **succeeded** (read-only check + guarded integration apply). Lovable **editor SHA** and **running Edge/Vercel/Fly identity** are **independently unverified**. Source sync **never** deploys Edge or SQL.
- **ISS-034 (Nov 13 RTH open):** **09:25** published **88** rows; **09:30** **7/7**, no publish RPC, **`prior_generation_retained`**, last durable **`finalize_stage:build_evidence`**, Gappers **`prerequisite_unavailable`**, NHL **`not_evaluated`**; **09:50** **101**; **10:05** **102** / six tabs evaluated. Batch **228** lease path **advanced**. Fail-closed RTH `day.o` / NHL day-range at the open; same-date 09:25 retained. **No** scanner behavior change. **ISS-034 OPEN** (Batch **191** matrix + Layers C/D). Runbook `docs/release/iss034-nov13-opening-bell-evidence-v1.md`.
- **ISS-044 (next P0):** Nov **12 20:00 ET** — **119** Radar candidates; **RAIN** / **SHFS** `COOLING`; **0** closed-session snapshot rows; feed still **`after-hours`**. Root cause **undetermined**. Do not mix with ISS-034 scanner changes. Fly **v48** rollback remains **v47** `deployment-01M73Z9VFR2SQ97S92HS9B06XX`.

## Verified live checkpoint — November 12, 2026 (Batch 233 Journal + Action Center)

- **GitHub `main` (at authoring):** **`c8a1296f6f39ba47f1ee58965d33851bc5fce3af`** (Batch **232** PR **#250** merged).
- **Batch 233:** **ISS-048** — Action Center workflow tiles + Journal Screeners handoff — **fixed in git**; later merged as PR **#251** @ **`72c1a57c`**. Journal **188** / handoff **173** contracts **pass** in CI-local tests; authenticated acceptance **NOT VERIFIED**.

## Verified live checkpoint — November 12, 2026 (Batch 232 Watchlist + Batch 231 scanner ledger)

- **GitHub `main`:** **`d4c77d1f45f7c484bb43123cd8f7ca7ae9fd751e`** (Batch **230**/**229** on earlier commits; Batch **232** branches from this SHA).
- **Batch 231 (acceptance only):** **502** published scanner jobs **Nov 10–12**, chunks + publish RPCs complete, NHL baseline loaded; **per-generation tab evaluation (Layer C) not stored on job rows** — still **NOT VERIFIED**.
- **Batch 232 (PR pending):** **ISS-047** — Watchlist V2 stale after `useAddToWatchlist` / stock-detail add; row workflow links omitted session `securityId` — **fixed in git**, not deployed. Authenticated Watchlist checklist **NOT VERIFIED** (`batch232-watchlist-reliability-v1.md`).

## Verified live checkpoint — November 12, 2026 (Batch 229 Catalyst + Batch 230 AM Inbox)

- **GitHub `main`:** **`34e8fb739b5b5ff2103c43c7c3ce72662429554a`** — Batch **229** PR **#248** merged (Catalyst earnings summary).
- **Authenticated Catalyst UI (owner-reported Nov 12):** **Upcoming Earnings 821**, **Reported in Last 24h 791** — **ISS-046 UI verified**. Do not re-litigate Batch 229 counter work.
- **ISS-025 OPEN:** AM Inbox continuation authenticated visual acceptance **NOT VERIFIED**; Batch **230** adds workspace timeout + navigation helper fixes only (`batch230-am-inbox-continuation-v1.md`).

## Verified controlled production deploy — November 12, 2026 ~12:18 ET (Batch 228)

- **GitHub main:** `caefbe6b5e5d83582d0a69c8cf6f74bf3b0d0def` (PR **#246** merged); **Lovable editor source:** `09266183e352b6a21f61acbd10d23ce91b2016f8` (scanner entrypoint, handler and shared runtime imports checked against main).
- **Owner-authorized one-time rollback exception:** actual previous Edge revision not obtainable; source-only fallback `e7a3eaeeceec1310e941d263dd5df63fd3b76998` is NOT guaranteed to reproduce previous deployed binary. No blanket exception for later deployments.
- **Lovable Cloud executed:** exactly **one `sync-screener-data` Edge deployment**, reported success, **12:18:24–12:18:34 PM ET**, fingerprint `07656eebf28569838df72838ea1f5c2026344167eb157b2728b25291bcbe3e29`; OPTIONS **200**. **Before/after platform version IDs unavailable**. Edge runtime identity and opening-bell behavior remain unverified.
- **Read-only 12:19 ET checkpoint:** feed status available, **107** rows, last publish **12:15 ET** before deploy (not acceptance of new version). **ISS-034 OPEN** until natural Nov **13 09:30 ET** publish/lease check; Batch 191 C/D, Radar close, NHL UI still pending.
- **Unrelated Lovable source side effect:** Penny client was restored to `main`; Lovable auto-regenerated `src/integrations/supabase/types.ts` again to match an unapplied Penny migration, causing a frontend preview type error. No Penny UI, SQL or source feature activation. Reconcile separately, do not include in scanner Edge rollout.
- **No** SQL/migrations, Fly, cron, secrets, frontend publish, other Edge or Penny/overnight activation. Release record: `docs/DEPLOYMENT_STATUS.md` and Batch 228 runbook.

## Verified live checkpoint — November 12, 2026 (Batch 228 opening-bell finalize)

- **GitHub `main`:** **`e7a3eaeeceec1310e941d263dd5df63fd3b76998`** (Batch **227** merged).
- **09:30 ET pattern (Nov 10–12):** 7/7 chunks, no publish, null `abort_reason`, ~12–15 min abort; last marker often `finalize_stage:claim_finalize_lease` — **lease-expiry abort path confirmed**; **CPU NOT VERIFIED**. Batch **228** Edge fix: release expired finalize leases before `abortExpired`; tighten resume gating; marker after successful claim.
- **Nov 10 after-hours ledger:** **48** published, **0** aborted, **48/48** chunk+publish RPC complete (**not** full UI acceptance).
- **ISS-034 OPEN** until post-deploy acceptance. Runbook: `docs/release/batch228-opening-bell-finalize-v1.md`.

## Verified live checkpoint — November 12, 2026 ~11:00 AM ET (Batch 227 PR #245)

- **GitHub `main`:** **`6a969e9457909444adce6f582172e40e3f9eee0e`** — Batch **226** Penny persistence/read **merged** (PR **#244**, files only; **not** SQL/Edge activated).
- **Publication ledger (read-only Lovable, Nov 11–12):** **Nov 11** PM **66/0**, RTH **71/2**, AH **48/0**. **Nov 12** through **~11:00 AM ET:** PM **66/0**, RTH **16/1** (partial day). Opening **09:30** aborts **Nov 11** and **Nov 12:** **`finalize_stage:claim_finalize_lease`**; **Nov 11 09:45** **`prior_generation_retained`**. **Do not** infer CPU-specific root cause. **Nov 10 ~1:30 PM** ledger and **Nov 10 AH not accepted** remain in Batch **191** — **preserved**.
- **Current feed @ ~11:00 AM Nov 12:** **104** rows; six tabs **`evaluated`**; Gappers **0** unresolved; NHL **`available`**; Day Trade Radar **4** rows; other five tabs **20** each.
- **Radar V2:** `radar_v22_closed_snapshot` **0** rows; **Nov 12** `radar_v22_candidates` **176** rows. **ISS-044 OPEN** — closed-session eligibility and **20:00 ET** park **not** accepted.
- **ISS-034** / **ISS-024** **OPEN** (Batch **191** matrix + Layers **C/D** incomplete). **ISS-045:** 219.3B on `main`; **Vercel production deployment identity NOT VERIFIED**; UI **NOT VERIFIED**.
- **Docs PR #243:** superseded in intent by Batch **227** — **do not merge #243** without owner review; **do not close automatically**.
- Runbook: `docs/release/batch227-scanner-p0-acceptance-v1.md`.

## Verified live checkpoint — November 10, 2026 (~1:30 PM ET, Batch 191 / PR #233)

- **Publication ledger (owner-verified, Lovable read-only DB):** ET session totals Nov **6/9/10** — see `docs/release/batch191-scanner-acceptance-v1.md`. Nov **10** RTH through **1:30 PM:** **43** published (all **7/7** + publish RPC), **4** aborted. **Nov 10 after-hours:** **48** published, **0** aborted (**48/48** chunk+publish RPC) — Batch **228** ledger attestation; **UI Layers C/D NOT VERIFIED**.
- **Current feed:** **107** rows @ ~1:30 PM; six tabs **`evaluated`**; Gappers unresolved **0**; NHL **available**. Ledger **verified**; historical per-tab evaluation on all jobs + authenticated UI **not verified**. **ISS-034** / **ISS-024** **OPEN**.

## Verified live checkpoint — November 10, 2026 (Batch 218 ISS-034 evidence)

- **GitHub main:** `a23c7474175cde3a044c09dbe35d646c80cdc745` (Batch 217 follow-on preview-auth parity #231).
- **Scanner (owner-reported Nov 10 RTH):** Primary screener publishing normally by **12:35 PM ET** — **106** published rows, six tabs evaluated. **98** successful publications and **4** aborted jobs through 12:35 ET. **32** consecutive successful publications **10:00 AM–12:35 PM ET**. **09:30:** aborted — **mechanism NOT conclusively established** (`abort_reason` / `abort_evidence` **null**; last progress **`finalize_stage:claim_finalize_lease`**; Gappers unresolved **3** does not prove mechanism). **09:45 / 09:50 / 09:55:** **confirmed `prior_generation_retained`** (**no** confirmed new **`http_546`** on those three). Gappers `unresolved_gap_input_count` **3 → 0** by 10:00 supports **transient incomplete gap-input accounting** — **not** symbol-level provider proof. **09:45** abort evidence includes Gainers/Losers **`prerequisite_unavailable`** as **tab status only**, not an independently verified provider failure. Fail-closed preservation safeguards **unchanged**; do not weaken.
- **November 9 09:30 `http_546`:** DB-confirmed Edge resource limit; **finalize stage and CPU-specific cause NOT VERIFIED** (no `finalize_stage:*` on row; sampled Edge logs inconclusive). Batch **216** markers apply to **future** failures after owner-reported deploy — they do not retroactively name Nov 9.
- **ISS-034:** **OPEN** — partial Nov 10 RTH stability does **not** satisfy full **Batch 191** RTH/AH matrix. After-hours and multi-day acceptance still required.
- **ISS-044 (P0):** V2 publication stall — Batch **219.3A** merged (`dc9305f`); Fly worker **v48** deployed 2026-11-11 (`deployment-01M75N75WEW46WCQT8DAP9JFCC`). Closed-session snapshot tables still unaccepted until weekday **20:00 ET** park verification. Rollback **v47** `deployment-01M73Z9VFR2SQ97S92HS9B06XX`.

## November 9, 2026 post-Batch 217 source-sync conflict (historical)

- **Batch 217:** PR #230 squash-merged into GitHub `main` at `79260fbb10673f96ace21bae491c8953c42fe3c4` (AM Inbox symbol-aware Screeners handoff). Vercel PR check passed; authenticated production AM Inbox acceptance remains open (**ISS-025**).
- **GitHub → Lovable source sync:** owner activated `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true`, and push-run `42717914109` triggered automatically but correctly failed closed with `CONFLICT` / `unexpected_paths: [src/integrations/supabase/previewAuthStorage.ts]` on Nov 9. Integration/editor `b54b328ae9745ebad67a888806f19d0013c7f1b1` remain **one main commit behind**. The unapproved path is a generated Lovable preview-auth source change (broader UUID syntax + `live--UUID-thr_*` host parsing); do not add an authentication file to the blanket overlay allowlist, reset the Lovable branch, or force-push. A narrowly scoped review PR backports the exact Lovable version to GitHub main and preserves its behavior. **ISS-040 OPEN until clean subsequent apply plus editor parity is observed.** Source sync never deploys Edge or SQL.

## Verified live checkpoint — November 9, 2026 evening (supersedes afternoon labels below)

- **GitHub main:** `17a31da8fcb22ad89abdb623edc950f2094e849e` (Batch 216 PR #229 merged). GitHub → Lovable one-time apply **passed** in Actions run `42676903219`; integration/editor contained all main commits (`2708cc04`, later `b54b328a`). Owner enabled `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true` for ongoing guarded automatic forward-sync. **ISS-040 remains open solely for unattended post-merge monitoring/acceptance**, not activation or source parity; Edge deploy remains separately gated.
- **Edge (owner-reported):** Batches **215** and **216** Lovable Cloud Edge deployment **completed**. Closed-session observation for **ISS-043** and finalize-stage production correlation for **ISS-034** remain open. HTTP 546 root cause remains **NOT YET VERIFIED**.
- **AM Inbox (ISS-025):** Nov 9 RPC returned **3,776** active rows / **1,525** symbols / ~**4.1 MB**. Batch **217** measures client processing (~**424 ms**) and adds missing symbol-aware Screeners handoffs. Authenticated UI acceptance **NOT VERIFIED**.

## Verified live checkpoint — November 9, 2026 afternoon (historical; superseded above)

- **GitHub main:** `ff81065b8edf5a02c54ba356105965f23466c2ae`. **One-time** GitHub → Lovable source sync succeeded. Integration and editor are `fee9ab51`. The repository activation variable was returned to **false**. Permanent automatic synchronization is **not** active. **ISS-040 stays OPEN** for ongoing automation.
- **Scanner:** 09:30 ET completed 7/7 chunks, entered finalization, recorded `continue_last_error=http_546`, and aborted without publication. Lovable Edge runtime **v518** was observed. Available logs did not name the failing stage or prove CPU exhaustion. The scanner recovered: 11:50 ET published **113** rows across six tabs. The last 12 observed jobs, 10:55–11:50 ET, all published. **ISS-034 stays OPEN.**
- **Batch 216 / 216.1:** root cause of the 09:30 HTTP 546 is **NOT YET VERIFIED**. Source-only change persists a bounded `finalize_stage:*` marker via one conditional UPDATE (six durable stages; real errors preserved) and keeps it when the parent records `http_546`. Later owner-reported Edge deploy completed with Batch 215.

## Verified live checkpoint — November 9, 2026 morning (historical; superseded above)

- **GitHub main:** `c7cf47eea30a70b86a6edae03b572268d2202b15` (Batch 215, PR #227, merged Nov 7). Batches 210–215 / PRs #220–#227 are merged, including #223 (source-sync controller), #224 (Operations UI), #225 (diagnostics RPC source), #226 (admin guard), #227 (closed-session/23×5-ready session control). Older “PR not merged” paragraphs below are dated historical records, not current Git status.
- **Source-sync not complete:** integration branch `cursor/lovable-sync-from-main-20261024` and Lovable project active SHA both `a751f7d5854114fab651f0fbd29214c3da5bff0d`. GitHub compare `main...integration`: integration **behind by 5** main commits, **ahead by 86** Lovable-overlay commits. Latest Batch 211 push workflow run `42378183167` checked successfully; apply job **SKIPPED**. **ISS-040 OPEN.** Do not bypass guarded workflow, reset, rebase, force-push, or auto-merge the overlay back into main. Owner-approved activation of `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true` must be separately controlled and disabled after a one-shot acceptance unless ongoing automation is separately approved.
- **Scanner live evidence, November 9 ~09:38 ET:** premarket produced **61 published generations** (04:00–09:00 ET). The 09:05 job completed 7/7 chunks but entered finalize and was later **aborted**; fresh 09:20 and 09:25 jobs published **94 rows**. The 09:30 job completed 7/7 but recorded **`continue_last_error=http_546`**, remained `finalizing` at inspection, and did **not** record a publish. The most recent feed row at that inspection was 09:25 ET (94 rows, six tab counts). HTTP 546 indicates an Edge resource-limit event; CPU-specific cause of this new occurrence is **not** independently established by DB records. **ISS-034 P0 remains OPEN**; correlate this job with Lovable Cloud Edge logs.
- **Session matrix:** Friday Nov 6 RTH 47 published, 26 aborted (09:30–16:00 ET). Friday after-hours 48 published. Saturday Nov 7 and Sunday Nov 8 each had **288 aborted generation jobs** across the day. These weekend classifications are closed-session jobs, regardless of wall-clock hour. **Batch 215 git fix is merged, but its Edge activation is NOT VERIFIED; ISS-043 remains OPEN.** Do not disable cron 25 or confuse cron invocation with new-generation eligibility.
- **Operations RPC:** live Lovable Cloud query confirmed `get_ops_scanner_diagnostics_v1(integer)` exists, `authenticated` can EXECUTE, `anon` and `service_role` cannot, and function `search_path` is empty. The earlier “Batch 213 migration not applied” statement is **superseded as an assertion about function existence**, but **migration ledger/DDL provenance remains UNVERIFIED**. Do not reapply SQL without ledger reconciliation; authenticated UI/admin-role acceptance remains unverified (ISS-042).
- **Launch gate:** November 29 target remains **AT RISK**, pending repeated RTH/AH scanner acceptance, source-sync acceptance, targeted release activations, 23×5 provider/pipeline prerequisites, and final truthful delayed-feed/SEO/UX verification. Do not present Git parity as runtime parity. Keep AI Trader, broker, billing, and major real-time feed upgrades deferred.


**09:42 ET log/source follow-up:** Lovable's diagnostic read found Edge runtime **version 518**, a **09:35 ET HTTP 409** for `sync-screener-data`, but no matching 09:30 HTTP 546 request record, stage-enter/exit evidence, or explicit `CPU Time exceeded` message in its sampled 14:25–14:40 UTC log window. The **database** `continue_last_error=http_546` on the 09:30 job remains confirmed. Exact runtime failure stage and CPU-vs-other-resource cause remain **UNVERIFIED**; prioritize correlating logs and bounded stage tracing, not speculative infrastructure changes. During this Lovable **plan-mode** log review, Lovable created **two Git commits altering only `.lovable/plan.md`**; the new integration **and editor** tip is `a751f7d5854114fab651f0fbd29214c3da5bff0d`, **86 commits ahead** of main and still **5 behind**. GitHub compare verified no other path changed between the previous and new integration tips. The plan artifact is a Lovable-only overlay, not a backend deployment.

## Current source-sync checkpoint — November 6, 2026 (Batch 211 PR under review)

- **GitHub main:** `88de3533da1a8fad64e0664cb810b322ee424719` (Batch 195.1 PR #222 merged). **Lovable integration:** `cursor/lovable-sync-from-main-20261024` @ `3ec5f7cd193ff49d03782781421fcbae3bd4678e`, verified to contain main; Lovable editor reported same integration commit. Later dated sections remain historical snapshots, not the current Git tip.
- **Batch 211:** source-only forward-sync controller proposed in `.github/workflows/lovable-source-forward-sync.yml` and `scripts/lovable-sync/`. Read-only check is default. Automatic writes to the Lovable integration branch **MUST remain disabled** until owner explicitly approves activation of `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true`; no branch writes are authorized by the PR alone. No Edge, Fly, Vercel, migration or production job deployment is implied. Runbook: `docs/release/batch211-lovable-source-forward-sync-v1.md`.
- **Production acceptance remains open:** ISS-028 (Catalyst frontend/backend rollout), ISS-034 and ISS-024 (RTH/AH scanner), ISS-036 (Radar numerical acceptance), ISS-039 (live binary provenance). Git source sync is NOT a production release attestation.


## Operations Control Center (Batch 212, read-only)

- `/admin/operations` observes; it never repairs, replays, deploys, restarts, or activates. Runbook `docs/release/batch212-operations-control-center-v1.md`.
- Missing evidence is **Unknown**, never green. Overall health is driven by scanner publication, provider freshness and the Fly worker first; source sync and provenance are reported separately.
- Source parity (integration contains main) is not runtime identity. Owner-reported versions (e.g. Edge v516) stay Unknown without a platform digest (**ISS-039**).
- Generation job rows, leases and Edge logs are service-role / Lovable Cloud only, so V1 shows them as Unknown. Exposing them needs a separately approved admin-only read RPC; do not add direct table grants.
- **Batch 213** supplies that RPC: `get_ops_scanner_diagnostics_v1`. It is `SECURITY DEFINER`, uses `search_path=''`, checks `has_role(auth.uid(),'admin')` inside the function, grants EXECUTE to `authenticated` only, and returns a redacted, bounded projection (at most 20 jobs and a ±2-week exception calendar). It never returns ticker universes or payload columns. Migration `20261106200000` is **not applied** until the owner approves it in Lovable Cloud (`docs/release/batch213-secure-scanner-diagnostics-v1.md`).
- Only explicit CPU-limit wording counts as confirmed CPU exhaustion; HTTP 546 is an Edge resource limit; generic 500s and wall-clock timeouts are not CPU evidence.

### Unified equity session control (Batch 215)

- One unified equities scanner. `_shared/markets/equity-session-control.ts` is the schedule contract. The staged `cron` action skips **new** generations when the session is not scan-eligible: weekend, calendar holiday, weekday nights, and the maintenance pause. Cleanup, reconcile, resume, `continue`, and `finalize` always run. Do not disable cron job 25 to save closed-session work.
- 23×5 overnight (Sun–Thu 21:00–04:00 ET, belonging to the next trading day) is built in but **off**. It needs an exchange effective date, provider confirmation, and owner authorization env flags, **plus** an overnight pipeline batch that flips `OVERNIGHT_SCANNER_PIPELINE_READY`. The calendar date alone never activates it. CME futures hours never drive the equities scanner.
- An unreadable exception calendar fails open on weekdays (scan), so a missing calendar can never silence a trading day.

### Admin access (Batch 214)

- `AdminGuard` fails closed and makes the cause visible. No session goes to `/login?next=…`. A signed-in non-admin sees Access Denied with their email and user id. A `has_role` error shows "Could not verify" with retry. Only `has_role` → `true` renders admin pages.
- The `admin` role lives only in `public.user_roles`, and client writes to it are blocked by RLS. No migration grants it. Grant it per user through Lovable Cloud with owner approval, never as a git migration (that would commit user ids). Procedure: `docs/release/batch214-admin-access-states-v1.md`.

## Historical operating baseline — 2026-11-05 (post Batch 190.15 activation)

**GitHub `main`:** `3c810c4bafa36bf547d2235451a7643d9e1f7cbe` (Batch **190.15** PR **#217** merged atop Batch **190.14** / **196.2** continuity). Preserve Lovable-specific generated files and migrations.

**Batch 190.15 (reported production activation):** PR **#217** merged. Lovable Cloud **`sync-screener-data`** Edge deployed **2026-11-04** (dual-read before SQL). SQL source on GitHub: **`supabase/migrations/20261104230000_screener_sync_slim_control_json_v1.sql`**. Lovable Cloud reported apply via **Lovable-native Drizzle** (**ledger idx 68**). **`supabase_migrations.schema_migrations`** has **no** row for `20261104230000` — record only; **do not edit or backfill either ledger** from docs. Reported RPC JSON sizes: full job ~**8.60 MB**; **`control`** **407 bytes**. First natural post-migration generation: **85** rows, six tabs evaluated, **7/7** chunks, publication reported for that run. Coordinated rollback requires a new approved SQL change if Edge is reverted after apply (see `docs/migration-drizzle-supabase-notes.md`).

**Batch 192 (reported production activation):** Vercel frontend + Lovable Cloud **`generate-daily-brief`** Edge deploy recorded for AM Inbox / brief evidence-cutoff scope. **ISS-025** authenticated visual acceptance remains **NOT VERIFIED**.

**Lovable Cloud `sync-screener-data` (historical acceptance):** November 1 deployment/integration source reported as `ccb4055b3f8b84c46fa38529844150c140638705`. November 2 naturally scheduled premarket acceptance reported **PASS** with seven consecutive successful publications (04:00–04:30 ET), no new recorded `http_409` publication failures, and latest publication row counts of 60, 62, and 63. Treat these as acceptance evidence for the covered premarket window only.

**PR #193 D1:** merged `4f7c10db`; deployed fingerprint `23980c312052a4cb5de5be12e3a32b178e1d1fa8104c39f384e02f13845e6f03`. November 2 premarket acceptance for that window is reported PASS.

**ISS-034 P0** remains **OPEN** until Batch **191** regular-session and after-hours acceptance criteria are verified across **repeated** production windows. Do not claim permanent CPU reliability from a single post-**190.15** publication or from premarket-only evidence.

**Nov 4 2026 publication failures (confirmed, preserved):** `sync-screener-data` **v506** finalize **HTTP 546** after 7/7 chunks; stranded **`finalizing`** job / generation **`09346799…`**. **Batch 190.12** SQL and **Batch 190.13** cron `{}` normalization are **already deployed** on Lovable Cloud. Do not reapply either. Never hand-edit the production job row.

Deferred product/platform work is batched **203–209** in the master register (not active implementation). **Batch 210** (Unified Release Control V1) adds **git-only** immutable manifests and read-only verification — see `docs/release/batch210-unified-release-control-v1.md` and **ISS-039**; it does **not** replace Batch **191** acceptance or close **ISS-034**.

### Batch 190.16 production checkpoint (2026-11-06, reported)

Owner-reported Lovable Cloud **`sync-screener-data`** Edge **version 516** and six consecutive successful natural premarket generations (narrow premarket window only). Git-recorded narrative: `docs/release/manifests/batch210.example.190.16.historical.v1.json` → `historical_evidence.production_checkpoint_2026_11_06`. **ISS-034** remains **OPEN** until **Batch 191** regular-session and after-hours acceptance; the Batch 210 verifier keeps **runtime** as **UNKNOWN** without platform-attested digests (**ISS-039**).

### ISS-034 Option B — degraded Gappers publish (2026-11-16, git only)

**Flag:** `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH=true` (exact string; default off). When on and **only** Gappers is `gap_input_coverage_incomplete`, publication may proceed with **zero Gappers rows** and honest `prerequisite_unavailable` evidence. **Not deployed.** Depends on PR **#260** + separate Option B PR. **ISS-024 Layer C** migration not required for evidence shape but recommended for job audit.

### Batch 191.1 — Gappers split-scale evidence (2026-11-06, git)

**Merged:** PR **#221** → `67e3418a` on `main`.

**Confirmed:** Some regular-session runs completed **7/7** staged chunks but skipped publication because Gappers tab evidence degraded to **`prerequisite_unavailable`** (`gap_input_coverage_incomplete`) when the **only** remaining “unresolved” volume-active symbols were **intentionally** ungapped under the existing **`impliesSplitScale`** guard (sub-penny / CA mismatch). That path must not count as missing prior-close inputs.

**Fix:** New counter **`split_scale_suppressed_count`** + helper **`gapSuppressedOnlyBySplitScaleGuard`** — see `docs/release/batch191-1-gappers-split-scale-evidence-v1.md`. **ISS-024** / **ISS-034** remain **OPEN** until Batch **191** session acceptance.

### Session recovery note (unrelated client file)

During a prior session recovery, uncommitted work on `src/lib/screeners/screener-radar-intraday-overlay.ts` was **reverted** to match `main`. That change was **not** tied to Batch 210 / release-control scope in this thread. **Do not restore or modify** that file here without a separate review and task.

## Product

- Public name, domain, and canonical origin: Stocksist, `stocksist.com`, `https://stocksist.com`.
- Repository and several internal ids still say Hedgefun (`hedgefun-insights`, MCP server id `hedgefun-mcp`). Those ids are not the public brand.
- Legacy hostname redirects are declared in `vercel.json`. Do not advertise that host as a canonical origin.
- Lovable preview hosts are not production. `src/integrations/supabase/previewAuthStorage.ts` may list them for preview auth only.

## Screener sync — Edge CPU is a hard constraint

Lovable Cloud runs Supabase Edge Functions; **`sync-screener-data` billed CPU (~2s per invocation) is a hard budget**, not a tuning target. Staged sync (Batch 190) exists because a single monolithic pass at ~13k symbols exceeded that limit before atomic publish (**ISS-034**, HTTP **546**).

**Order of operations:**

1. **Optimize on Edge first** — remove duplicate full-universe scans, reuse chunk accumulators, split finalize stages with enter/exit logs, keep atomic publish + lease/idempotency on Edge (Batch **190.14** and follow-on Edge-only batches).
2. **Prove in production** — stage logs and successful `published` generations; local wall-clock benchmarks are regression hints only, not proof of Edge CPU headroom.
3. **Fly offload only if Edge still cannot reliably finalize** — move **CPU-heavy, pure computation** (selection merge, G/L rank on full snapshot, row/evidence assembly) to **`stocksist-radar-v22-worker`**, which already ships shared `selection.ts` and is not Edge-bound. **Do not migrate Supabase off Lovable**, change Fly machines/scaling, or deploy worker/bridge/Edge changes without an **approved batch**. Edge remains orchestrator: cron/chunks, lease CAS, **`publish_screener_sync_staged_generation_v1`**, and Postgres truth. Worker writes prepared artifacts via existing **`radar-worker-bridge`** pattern (`RADAR_WORKER_SECRET`), not `SUPABASE_SERVICE_ROLE_KEY` on Fly.

Batch 190 explicitly chose Architecture A (Edge staging) over Fly; that choice stands until production proves finalize still exceeds Edge CPU after 190.14-class fixes.

## Platform ownership

**Supabase is managed within Lovable Cloud.** Project id: `zcjptaolpumhtlwhlemq`.

| Surface | Owner | Role |
| --- | --- | --- |
| Application source | **GitHub `main`** | Authoritative code, migrations in git, Edge Function source, tests, PRs |
| Supabase production | **Lovable Cloud** | Managed Postgres, Auth, Edge deploy execution, migration apply, secrets, logs, backend configuration |
| Public web | **Vercel** | `https://stocksist.com` SPA hosting |
| Backend implementation | **Cursor** (in repo) | Write and review `supabase/migrations/`, `supabase/functions/`, shared modules, and tests; merge to `main` |

Route production Supabase operations through **Lovable Cloud first**. Do not instruct the user to create or use a separate Supabase account or obtain a personal **`SUPABASE_ACCESS_TOKEN`** by default. If Lovable lacks a needed management capability, report the exact limitation instead of assuming direct Supabase dashboard or CLI access.

Merging to `main` updates git only. Production Supabase state changes when Lovable Cloud (or an explicitly approved ops path) deploys or applies work from `main`. Never publish the production frontend through Lovable; Vercel deploys from GitHub.

## Source of truth

- GitHub `main` is the authoritative **application** source. Lovable preview hosts are not a second production line.
- **Active Lovable integration branch:** `cursor/lovable-sync-from-main-20261024`. After each `main` merge, **forward-sync** the integration branch from `main` without merging the whole integration branch into `main`. Do not merge `cursor/chat-single-pass-v1`.
- **Archived recovery branch:** `cursor/chat-single-pass-v1`. Source of analyst commits below; large divergence is historical — not current Lovable sync state. Do not merge it.
- `origin/cursor/catalyst-evidence-depth-v2` (`c3bb034a`) is a narrower parallel of the same analyst work. Recovery used archived-branch versions.

## GitHub ↔ Lovable Source Synchronization

- **Authoritative source:** GitHub `main` is the authoritative application history. Lovable does not replace `main`; the integration branch carries Lovable-native overlays on top of forwarded `main` commits.
- **Integration branch:** `cursor/lovable-sync-from-main-20261024`. Preserve Lovable-only paths there; never merge that branch wholesale into `main` as a substitute for review.
- **Batch 211 controller:** `.github/workflows/lovable-source-forward-sync.yml` plus `scripts/lovable-sync/forward-sync.mjs`. Default runs are **read-only** (`check`). **Apply** (push to integration) requires repository variable `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true` and owner-approved configuration; PR runs never apply.
- **Trigger and conflict protection:** When activated, pushes to `main` can run check then apply. The controller fetches fresh tips, validates overlay allowlists and ancestry, merges only in a disposable worktree, and **never** force-pushes, rebases, or resets protected refs. **CONFLICT** or **UNKNOWN** ends the run without overwriting the integration branch. Bounded retries handle normal concurrent push rejection only.
- **Separation from deploy:** Source sync does **not** deploy Vercel, Fly, Lovable Edge Functions, or apply SQL. Those stay separate owner-approved batches and Lovable Cloud operations.
- **Recovery, disable, rollback:** Remove or set `STOCKSIST_LOVABLE_SYNC_ACTIVATED` to non-`true` to keep all runs check-only. On conflicts or bad merges, fix on a reviewed branch and fast-forward only after human verification — see `docs/release/batch211-lovable-source-forward-sync-v1.md`. Do not “recover” with `--force` on integration or `main`.
- **Lovable editor SHA:** Remote Git integration tip **≠** guaranteed Lovable editor loaded commit. Independently verify the Lovable project’s reported active SHA or supported Git re-check after a sync.

**Monitoring (ongoing):**

- Compare **`origin/main`** and **remote integration** tip SHAs; record last **SYNCED** / successful apply from workflow artifacts.
- Capture **Lovable editor / project active SHA** when the product exposes it; treat absence as unknown for editor parity.
- Track **last successful synchronization** (artifact timestamp + integration `integration_sha_after` from `status.json`).
- **Failed runs** (FAILED job, or `status` not SYNCED on apply): alert owners; **CONFLICT** / **UNKNOWN** require human triage — no silent ignore.
- **Escalation:** CONFLICT or UNKNOWN means automatic forward-merge stopped; do not bypass with force-push or unapproved shortcuts.
- **No silent failures** and **no automatic force-push recovery** — ever.

**Issue tracking:** **ISS-040** stays **OPEN** until real **GitHub `main` → Lovable integration** automatic synchronization is **verified** in production (not merely merged). Latest human-verified numbers belong in `docs/DEPLOYMENT_STATUS.md`; **per-run** evidence stays in **GitHub Actions artifacts**, not a new doc commit on every sync.

## Master roadmap (2026-10-28)

- **Active register:** `docs/release/STOCKSIST_MASTER_PENDING_BACKLOG_2026-10-28.md` (batches **190–209**).
- **Current continuity state:** Batches **190.9–190.15** are merged on `main`; Batch **190.15** Edge + migration activation is reported complete. November 2 premarket acceptance is recorded. Batch **191** remains **PARTIAL** until regular-session and after-hours evidence is verified (**ISS-034 OPEN**).
- **Historical batches 171–189:** complete in git; open work is **acceptance/ops** under **191–198**, not reimplementation.
- **Batch 174 / 175:** unfinished **verification** (batches **191–192**). PR **#174** closed without merge.

## Recovered analyst catalyst evidence

Ported from `cursor/chat-single-pass-v1` onto current `main` by cherry-pick, then tightened so a wrong ticker, a stale event, or a missing source cannot become a confirmed catalyst.

| Source commit | Subject |
| --- | --- |
| `68c88114` | feat(ai-analyst): catalyst evidence depth v2 for CURRENT_CATALYST |
| `2f22387b` | fix(chat): prioritize catalyst evidence in bounded analyst intelligence delivery |
| `ed75aa71` | fix(ai-analyst): improve catalyst source recovery and financial fact extraction |

Decisions kept with the port:

- Client modules in `src/lib/ai-analyst/` and the Deno copies in `supabase/functions/_shared/ai-analyst/` stay separate. Change both when the evidence rules change.
- `supabase/functions/chat/analyst-intelligence-delivery.ts` bounds the chat packet at 4500 characters. Priority facts need a source URL and a statement. Lower-priority rows shrink first. If even the minimal packet exceeds the budget, chat omits the intelligence block.
- An official or ticker-specific web hit must name the asked symbol or its known company in the title, snippet, or a non-SEC host. A `sec.gov` URL counts only when the title or snippet names that symbol or company.
- Events older than 45 days versus the date named in the question, or the radar trading date when the question names none, are historical context. They are not the current primary.
- Known company names used for that match are Marvell, NVIDIA, Apple, Tesla, and AMD, plus host and title text.
- Scanner ranking, database schema, the MCP bundle, and SEC ingestion were not changed.

Remaining limits:

- This change does not deploy `chat`. Production chat keeps the previously deployed function until an approved Edge deploy (**ISS-015**, master batch **204**).
- Dollar figures are extracted only from explicit text near a fiscal-year token. Headline-only evidence is not verified guidance.
- The prompt tells the model the packet is not a live quote or a real-time feed.

Do not restore that branch's copy of `supabase/functions/mcp/index.ts`. PR #162 on `main` is the canonical generated bundle.

## Data and deploy ownership

- Production schema history is `supabase/migrations/`. **Apply** migrations through Lovable Cloud (managed Supabase), not by ad hoc Cursor CLI against production. `drizzle/migrations/` is a mirror, not a second production log. See `docs/migration-drizzle-supabase-notes.md`.
- Vercel production follows GitHub `main` via the normal Vercel Git integration. Fly workers, SEC cron, and non-Supabase infra move only in an approved ops step.
- Edge Function **source** lives in git; **production deploy** of those functions is a Lovable Cloud responsibility unless a batch explicitly assigns another approved executor.
- Never delete or rewrite an applied Supabase migration. Add a corrective migration.
- Generated MCP output stays generator-owned (`scripts/mcp-edge-validate.mjs`). Do not hand-edit `supabase/functions/mcp/index.ts` except via the emitter on the Lovable integration branch workflow.

## Deferred until a later approved batch

Product and platform items below remain deferred; master batches **203–209** own sequencing detail.

- Real-time feed upgrades (**ISS-008**, batch **205**)
- AI Trader product work (`AI_TRADER_CURRENT_OPERATING_MODE` is `OFF`; batch **208**)
- Broker **live connectivity** activation (**ISS-010**) — R09 landed engineering (read-only contract, Journal import, execution safety) on branch `cursor/r09-broker-integration`; provider selection, credentials, compliance, and execution authorization remain owner-gated (batch **207**)
- Billing go-live (**ISS-011**, batch **206**)
- Further SEC schedule, write-gate, or function changes. **Gate I.3 activation already happened** (see `docs/DEPLOYMENT_STATUS.md`). `docs/sec-edgar/unapplied-cron.sql` is a leftover draft, not the live schedule. **Do not rerun** Gate I.3 activation or rewrite applied migration history.
- Catalyst source enablement / distribution activation (**ISS-006**, batch **203** — `docs/catalyst-intelligence/batch34-catalyst-activation-sequence.md`)
- AI Analyst / `chat` Edge regression cleanup (**ISS-007**, **ISS-015**, batch **204**)

## Catalyst attribution (client, Batch 181, Batch 195.1)

Persisted `attribution_class` on stored rows is not trusted over live headline evidence for generic news providers. SEC / earnings calendar / company IR rows keep authoritative persisted classes. A related headline stays on `related_symbols` and in the attribution result, and must not be labeled as the row symbol's own earnings or press release. Editorial news (Motley Fool, Zacks, and the other editorial publishers) is News. Press Release is only a direct issuer wire or company IR item. The Polygon source badge follows that same rule. For non-authoritative providers, unknown issuer attribution does not default to Press Release from the wire name alone. A related or unverified association is not labeled as that symbol's earnings or press release; `CatalystDetailPanel` does not show EPS or surprise Market Facts for those rows. Cross-surface copy uses `catalyst-attribution-presentation.ts` and `presentation.ts`; do not imply price causation without evidence. Do not rewrite production `catalyst_events` rows from this rule — hydration applies it on read.

## Five Pillars presentation (client, Batch 182)

Qualification UI must not invent RVOL, baselines, or timestamps. Use `buildFivePillarsTransparencyView()` and canonical `RadarRankedRow` scanner fields; grace and expired lifecycle come from `day_trade_qualification_state`. A historical pass must not read as a current pass in lifecycle copy.

## How to avoid another full audit

Each session reads this file, `docs/SESSION_HANDOFF.md`, and `docs/ISSUE_REGISTER.md`. Update those when a decision, defect, or deploy fact changes. `npm run integrity` covers navigation, sitemap/canonical agreement, brand hosts, MCP artifact agreement, and `origin/main` divergence. It does not replace an ops query of Vercel, Supabase, or Fly.

## Screener session volume (P0 D1) and CPU publication

- Edge qualification uses `sessionQualificationVolume()` in `supabase/functions/_shared/screeners/session-volume.ts`.
- Premarket: positive `min.av` only. Regular: positive `day.v`. After-hours: incremental vs same-snapshot `day.v` baseline when verifiable.
- Do not treat Polygon `day.v=0` as verified zero liquidity during extended sync.
- **PR #194:** per-sync bound session-volume cache and reduced redundant full-universe passes — **deployed**; **ISS-034** publication still blocked (see baseline above).

## Scanner volume contract (movers)

- Polygon snapshot `day.v=0` means **volume unavailable**, not verified zero session liquidity (`polygonSnapshotVolume` in `src/lib/markets/movers-integrity.ts`).
- Verified zero from cache/RPC still ranks **before** unknown volume in volume-first lists.
- Live regular-session acceptance is documented in `docs/release/scanner-live-market-acceptance-v1.md`; do not claim RTH acceptance from weekend or replay-only checks.
- Public `/markets/premarket` may use the same provider snapshot as gainers and losers, but a row with a timestamp is premarket only when that timestamp is inside 4:00–9:30 a.m. ET. Afternoon regular-session prints stay on the regular tabs. Extended volume comes from minute accumulation; missing volume stays blank. The public mover table does not invent RVOL or catalyst.

## Penny Continuation (Batch 222–224)

- **`penny_continuation_v1`** (Batch 223, PR **#240** merged on `main`) is the evaluator; **Batch 224** adds bounded integration only (`evaluateBoundedPennyContinuationV1`) — **not** invoked by live `sync-screener-data`, Fly, Radar publish, or Five Pillars.
- CS1 requires caller-supplied completed `velocityWindows`; Radar participation/tiers alone must not synthesize windows.
- `sharesPerMinute10m` requires `verifiedSharesPerMinute10m` on the candidate — Radar `volume_velocity_5m` is diagnostic-only.
- Combined Polygon+Radar rows require aligned symbols, session kind, and observation clocks; context `observationSessionKind` cannot mask overnight/cross-session truth.
- Batch **225** projects integration output to `penny_continuation_workflow_handoff_v1` and provides a **client-only** AM Inbox badge matcher — not wired to RPC, hooks, or render paths.
- Batch **226** (merged PR **#244**) adds **Penny-only** SQL/RPC contracts and read adapters with generation fencing and revocation — files only until Lovable applies migration and owner authorizes publisher + UI activation.
- Handoff projection and badge matching **fail closed** on stale evidence, session mismatch, or badge/handoff symbol-date drift; Penny workflow navigation never reads cached `securityId` when the AM Inbox row has none.
- Symbol observation clocks come from Polygon `updated` or Radar `provider_as_of`, never generation sync time.
- Production surfacing (Radar emphasis, Inbox persistence, env flags) remains a **separate activation batch**.

## Scanner tab evaluation evidence (Batch 185)

- Authenticated Screeners tabs require persisted **`tab_evaluation_evidence`** on `screener_feed_state`. When null, client may attach **`publication_confirmed`** evidence (published row counts only) — not a substitute for provider universe evaluation or verified zero-match claims.
- Do not treat homepage **Market Pulse / Polygon snapshot movers** as Radar or Five Pillars qualification.
- Extended-session **Gappers** may restore from verified Radar prior-close overlay via `restoreExtendedSessionGappers` when sync evidence is missing or `prerequisite_unavailable`; do not fabricate opening prints or gap percentages.
- **Lovable Oct 27 read-only:** screener feed **115 rows**, six tabs evaluated, **5-arg RPC** + evidence **PASS**; AM handoff list **3,131** rows for `2026-10-27` **PASS**. Migration ledger / Edge revision id **UNKNOWN** (not failed). No screener migration or Edge redeploy required from those checks alone.
- **AM Inbox continuation:** `resolveAmInboxSessionDate` decouples handoff RPC from workspace `et_date`; server builds disable sessionStorage mirror (Batch 184).

## Lovable preview Edge type parity

- `get-pre-market-workspace`: catalyst row `facts` typed as `Record<string, unknown> | null` (Lovable preview typecheck).
- `radar-historical-context`: `resolveSecurityId` accepts `ReturnType<typeof createClient<any>>`. Type-only; keep in sync with integration branch on forward-sync.

## Homepage market presentation (Batch 189)

- Public homepage does **not** promote AI Trader; the feature route remains for deferred product work.
- `HOME_MARKET_CLOCK_EXCHANGES` is a fixed seven-city order (New York first); local-time card is **last**; mobile shows a horizontal scroll hint.
- Market Pulse session line uses `composeMoversSessionLine()` with a 1s wall-clock tick (not movers `fetchedAtMs`). Provider observation timestamps stay on fetch time. Stock detail headers keep `formatStockHeaderSessionLine()`.

## Evidence labels

Use these words in handoffs and the issue register:

- **Confirmed** — checked against `main` or a command run in that session
- **Reported** — stated in an older runbook or checklist and not rechecked
- **Deferred** — intentionally out of scope

## Historical continuity snapshots (superseded baselines)

Older top-of-file baselines and master-reset paragraphs referenced SHAs such as `03449198`, `d86e0c69`, `a03407c2`, and pre–Oct 28 handoff states. **Do not use those for current production decisions.** Detailed triage history: `docs/release/master-reset-2026-10-27.md`. Batch **171–189** completion map: `docs/CHANGELOG.md` and `docs/release/next-approved-batches.md`.

## Phone presentation (MOBILE-01)

- Phones are 0–767px, chosen with `useIsPhone()` (width, correct on first render, no user-agent checks). Only one tree mounts.
- Phone UI lives in `src/components/mobile/` with styles scoped to `.m-*`. Change it there; do not restyle shared desktop components for phones.
- Phone and desktop share data hooks and React Query keys.
