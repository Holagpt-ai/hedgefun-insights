## 2027-01-01 — CLOUD-01 Lovable Cloud backend pause (OPEN; MOBILE-01 release blocked)

- Both untouched production `stocksist.com` and PR #411 Vercel preview showed unavailable Calendar/macro data. Owner's Free test sign-in returned “Failed to fetch.” External Supabase auth health and REST root probes returned HTTP 503 (upstream connection failure); native Lovable `SELECT 1` returned UNAVAILABLE twice. Vercel check is green for `ca2613abf74e45937e5334ba5dc3220d4b877022`; PR changed no auth client/config, backend, migrations, or Edge Functions.
- Managed Lovable diagnostic `umsg_01mb94tp2yfm18tcjqmms53x2x` at 17:30 UTC reported Cloud backend paused with pause reason `zero_balance`, spendable Cloud balance 0.00 credits, database inaccessible, backend DNS unresolved from managed sandbox, no resource exhaustion alerts in prior 48h. Project info's boolean paused flag disagrees with Cloud status; exact pause time and spending limit involvement unverified. Managed agent reports scheduled jobs are not running while paused; SEC checkpoint and catch-up remain unverified.
- Recovery gate: owner/billing admin replenishes Cloud balance via Lovable Settings > Plans & credits; if still paused, use native managed resume with authorization. After activation, confirm SELECT 1, Auth/REST and Calendar, verify SEC job 52/revision/cursor and catch-up read-only, then complete remaining phone acceptance and merge #411 only if applicable gates pass. Owner accepts a separate human audit of the Free test login if that individual account cannot be used; a shared backend failure is not an account-specific exception. No password/token, code change, production deploy, migration, or restart in this diagnostic.
- Prior MOBILE-01 evidence: Claude phone-width checks 320/390/400x512/767 and desktop 768/1024/1440 passed against the baseline subject to documented 768px existing overflow and test-suite baseline failures. Independent signed-in PRO preview account/entitlement/watchlist and filing panel verified before pause; Free preview and independent phone-width coverage remain unverified. PERF-01 index was validated before the pause; do not reapply. PR #411 remains open and unmerged.

## 2026-12-31 — PERF-01 market news index and MOBILE-01 preview acceptance

- **PERF-01 runtime optimization: verified on production Lovable Cloud** (project `zcjptaolpumhtlwhlemq`, Lovable project `417e2d28-74eb-46af-bc29-6f03aed6facf`). Owner authorized the index. Applied `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_market_news_published_at ON public.market_news USING btree (published_at DESC)` via Lovable SQL. Catalog readback confirms ready/valid, 1,336 kB. No other schema, data, Edge Function, cron or frontend changes.
- Baseline exact homepage latest-12 query used sequential scan of 65,182 rows plus top-N sort, 1,712.454 ms execution, 7,776 shared reads. Post-change same projection/order/limit used `idx_market_news_published_at` Index Scan, 0.191 / 0.220 / 0.867 ms, 14 shared hits and zero reads in each run. These are database EXPLAIN ANALYZE execution times, not browser latency. Six anonymous REST requests returned HTTP 200, 12 rows each, descending timestamps (2.400–5.138 s client elapsed; includes network). The prior intermittent HTTP 500 could not be reproduced; original error payload unavailable, so database timeout is probable rather than proven.
- **Migration history caveat:** Lovable SQL explicitly reported that the direct schema change is not recorded in its managed migrations. Do not add a duplicate migration file for the applied change; Lovable warned it could fail its migration replay. If future schema migration fails because this object exists, work with Lovable support to reconcile the already-applied index. No migration-history repair attempted. Runtime index is verified, migration-history reconciliation remains open.
- **MOBILE-01:** PR #411 source head `61b4e85cf15dfa60249e92c884d1fcb54049cd2c` (base `07f3c04bc02bd28f59674fdc0b01137b2d5246e2`), tested preview `dpl_61i3y6x94tsZzYTg716tJuc3FMT1`. No mobile or desktop source changes made in PERF-01. After indexing, signed-out preview homepage at 1363px loaded 7 news articles, filings, no horizontal overflow (scrollWidth 1348), no application console errors. Full Calendar Dec 29 shows 963 events; /news, /screener and /stocks/ADC rendered expected headings without application console errors. Prior acceptance matched desktop heading positions/heights at equivalent signed-out state, and Claude local testing covered 320/390/400x512/767px and 768/1024/1440px. Independent phone-width and signed-in Free/PRO preview checks remain unverified; Viewer cannot access Vercel runtime logs. PR #411 remains open, unmerged. No frontend publish or Vercel production deployment authorized in this step.

## 2026-12-29 — SEC-01 Calendar recovery and QT-03 genuine replay closeout

- **SEC-01 Calendar filing visibility: CLOSED for the reported Dec 28 defect.** Existing #410 Vercel production release `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` recovered without further changes. Signed-in live Calendar shows 27,465 displayed month catalysts, 1,265 deduplicated Dec 28 events, ADTN Form 8-K with SEC EDGAR source and linked accession `0001193125-26-508891`, and “Show more events (20 of 1265).” The public HTTP RPC separately returned 200, 500 rows, total 1,274 in 3.65 seconds. The prior transient retrieval error was not reproduced; its precise transport cause is unverified. No new patch, release, or SEC ingestion/checkpoint/scheduler changes.
- **QT-03 genuine filled offline replay: PASS / CLOSED.** Earliest retained qualifying SGOV VWAP_RECLAIM event `13412070-b1cc-4581-9d53-5aae0cc7ecfd`, event 18:42:00 UTC, detection 18:57:04.428 UTC, price/HOD 100.39, VWAP 100.38675013729059, LOD 100.38; production capture telemetry Polygon/delayed/non-stale with complete geometry. Canonical adjusted minute tape HTTP 200 at 19:15:29 UTC; 270 regular-session bars from 14:30 UTC through completed 19:00 UTC, preselected replay horizon, every bar at least 15 minutes old. Provider delay response header was `unknown`; not treated as an entitlement claim. December 11 account dashboard previously reported Stocks Starter; Massive's published plan independently lists delayed minute aggregates (https://massive.com/pricing). Current account subscription and redistribution license were not freshly reverified; no licensing/real-time activation. Provider reference returned XNYS, confirmed by issuer (https://www.ishares.com/us/literature/press-release/blackrock-exchange-transition-pr-stamped.pdf); ordinary NYSE session hours from https://www.nyse.com/trade/hours-calendars.
- Native worker from current main, Nautilus 1.231.0, run `a30d2eea-351b-4734-ae73-17f99b06fa78`: BUY 124 @ 100.39 at 18:58 UTC, SELL 124 @ 100.38 at 19:00 UTC (replay_end, not market close); fee 0.62 per fill; gross -1.24, fees 1.24, net -2.48, ending cash/equity 24,997.52, no remaining position, zero rejected signals, eight lifecycle events and reconciliation true. Independent arithmetic matched. Capture/export/result SHA-256 respectively `43a9ddd3398e778cb010783d7eec33b8d4e83c926aab92bb88d4e6dc7133c6e0`, `5bf2cd6d0f75699409fd556b3341a036e87392507e11788a512b3aab3d0430c0`, `ecbc6b8e39c0db5e91f792851c5cd389c9969978a9791802f745bd537bf5c9ba`. Tape SHA-256 `f85711b954b4ff8410d4440ac7f7ec7686ca670eb3ae70b798e4feef29f7e7c9`; raw licensed input not added to repo. Existing migration is already live; do not reapply; managed ledger registration remains separately unverified. No hosted worker, AI Trader activation, broker, or actual money movement.

## 2026-12-31 — MOBILE-01 findings

- **Confirmed, open:** the desktop/tablet Homepage calendar widget reads a whole month capped at 6,000 rows ordered by date, so late-month days can show “No catalyst events” (month holds about 27,000). The phone calendar reads the selected day completely. Desktop was left unchanged.
- **Confirmed, pre-existing:** 59 tests fail in the targeted set on untouched `main` `07f3c04b`.
- **Confirmed, pre-existing:** the homepage scrolls sideways at 768px (about 855px of content), same on `main`.
- **Limitation:** `/dashboard/ai` and `/dashboard/alerts` have no phone bottom navigation because they pin their own composer.
- **Limitation:** the phone ticker sheet has no float or relative volume; the public data does not include them. Catalyst shows for signed-in users only.
- **Limitation:** phone month view marks event dots for economic events only.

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

December 27 cursor diagnosis: [SEC's EDGAR closure notice](https://www.sec.gov/submit-filings/edgar-news-announcements/edgar-will-be-closed-dec-24-2026-dec-25-2026) confirms no filings were accepted December 24–25, with the next operating day December 28. The recurring Massive writer advances one finalized date at a time and rejects empty weekdays unless the exact date is in `allowed_empty_dates`. The live list is empty, and December 24 is the next date after the cursor. This is a configuration gap that can strand the cursor after a verified closure. Historical worker HTTP responses were outside pg_net retention during readback, so the exact error for the stalled run remains unverified. Configure only independently verified closure dates through the managed path before verifying the next scheduled advance. No recurring settings were changed.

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

[PR #404](https://github.com/Holagpt-ai/hedgefun-insights/pull/404), implementation `e613addc1f7823e076058999c238de9fe17f22d7`. The December Calendar needed 41.0 seconds in the 390 px baseline lab. The candidate took 25.3 seconds with up to six concurrent public RPC reads. Frontend release and production verification are pending.

## 2026-12-26 — Filing question request isolation

Suggested Questions and Ask Stocksist use the shared panel and the filing ID in its current query. Source inspection found that an earlier answer could resolve after selecting another filing or question. The panel now isolates state by filing and cancels superseded requests. The existing sign-in gate, model routing, and filing briefs are unchanged. This is a frontend-only fix.

## 2026-12-26 — Filing panel Close button

The Homepage Close → next filing sequence worked on production PR #400. A click on the Calendar close glyph left the filing URL and panel open. The shared filing panel now has an explicit 44px Close button that calls the existing URL close handler. Escape and direct links use the existing behavior. Verify two consecutive filing buttons without a refresh on each route after the frontend release.

## 2026-12-26 — Filing button reliability

On live PR #399, some Homepage and Day view filing clicks did not keep the shared detail panel open. These entry points now seed the filing record from the displayed row when it is already validated, so a click can open without a repeat day-feed lookup. The shared panel retains the selected URL and uses Close or Escape for dismissal. Direct filing links can still fetch their records. Vercel frontend only.

## 2026-12-24 — Filing briefs and ticker preview

- Closed in production by PR #393: homepage filings are listed and headline links from Homepage and Catalyst Calendar open the same filing ID. The coverage RPC is live.
- Closed by PR #394: the December 23 ADT 8-K showed takeaways without raw HTML entities in both live entry points. PR #395 verified tight quote spacing live. Closed by PR #396: both live entry points showed the intact ADT court citation and the ALCO card showed the CFO resignation and effective date. Closed by PR #397: all six live rows showed substantive excerpts and filing times. Closed in PR #398: the deployed Edge response and Calendar show the AIR amendment sentence once. Open pending Vercel verification: Homepage could still show the source-only fallback, addressed by an accession-specific verified excerpt in the shared panel.
- Closed by PR #394: the ADBT quick view uses a TradeCanvas price plot with the latest close and data timing outside the plot.

## 2026-12-24 - SEC prevalidated checkpoint

Massive cutover bridges the completed recovery ledger by exact filing-date identities and independently compares the next finalized date with the official EDGAR daily master index. The activation RPC commits revision 16, the filing-date cursor, and the first successful Massive write in one transaction. Direct-feed anchors stay historical. Production remains paused at revision 15 pending both live gates.

The recovery worker independently re-fetches Latest Filings against the proposed anchors before bridge writes. The service-only v2 reconcile RPC advances the canonical revision and records independent validation in the same transaction. A rejected validation leaves the prior revision paused. Production remains paused at rev 15. Dec 22 Massive overlap and Dec 23 attribution passed. The recovery bridge can read up to 100 pages with a checked overlap between adjacent pages. Ordinary ingestion keeps its 20-page limit. The cutover still requires the live SEC bridge, independent prevalidation, managed migrations and writer setup, and a successful first Massive sync.

## 2026-12-23 — SEC Massive feed cutover preparation

Official EDGAR backfill is complete through December 22 (58/58). Dec 14–22 ledger totals: 2,359 public Catalyst rows and 3,056 private issuer rows. Recurring SEC ingestion remains paused at canonical revision 15. Massive Dec 22 matched 276/276 public and 553/553 issuer ledger records by accession and CIK. The Dec 23 query before finalization returned zero.

PR #390 adds a read-only `massive_diagnostic` plus an opt-in `SEC_EDGAR_FEED_PROVIDER=massive` recurring writer. The separate filing-date cursor advances at most one finalized Eastern date per run and rotates through the previous seven calendar dates for late arrivals. Its transaction verifies first-run public and private recovery overlap, rejects shrinking previously observed eligible coverage, writes both row types idempotently, and commits the cursor only after readback. Reconciliation and independent validation at canonical revision 16 or later are required. Production remains paused at revision 15. The migration is unapplied and does not seed the cursor. Following verified cutover, seed `through_date` and `replay_date` at the proven recovery boundary, pin the validated SEC issuer-universe snapshot, and explicitly configure any verified weekday closures. Existing direct SEC mode remains the default. Local adapter fixtures, strict shared-module typecheck and isolated PostgreSQL checks passed. Hosted verification and managed migration/deployment remain pending.

## 2026-12-23 — Calendar follow-ups from the PR #389 review

- Fixed in [PR #403](https://github.com/Holagpt-ai/hedgefun-insights/pull/403), pending production verification: a month with more than 6,000 public catalyst rows (December: 18,776) loads only its first 6,000, so later month cells and the week snapshot miss events. PR #389 restores only the selected date.
- Fixed in [PR #403](https://github.com/Holagpt-ai/hedgefun-insights/pull/403), pending production verification: the DDC December 23 tender offer appears twice on the guest calendar, under source labels `GlobeNewswire Inc.` and `globenewswire`.

## 2026-12-23 — Polygon guest calendar coverage

Managed run `5a9ca2d1-2294-49c0-99fc-52dcb86f415c` published DDC event `be6ae3f7-363e-44a8-bee2-afd7672930b1`. The public daily RPC returns that row. The guest calendar omitted it when the monthly feed hit its 6,000-row cap before local ticker filtering. The source correction supplements a capped month with the existing public daily feed for the selected date. Preview and production verification pending. SEC remains paused.

## 2026-12-23 — Remaining release evidence

- Production CPHI confirmed 1D Candles and delayed chart data after #387. The cloud browser rejected native fullscreen. This branch adds an in-page fullscreen fallback with button and Escape exit. Preview and release verification pending.
- Stock chart default reopened from live CPHI evidence. Stock detail selected 1D and passed `type=area` to Full Chart. The source correction uses Candles as the initial style and retains explicit URL preferences. Live verification awaits release and usable market data.
- R02 remains open pending Lovable Support attribution for the 12 observed revision increments. The targeted ACL remediation was verified previously.
- R05 Polygon release reached write mode on revision 266. First scoped public story and guest view remain open. ISS-070 BLS/Fed runtime refresh passed previously. ISS-069 HPE trial returned zero explicitly dated announcements and remains off.

## R05 Polygon news scheduling and public distribution

Job 55 `catalyst-intel-news` runs every 15 minutes. The first scheduled run (`33120510-6585-4761-a970-c70221ad9492`) completed on December 23 at 00:08 UTC with HTTP 200 on revision 259, 8 new raw stories and 6 new internal events. Global distribution remains off. A Polygon-specific publication gate is prepared in source. Guest publication verification remains open pending deployment and activation.

SEC recovery remains paused. `recover-sec-edgar-gap` uses a direct requester for daily indexes and ticker data. `SEC_TRANSPORT_MODE=gateway` applies to Catalyst’s separate feed. Both December 14 refusals predate diagnostic source changes, so the rejected URL, response classification and observed egress IP remain unverified. Verify the live diagnostic closure before any separately authorized request on the existing path.

## R02 — Edge deployment attribution (open)

The [Lovable project transcript](https://lovable.dev/projects/417e2d28-74eb-46af-bc29-6f03aed6facf) records one explicit deployment request with `function_names: ["chat", "sync-economic-calendar"]` on December 21, 2026. Invocation logs showed those two advance `802 → 804` and `74 → 76`. The 22:37:25 UTC R02 report records 12 other functions advancing once in the 22:30–22:35 UTC observation window. Each returned HTTP 200 afterward. Functions without post-change invocations were unverified, so 12 is the observed count.

| Function | Revision before | Revision after |
| --- | ---: | ---: |
| `analyze-watchlist-tickers-v2` | 425 | 426 |
| `backfill-sectors` | 731 | 732 |
| `brief-dispatch` | 444 | 445 |
| `game-sync-prices` | 515 | 516 |
| `market-data` | 869 | 870 |
| `radar-worker-bridge` | 383 | 384 |
| `run-watchlist-analysis-v2-batch` | 423 | 424 |
| `sync-after-hours-movers` | 350 | 351 |
| `sync-catalyst-company-events` | 253 | 254 |
| `sync-catalyst-sec` | 250 | 251 |
| `sync-indexes` | 836 | 837 |
| `sync-screener-data` | 607 | 608 |

The revision pattern is consistent with a broader platform rollout in the same window. Invocation logs do not identify its trigger, actor, exact deployment time, or bundle source. GitHub integration commit `fd328d85` is a source-sync record. The Supabase connector denied access to project metadata and function history, the direct dashboard required sign-in, and the Lovable transcript reported no deployment-history or live bundle readback access. Obtain the managed project's platform audit events from Lovable or Supabase for project `zcjptaolpumhtlwhlemq`, 22:30–22:35 UTC. Match request IDs, actors, requested targets, old and new revisions, and source or bundle identifiers. R02 attribution remains open.

## Stock chart layout and settings parity

The stock detail grid allocated the full width to its columns before the gap. Its chart controls and expanded view also had different settings. VI-06 corrects the grid, puts one renderer toolbar in the expanded view and passes view settings through the URL. Verify narrow-width layout and CPHI in the deployment preview.

## Shared price chart controls

[PR #373](https://github.com/Holagpt-ai/hedgefun-insights/pull/373) at implementation commit `3074a151` adds fullscreen to the shared chart and exposes styles and indicators in stock overview, Radar detail and calendar full charts. Compact hover previews retain their existing layout. All 37 focused tests passed locally. Verify fullscreen, style switches and indicators in the deployment preview before production release.

## Stock detail one-month chart

[PR #370](https://github.com/Holagpt-ai/hedgefun-insights/pull/370) changes the 1M request to daily bars across 30 days. The previous hourly request could hit the provider's base-bar cap and return only the oldest session. The code and regression test are at `de3df4fb`. All 19 focused chart tests passed locally. Production verification is pending. Verify the 1M range after frontend deployment.

## 2026-12-21 — R02 ACL activation and closeout

R02 targeted ACL finding is remediated in production. Managed migration `20261221230000` applied by itself from `ebb4a84e`, ledger 99→100. The canonical SQL SHA-256 is `6e4d7cca66f0c6702304b2760e65b4cde7cb69ffd95933c971ed8ed40553f6d9`. Independent production catalog checks found no anon or authenticated TRUNCATE grants on all 20 targets, no app-role EXECUTE on both trigger functions, three trigger bindings and all target RLS and service-role privileges retained. Job count remains 36. Welcome remains on and bulk/execute/admin stay off. No Edge deploy or email change. Lovable recorded its tracking overlay at `e3f98fa2`. R02 verdict is conditional: ACL remediation verified; 12 unexpected Edge revision increments remain unattributed and GA4 conversion delivery and separate Free-session acceptance remain unverified.

## 2026-12-21 — R02 launch acceptance and ACL remediation

**R02 — confirmed catalog ACL findings:** 20 public tables have TRUNCATE grants for anon and authenticated, outside row-level policies. Two routines returning `trigger` have excess direct EXECUTE. No destructive operation or invocation was attempted. The scoped migration is prepared in source and unapplied. **Deployment provenance:** 12 Edge revisions advanced outside the two named R05/R06 deployments. The managed deployment call named only `chat` and `sync-economic-calendar`; cause and running bundle provenance remain unverified. Hold final acceptance pending disposition.

## 2026-12-21 — R03 welcome-only activation

ISS-064 welcome-only activation finished. Bulk dispatch and its acceptance remain deferred. Managed `newsletter-welcome` deployment used [PR #361](https://github.com/Holagpt-ai/hedgefun-insights/pull/361) merge `ec4d7378532da57d555e527ea7463147856de397`. Lovable verified the source import closure. Live bundle readback and a runtime version ID were unavailable. The controlled signup recorded consent and one welcome, and owner screenshots confirmed Gmail Promotions delivery at 4:52 p.m. ET. On separate owner approval, Lovable saved `NEWSLETTER_WELCOME_ENABLED=1` for future consenting signups. `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE`, and `NEWSLETTER_ADMIN_NOTIFICATION_ENABLED` stayed `0`. At 22:00:12 UTC the no-send preview returned HTTP 200 with no subscriber, provider contact, or send. The preview does not expose live flag propagation. Await a normal new signup for post-activation delivery evidence.

## 2026-12-21 — ISS-064 welcome delivery activation pending

R03 retry protection is prepared in source. Welcome sends use a Resend idempotency key scoped to the subscriber and consent cycle. Delivery status writes are conditional on the subscriber still being active in that cycle. Sender-domain verification and a managed welcome-only acceptance run remain pending.

## 2026-12-21 — QT-02 Strategy Lab (active engineering)

- Offline QT-02 implementation is in draft PR #359. Review the native bar-close model and verify branch CI. Automated input collection and hosted activation remain deferred.
- **VI-02** closed on `main` **`29793d06`** (PR **#357**).
- **VI-01** closed on `main` **`7b37d121`** (PR **#356**).

## 2026-12-19 — ISS-077 homepage contextual AI parity — CLOSED

- **Closed on `main`:** PR **#355** @ `29f9d424`. Heatmap Explain uses the shared eligibility state. `homepage-intelligence` is deployed. Allowlisted production acceptance succeeded.
- **Retained:** homepage AI stays in **pilot** mode. Public `chat` / AI Analyst remains a separate route. Quota-remaining metadata may be omitted when the ledger read fails.

## 2026-12-18 — Homepage pilot client path — CLOSED

- Closed by PR **#354** / **#355** on `main` `29f9d424`. Authenticated allowlist-checked status enables homepage AI for eligible signed-in pilots. Signed-out and non-allowlisted visitors remain gated.

## 2026-12-18 — Homepage pilot isolation — CLOSED

- Closed by PR **#353** plus later homepage deploys. Homepage routing stays on scoped `HOMEPAGE_AI_*` settings. Public AI Analyst `chat` is unchanged.
- Deep remains unavailable to the current Pro pilot account because entitlement is determined by profile plan. Do not change plan data solely for this pilot without a separate product decision.

## 2026-12-18 — Claude tier acceptance

- Private workspace synthetic API test passed 9/9 for Haiku, Sonnet and Opus 5.5. Output limit reached in two cases. This small test does not validate financial research generally or deployed Edge streaming and tools.
- Homepage Deep remains restricted to unlimited/admin. Owner decision needed before expanding to Pro. Production gates and model settings remain unchanged.

## 2026-12-17 — Homepage AI activation — superseded

- Homepage AI is in **pilot**, not public. Signed-in allowlisted production requests succeeded after PRs **#353–#355**. Public homepage AI remains off. Private chat routing still requires a separate data-handling review.
- SEC ingestion remains paused and public filing coverage may be incomplete.

## 2026-12-17 — AI router acceptance pending

- The shared router still needs spending protection review for any expansion beyond the homepage pilot. Private chat routing requires a separate data-handling review and opt-in.

## 2026-12-16 — Homepage Phase B rollout pending

- Local build, typecheck, focused tests, isolated PostgreSQL concurrency/ACL checks and synthetic signed-in visual checks passed. Edge typecheck passed using a local mirror of pinned upstream dependencies. Production acceptance remains unverified. The prepared budget migration and Edge function are unapplied and undeployed.
- Existing SEC coverage is paused; the public filings card explicitly discloses incomplete coverage. No fresh-ingestion claim is made.

## 2026-12-16 — Homepage Phase A acceptance items

- Branch-only pending verification: Lovable reported an existing calendar outbound test failure. Confirm against branch CI before classifying or changing the test.
- Signed-in model tiers, Spanish rendering and dense heatmap previews require visual acceptance. Filings feed and sourced AI explanations remain unconnected by design. AI activation requires separate server-side approval and verification.

## 2026-12-15 — Stocksist GA4 property

- Created Google Analytics account Stocksist and web property/stream Stocksist Web for https://stocksist.com. Measurement ID `G-R6SRCT2JB0`. GTM `GTM-MZP5DFWF` version 2 reports live with the Google tag and `signup_complete` and successful `newsletter_subscribe` event tags scoped to `stocksist.com`. The previous ID was `G-BK613PL2H1`.
- GTM controls loading through `index.html`; the public source constant is aligned to the new stream. Live event receipt and conversion delivery in GA4 remain unverified. Do not fabricate conversions. Newsletter delivery gates are unchanged.

## 2026-12-15 — R03 welcome-only activation preparation

- R03 welcome-only activation is prepared in source. Set `NEWSLETTER_SEND_DOMAIN=send.stocksist.com`, confirm the domain-restricted `RESEND_API_KEY`, and enable `NEWSLETTER_WELCOME_ENABLED=1` only after deploying newsletter-welcome. Keep bulk delivery and admin notifications disabled. Verify with a consenting test signup after activation. GA4 ownership and GTM publication are recorded in the Stocksist GA4 checkpoint. No production changes from this source batch.

﻿# Issue register

Keep this list short. Move fixed items to `docs/CHANGELOG.md`. Labels: **confirmed**, **reported**, **deferred**.

**R12.4–7 and R05-SEC (deferred Dec 15):** Two Dec 14 HTTP 403 responses for Dec 7 after an earlier 429. Historical egress IP and refusal classification unknown. After site completion, recover the existing R12.2 report, confirm support disposition, then complete the seven remaining partitions and any bounded extension. Reconcile with a fresh feed and independently validate before separate owner approval for resume. Resolve Catalyst checkpoint_gap separately. Preserve Oct 26–27 attribution limitations and missing publication times. Do not replay those dates.

**R10 community/alerts/media (Dec 12, 2026 — activated):** Lovable **`30098cf2`**; ledger **93→94**; migrations `20261212153000` + `20261212210000_iss071_*` applied; four Edge functions deployed; 14/14 function ACL checks PASS. Community frontend **OFF**. **ISS-013** engineering **PARTIAL** — public Community still Coming Soon.

**R10 stabilization (Dec 12, 2026 — merged #330 @ `bcbd8302`):** **ISS-053** `getUTCDate()` on `main`; blocked-storage bootstrap. **ISS-071 COMPLETE (production):** `20261212210000` applied 2026-12-12 21:48:55 UTC; SHA-256 `769d30d2…`; evidence **`6c8a0f68`**, **`fdf91066`**. Lovable warning disposition below — no duplicate ISS-049 records.

**R02 security acceptance (reported, Dec 12, 2026):** **66** of **213** other tables retain `anon` table-level write grants; effective write exposure **UNVERIFIED** — track in authenticated/R02 acceptance; **no** blanket permission remediation from Cursor.

**Dec 12, 2026 Lovable warnings (disposition):** Radar save stats (**23** cancellations / **99** failed saves / **8 min**) match canonical **ISS-049** — not a new incident without newer timestamps. Radar bridge **22** failures / **2 min** — **reported, unverified** recurrence; **ISS-057** stays **RESOLVED** (do not reopen for mention alone). Daily Brief **18**× HTTP **502** — cause/timing **unverified**; retain under R06/R02 AI reliability (Anthropic credit history); no prompt/architecture reopen.

**R09 broker foundation (Dec 12, 2026 — merged #327 @ `f40099dc`):** Engineering readiness on `cursor/r09-broker-integration` — read-only adapter contract, fail-closed connection service, Journal broker import normalization, execution safety corrections. **Not activated:** no broker provider, no OAuth/credentials, no production sync workers. **ISS-010** = engineering **PARTIAL** until owner selects provider and authorizes connectivity.

**R08 commercial (Dec 12, 2026 — merged #326 @ `716f666c`):** Payment/commercial source on `main`; migration **unapplied**; processor and activation flags **OFF**.

**R05 outstanding operations (Dec 15, evidence 8e64d24b):** ISS-068 and ISS-069 require approved access and a managed trial of the separate Polygon wire and HPE announcement sources. No direct RSS restoration confirmed. Require usable articles and an explicitly dated event before claiming coverage. ISS-070 needs an authorized sync-economic-calendar deployment and final acceptance. Keep source and publication settings unchanged.

**R03 GTM bootstrap (Dec 11, 2026 — PR pending):** Restores missing GTM head loader (`GTM-MZP5DFWF`); conversion events unchanged. GTM/GA4 end-to-end verify deferred to final R02 acceptance.

**R03 update (Dec 15, supersedes the Dec 11 entry):** Loader merged in #323. Submit the sitemap after approval. Confirm GA4 ownership before configuring the empty GTM workspace. Reserve conversion checks for R02.

**R01 + Lovable (Dec 11, 2026):** MCP **undeployed** — **ISS-058 CLOSED** (runtime removal, not patched deploy). Integration **`20f3d19`** / workflow **`48675925102`**; evidence **`9cd2f863`**. Security impact **UNVERIFIED**.

**Closeout Assignment 3 (Dec 10, 2026 — launch readiness):** Development freeze @ `8f002d1f` (PR **#322**). Verdict **CONDITIONAL GO**. Report `closeout-assignment-3-final-production-acceptance-report.md`. Authenticated UI, ISS-064, GSC/GA4, scanner matrix, security disposition, superseded PRs — owner-dependent.

**Closeout Assignment 2 (Dec 10, 2026 — executed @ Lovable `0cf6c5fb`):** Catalyst campaign **PASS** — 250 evaluations, 0 writes, cursor `2026-10-06T17:45:03.831217+00:00` / `d0a51705…`. Park backlog until SEC reopened. Report `closeout-assignment-2-catalyst-activation-report.md`.

**Closeout Assignment 1 (Dec 10, 2026 — executed @ Lovable `516c354c`):** Four Edge functions @ `d976c7ca`; INTU public row **removed**; NAMM/MKZR verified. Report `closeout-assignment-1-managed-production-release-report.md`.

**Assignment 1 (Dec 9, 2026 — merged @ `3c9b99d0`):** OPS-01, OPS-02, and OPS-03 / ISS-039 corrected. December 8 scanner quote timestamps were not retained. Fly v52 attestation does not prove the process running now.

**ISS-067 (Dec 9, 2026 — deployed):** PR **#319** is on main `23ab00da` and Lovable deployed the three publisher functions. Evidence `6d48739eee5aff66df0b739536a6932b6f235365`. Public writes stayed off.

**Batch 3.2C (Dec 8, 2026 — contained):** **ISS-066** production containment ledger **92** (PR **#317** merged). See `docs/release/batch-3.2c-newsletter-containment-production-report.md`.

**Batch 3.1 (Dec 8, 2026 — merged PR #316; Edge deploy recorded in Batch 3.2):** **ISS-060**–**ISS-065**. Fly worker later **v52** (`docs/release/batch-3.2b-fly-radar-worker-rollout-report.md`). Batch 3.3 did not activate features.

| ID | Status (source) | Notes |
| --- | --- | --- |
| **ISS-067** | **DEPLOYED; trial writes proven; auto off** | Publishers deployed; Assignment 2 trial 13/0 failures; Closeout 2 campaign 0 writes (SEC-frozen). Permanent automatic distribution **disabled**. Production write-failure on eligible rows proven only at trial scale |
| **ISS-066** | **CONTAINED (ledger 92)** | Visitor INSERT on `newsletter_subscribers` revoked in production |
| **ISS-060** | **DEPLOYED (Fly v52)** | `barRetentionMs` 18m on `stocksist-radar-v22-worker` v52; rollback v51 |
| **ISS-061** | **FIXED in git** | Publisher accepts canonical RTH `market` only |
| **ISS-062** | **FIXED in git** | `intel-distribution-readiness` observation→ready; SEC frozen |
| **ISS-063** | **FIXED in git** | `resolveSupabaseUserAuthConfig` on account/newsletter-manage |
| **ISS-064** | **Welcome-only active** | Welcome delivery accepted end to end. Bulk dispatch remains off. |
| **ISS-065** | **FIXED in git** | Unknown ticker noindex middleware; ETF dedupe sitemap; central newsletter tracking |
| **Catalyst earnings schedule misclassification** | **REMEDIATED in production** | Incorrect public row removed Closeout 1 (2026-12-10); canonical intel preserved; `earnings:INTU:2026-08-25` unchanged. Intel `701edd3e…` stays `ready` — rules reject earnings republication. |

**Batch 1 (Dec 8, 2026 — merged):** Forward-sync continuity policy; provenance **MATCH/MISMATCH/UNKNOWN**; middleware entrypoint; bundle split. **ISS-058** unchanged (owner). **Batch 2 historical** untouched.

**FINAL-07.5 (Dec 6, 2026):** Fly scanner worker **v51** deployed (`db14c713`); rollback **v50**. RTH acceptance pending.

**FINAL-07.4 (Dec 6, 2026):** PR **#313** merged @ **`db14c713`**. Ledger **91** canonical mirror. Incident investigations **OPEN**.

**FINAL-07.1–07.3 (Dec 5–6, 2026):** Ledger **86–91**; bridge **v327**; **ISS-056** newsletter RPC exposure (contained **89**, logs unavailable); **ISS-057** bridge packaging **FIXED**; **ISS-058** MCP **OPEN**; **ISS-059** `behavior_profile_list_candidates` **contained ledger 90**; legacy twelve-RPC **contained ledger 91**.

**ISS-056 (Dec 5, 2026 — RPC EXECUTE exposure):** **CONTAINED** in production (ledger **89**). **~1–3 min** window; seven subscriber emails potentially readable via mis-ACL; unauthorized access **UNVERIFIED**. Incident: `docs/security/final-07-rpc-incident-response-v1.md`.

**ISS-057 (Dec 5, 2026 — radar-worker-bridge packaging):** **RESOLVED in production** — bridge **v327** (source SHA-256 `fb66a36a…` per FINAL-07.3 report). Git fix @ **`044d9332`**.

**ISS-058 (Dec 5, 2026 — MCP Zod bundle deploy):** **CLOSED (Dec 11, 2026)** — MCP Edge **undeployed** in Lovable (~14:11–14:12 UTC); routes **404**; zero OAuth clients. Git Zod 4 closure **`448d6209…`** retained for reference only; **do not** Lovable-publish frontend (would redeploy MCP).

**FINAL-05 (Dec 5, 2026):** Account/newsletter SQL **ledger 87** applied in production; Edge account/newsletter functions **deployed** (FINAL-07 Lovable). Delivery flags **off**.

**FINAL-05 (historical git note):** Account deletion/export, newsletter assembly — **implemented in git** PR **#310** merged.

**FINAL-04 (Dec 5, 2026):** **Merged** PR **#309** @ **`9be215e1`**. **PRODUCTION ACTIVATION PENDING** (bridge RPC + Edge + post-market). PR **#308** merged @ **`6705bd4e`** (FINAL-03).

**FINAL-03 (Dec 5, 2026):** ISS-054/053/055 + ISS-051 npm remediation + economic attribution + AM Inbox formatting — **implemented in git** PR **#308** merged @ **`6705bd4e`**; **PRODUCTION ACTIVATION PENDING** (Vercel) unless owner record shows newer deploy.

**ISS-054 (Dec 5, 2026 — stock detail false quote on 429):** **FIXED in git (FINAL-03)** — activation pending.

**ISS-053 (Dec 12, 2026 — calendar grid day number):** **CONFIRMED regression** — `buildMonthGrid` used `getDate()` on UTC-built dates; **FIXED in git** (`getUTCDate()`). **Vercel deploy** required for public calendars. (Prior FINAL-03 title fix remains; this is a distinct grid-day defect.)
**ISS-071 (Dec 12, 2026 — anon price-alert table grants):** **COMPLETE (production)** — migration `20261212210000` applied 2026-12-12 21:48:55 UTC; SHA-256 `769d30d2f6789e5c875207aec349a0014e9899820f10a3efdc70d3538f2bc561`; ledger **94**; evidence `6c8a0f68`, `fdf91066`.

**ISS-055 (Dec 5, 2026 — admin fabricated metrics):** **FIXED in git (FINAL-03)** — activation pending.

**ISS-051 (Dec 5, 2026):** **CLOSED on npm lockfile** — zod **4.6.7**; Lovable **bun.lock** scan remains platform-managed.

**FINAL-01 roadmap (Dec 4, 2026):** **FINAL-02** activation completed per owner record → **FINAL-03** source corrections → **SEC recovery post-launch**. SEC development **frozen** (preserve PR **#306**, **1/39**, checkpoint **15**).

**ISS-052 (Dec 4, 2026 — SEC recovery dedupe lookup):** **CLOSED** in source and runtime. October 27 production recovery completed under the deployed function. Do not replay October 26 or October 27.

**ISS-072 (Dec 13, 2026 — interrupted recovery accounting):** **ACCEPTED in production** with PR **#333** and ledger **96**. A committed chunk is recorded in `sec_edgar_gap_recovery_insertions` with the catalyst row. Partition completion adds that ledger total once. Completed October 26 (**224**) and October 27 (**468**) outcomes stay immutable, and the **692** baseline is not rewritten. The production insertion ledger is **0** because those two dates were inserted before the ledger existed; they are not backfilled.

**ISS-073 (Dec 13, 2026 — later ingestion resume):** **ACCEPTED in production** with the same deploy. Initial acceptance stays on the reconciled revision. A later ordinary pause requires fresh validation at the current checkpoint revision and the current `ingestion_paused_at`. A new coverage gap, an invalid checkpoint, or a missing bridge still denies resume. No automatic resume.

**ISS-074 (Dec 13, 2026 — recovery diagnostics):** **ACCEPTED in production** for the deployed functions. Dry-run and write share the provider request summary. Out-of-scope filings do not block completion or the fresh-feed bridge. An invalid ticker map fails closed. The October 28 blocked response predated the issuer-evidence split and omitted the shared diagnostic fields; that omission is **ISS-075**, not a reason to invent the missing provider counts.

**ISS-075 (Dec 13, 2026 — issuer-level SEC recovery):** **CONFIRMED**, fixed in git by `20261213170000` and the SEC function changes. `ISSUER_LEVEL_MULTI_TICKER` and `AMBIGUOUS_MULTI_CLASS` persist as private issuer evidence and do not require a unique ticker. `NO_USABLE_TICKER`, an invalid universe, and incomplete provider material still block. Production apply and the two-function deploy are still required before Group 1 October 28 can continue. No production recovery invocation from this change.

**ISS-076 (Dec 13, 2026 — security attribution conflict):** **CONFIRMED** in git. Generic parenthetical text in a company name was treated as explicit ticker evidence and produced a false `NO_ELIGIBLE_TICKER` partition block (November 2 dry run: CIK `0001696558`, accession `0001213900-26-114920`; managed evidence `docs/release/r12-group2-nov02-blocked/` on integration `09ea5c53`). Fix: exchange-qualified evidence only for security attribution; verified issuer + conflicting exchange-qualified symbol → private issuer evidence (`NO_ELIGIBLE_TICKER`) via `20261213180000`. Issuer identity is `sec:{accession}:{cik}:issuer` so joint-filer co-accession rows cannot false-positive read-back. `NO_USABLE_TICKER` and invalid universes still fail closed.

**ISS-034 (Dec 4, 2026 recurrence):** 14:25 UTC scanner execution exceeded the platform CPU limit before publishing. A pre-market snapshot published at 14:40 UTC. **FINAL-01 safeguard:** `session_kind_drift` publish refusal when observation session ≠ wall-clock session (Dec 4 PM→RTH class). **CPU stage root cause still unverified.** ISS-034 remains **OPEN** until natural-session acceptance after `sync-screener-data` deploy.

**Float persistence (closed in production, Dec 4):** ledger **85** applied. 42 verified cache observations; 73/100 published scanner rows carry positive verified float matching stored observations.

**Batch H.3.1 (Dec 4, 2026):** Three **confirmed** defects after Lovable activation **`54e507e3`** (ledger **80–84**): (1) `recover-sec-edgar-gap` env **`SEC_EDGAR_USER_AGENT`** vs production **`SEC_USER_AGENT`**; (2) gap recovery weekend-only no-index — missing **Veterans Day** / **Thanksgiving 2026**; (3) `replace_screener_results_generation_v1` validated `float_shares` but INSERT wrote NULL. Corrective PR **`cursor/batch-h3-1-activation-defects`** (migration **`20261204210000`**). Production checkpoint revision **15** and float observations **preserved**.

**Final closeout (Dec 3, 2026 — END OF DEVELOPMENT CYCLE):** `main` **`b7cd3f3c`**; PR **#299** + **#300** activated. Production acceptance **CONDITIONAL GO** (Lovable consolidated inspection). Ledger **76/77/78**; TRUNCATE v2 **86/86** denials; Option B **ON**; delayed-data preserved. **Maintenance backlog only** below — no new development batches.

## Maintenance backlog (post–conditional GO)

Natural-session and authenticated verification **not closed** on available evidence: **ISS-034**, **ISS-044**, **ISS-049** (acceptance windows), **ISS-025**, **ISS-047**, **ISS-048** (authenticated UI), **ISS-038** (Vercel delayed-copy visual sign-off), **ISS-039** (runtime provenance), **ISS-040** (editor parity vs **`5ee78f57`**). **ISS-051** closed on npm scope (FINAL-03). Historical campaign halt and run **#20** policy unchanged.

**Final source closeout (Dec 2):** **`main` `53871c51`**; **PR #298** — local migration bootstrap + campaign read-only seed fix. **Behavior-profile activation complete** (**1,147** profiles). **Campaign:** run **#19** retired **Option B Conservative**; **19/20**, **18** reconciled; **9071**/**10014**; **`DTCX`**; **`pendingRun` cleared**; halt **`incomplete_terminal_evidence`**; run **#20** unauthorized. **Layer C** and **`rvol_5m`** migration **applied in production** — do not reapply; acceptance only. Launch **source complete**; final inspection for Scanner/Radar, UI, publication.

**Historical Batch 2D (Dec 1):** Run **#19** worker **statement timeout** (exit **1**); **`pendingRun`** unreconciled. Report: `final-closeout-batch2d-report-v1.md`.

**BLS economic schedule ingest (Nov 29):** PR **#288** deployed; parser fix landed via later calendar work — **BLS `sched_list` linked-`<td>` parser** on `main` per **#289**+ track; redeploy **`sync-economic-calendar`** when owner authorizes if fingerprint stale. Gov-ingest dedupe runtime acceptance may remain **OPEN**.

**Scanner & market intelligence (Nov 29):** Standard-tab **5m RVOL** on `screener_results`: migration **`20261129103000`** applied as Lovable **0073** (owner-reported); Edge **`sync-screener-data`** deploy reported (`af758645…`). **Natural publication acceptance OPEN** (do not assert scanner **v530** current). Layer C **preserved**.

**(Historical — Nov 29)** **Catalyst Calendar V4 activation:** Migrations **0068–0072** applied; economic tables + RPC verified; **`sync-economic-calendar`** deployed (`c30be3f0…`). **Not an active activation blocker.** BLS parser follow-up is a **separate** git/deploy track (PR **#289**+). Recurring economic cron **disabled**; Finnhub economic **off**. Gov-ingest dedupe runtime acceptance may remain **OPEN** — not Calendar V4 activation.

**Homepage My Assets Watchlist (Nov 27):** **Fixed in git** PR **#280** @ **`b0c6f46b`**. Runtime / authenticated acceptance **deferred to final inspection**.

**AI Trader navigation (Nov 27, deferred):** Shelved until **2027**. Nav removed in PR **#280**. Infra preserved OFF. See **ISS-009**.

**Historical catch-up queue (superseded Dec 2):** cursor **DTCX**; **19/20** consumed (**18** reconciled); halt **`incomplete_terminal_evidence`**; run **#20** **not** authorized. Procedure: `historical-catchup-activation-procedure-v1.md`; recovery: Claude Code / owner.

**Repeat Movers episodes (Nov 25–27):** Stale since **Oct 20** — **activation** after historical catch-up writes; Edge apikey + client distinctions already shipped. No redundant client rebuild.

**(Historical — Nov 29 applied)** **TRUNCATE remediation:** Lovable inventory **56** excessive `anon`/`authenticated` TRUNCATE grants; migration `20261128180000` applied as ledger **0067** (**0/56** allowed at execution). **Not an active SQL blocker.** Original **56**-combination finding **preserved** in docs; **Do not Fix All** (RLS catalog remains separate).

**Homepage Muse V21 (Nov 26, merged):** PR **#277** on `main`.

**(Historical — Nov 25 snapshot; superseded for provider)** **Production checkpoint:** Edge v530; Option B **ON**; Layer C @ **19:34 UTC**; ISS-043 **CLOSED**. **P0 Watchlist AI / Anthropic (`AI_PROVIDER_ERROR`):** **historical observation** — credit exhaustion **recovered Nov 27** (`PROJECT_MEMORY`); not an active P0 implementation blocker. Residual classification/acceptance tracked in final inspection only. **P1 Repeat Movers**, **ISS-024** — see active triage.

**Earlier checkpoint (18:30 UTC; superseded for Layer C):** Layer C was **unapplied** in git-only state before owner direct SQL activation.

**Earlier Nov 25 read-only (16:36 UTC; superseded for deploy state):** Nov 23–25 publication ledger within expected ET windows; Nov 24 **58** consecutive `prior_generation_retained` (Gappers coverage); Nov 24 **09:30** / Nov 25 **09:40** **7/7** then stalled at pre-fix `finalize_stage:merge_selections` (~12 s), aborted ~30 min without recorded cause. **Diagnostic fix on branch (not deployed):** durable markers after merge selection + load volume baselines. **Kill mechanism UNVERIFIED.** ISS-034 **P0 OPEN**. **ISS-043 PASS** (session window 04:00–19:55 ET observed; no cron change). Option B **#261** on `main`, **OFF** in prod.

**Superseding production checkpoint — November 22, 2026 (docs-only):** GitHub main be8659df (#265 merged); ISS-034 Edge-only deployment Nov 18 completed with Option B OFF; first natural 17:15 UTC publish 7/7, 103 rows, six tabs evaluated / 0 unresolved Gappers; full Batch 191 acceptance **OPEN**. **ISS-049 backoff shipped to Fly v50** Nov 18 ~18:06 UTC; immediate Radar V2 HTTP 200 PASS, natural 57014/backoff/24h acceptance **OPEN** (rollback reference v49, not auto-authorized). **ISS-044 OPEN**: read-only Nov 22 closed snapshot count 0; need 20:00 ET park verification, not a repeat Fly deploy. **AM Inbox anonymous-execution defect FIXED in production via owner-authorized direct Lovable SQL** after PR #265 merge: anon=false, authenticated/service_role=true, unchanged function body. Migration history was not repaired, replayed, or marked applied; ISS-025 authenticated UI still OPEN. **Market-data Upstash capacity, 20-symbol Radar history batching, RVOL baseline and AM Inbox qualified fallback are existing code fixes**, not new implementation tickets. Live acceptance is tracked separately. See docs/release/stocksist-session-handoff-2026-11-22.md.


**Post-Batch 202 Group 4 public site (Nov 15 ET, PR pending, base `87759b67`):** **ISS-038** delayed-data copy fixes in git; **OPEN** until Vercel prod acceptance. **ISS-044** remains on branch `cursor/iss044-closed-session-evidence` @ **`159c62c7`**. Runbook `batch202-public-launch-readiness-v1.md`.

**Post–ISS-034 Edge deploy (Nov 18 ~17:10 UTC, owner-reported):** `sync-screener-data` fingerprint **`e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd`**; Option B **OFF**. Natural **17:15 UTC** job **7/7**, **103** rows, six tabs evaluated, Gappers unresolved **0**, no continuation error/abort. **ISS-034 OPEN** (remaining acceptance matrix). **ISS-049 OPEN** — Lovable: **23** statement cancellations / ~24 h; **99** failed Radar saves / **8 min** (Rad separate from screener; runbook `iss049-radar-persistence-statement-cancel-v1.md`). **No** ISS-034 handler change from this batch.

**ISS-034 Nov 16 all-day stall:** Last publish **9:25 AM**; **87**× `prior_generation_retained`. Unresolved **ASBPW**, **ASPCR** (`missing_prior_close`, positive `day.o`, zero `prevDay.c`). **Full-universe replay gate SATISFIED** (Nov 17): job `4ed4a4c7-d8c4-4582-bd89-cc949d6e291d`, **13,240** tickers, Deno replay **exit 0**, counters **1302/1298/1/1/2**, mismatches **none**, helper delta **0**; frozen baseline + policy exclusions validated (`observation.now_ms` **1794866701060 ms**). Export **not in git**. **PR #260** merged **main** `b04789c0` (diagnostics + replay). **PR #261** Option B (`SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH`, default off) vs **main** — **not merged/deployed/activated**. **ISS-034 OPEN** until #261 merge, deploy, production acceptance. **ISS-024 Layer C** **BLOCKED**.

**Post-Batch 233 merge + ISS-034 Nov 13 (Nov 14 ET, `main=72c1a57c`):** PR **#251** merged November **12** at **`72c1a57ca9e6aa77fea5b15cc6a0ed8606f481db`**. **ISS-048** source implementation **complete**; **OPEN only for authenticated production acceptance**. GitHub → Lovable guarded sync run **`43319836884`** **succeeded** (check + apply jobs); Lovable **editor parity** and **running deployment identity** remain **independently unverified**. Source sync **≠** Edge/SQL deploy. **ISS-034:** Friday **Nov 13 09:30** failed closed — **7/7**, no publish RPC, **`prior_generation_retained`**, last durable **`finalize_stage:build_evidence`**, Gappers **`prerequisite_unavailable`**, NHL **`not_evaluated`**; **09:25** **88** rows; **09:50** **101**; **10:05** **102** / six tabs evaluated. **ISS-044** next P0: Nov **12 20:00 ET** — **119** Radar candidates, **RAIN** and **SHFS** `COOLING`, **0** closed-session snapshot rows, feed still **`after-hours`**; root cause **undetermined**. Runbook: `docs/release/iss034-nov13-opening-bell-evidence-v1.md`.

**Post-Batch 233 (Nov 12 PM ET, Journal + Action Center, PR pending, base `c8a1296f` — historical):** **ISS-048** — Action Center Continue Workflow dropped handoff symbol; Journal Screeners link omitted `securityId` — **fixed in git** (then merged as **#251**). Batch **188** / **173** / **16** **PASS** in audit. Authenticated checklist **NOT VERIFIED** (`batch233-journal-action-center-reliability-v1.md`).

**Post-Batch 232 (Nov 12 PM ET, Watchlist, merged, base `c8a1296f`):** **ISS-047** — V2 stale after alternate add paths + row workflow links missing `securityId` — **fixed in git** (not deployed). Cold load / trust / RLS contracts **pass** in audit. **Authenticated Watchlist UI NOT VERIFIED**. Runbook: `batch232-watchlist-reliability-v1.md`. Batch **231** ledger **502** jobs Nov 10–12 recorded; Layer C per-tab job evidence **NOT VERIFIED**.

**Post-Batch 230 (Nov 12 PM ET, AM Inbox, PR pending, base `34e8fb73`):** ISS-025 audit — continuation RPC/path **pass** at Nov 9 scale; fixes: workspace **25 s** timeout, `amInboxNavigatePath` symbol handoffs. **Authenticated AM Inbox UI NOT VERIFIED** — **ISS-025 OPEN**. Runbook: `batch230-am-inbox-continuation-v1.md`.

**Post-Batch 229 acceptance (Nov 12, authenticated Catalyst UI):** **Upcoming Earnings 821**, **Reported in Last 24h 791** after PR **#248** deploy. **ISS-046** — **UI VERIFIED** on production; counter defect **closed in git**.

**Post-Batch 229 (Nov 12 ~12:42 PM ET, Catalyst counter defect):** **Confirmed** misleading **Upcoming Earnings: 0** when feed `limit: 500` + `eventDateOrder: asc` saturates on Nov 9 historical rows despite 1,054 future earnings in DB. Fixed Batch **229** PR **#248**. Runbook: `batch229-catalyst-earnings-count-v1.md`.

**Post-Batch 228 deployment (Nov 12 12:19 ET):** Owner approved one-time **Git-snapshot-only rollback exception** (previous Edge revision unavailable). Lovable Cloud reported **successful** `sync-screener-data`-only deploy 12:18:24–12:18:34 ET from GitHub source `caefbe6b5e5d83582d0a69c8cf6f74bf3b0d0def` / editor `09266183e352b6a21f61acbd10d23ce91b2016f8`, fingerprint `07656eebf28569838df72838ea1f5c2026344167eb157b2728b25291bcbe3e29`; OPTIONS 200, actual running Edge version ID unavailable. Fallback Git source `e7a3eaeeceec1310e941d263dd5df63fd3b76998` is NOT exact binary restore. Read-only last publication 12:15 ET predeploy, 107 rows — not yet postdeploy acceptance. **ISS-034 OPEN** pending Nov 13 natural 09:30 ET; ISS-024/044/045 unchanged. Unrelated regenerated Penny `types.ts` + frontend preview typecheck mismatch tracked for separate cleanup, Penny inactive. No SQL/cron/Fly/frontend publication or other Edge deployment.



**Post-Batch 228 (Nov 12, opening-bell finalize, PR pending, base `e7a3eaee`):** **Confirmed** Nov **10–12** **09:30** stranded-finalize → **`expire_screener_sync_stale_jobs_v1`** abort (~12 min lease, null `abort_reason`). **Not** CPU-verified. Edge fix: release expired leases before abort; resume gating; marker after claim. **Nov 10 AH:** **48/0** published (ledger). **ISS-034 OPEN** until deploy + acceptance. Runbook `batch228-opening-bell-finalize-v1.md`.

**Post-Batch 227 final evidence (Nov 12 ~11:00 AM ET, read-only Lovable, PR #245, `main=6a969e94`):** **Nov 11** ledger PM **66/0**, RTH **71/2**, AH **48/0**; **Nov 12** partial RTH **16/1** through **~11:00 AM** (+ PM **66/0**). Feed **104** rows, tabs **`evaluated`**, Gappers **0**, NHL **available**. Opening **09:30** markers **`finalize_stage:claim_finalize_lease`** (Nov 11–12); **Nov 11 09:45** retention. **No CPU/root-cause inference.** **Nov 10** Batch **191** attestation **preserved** (AH **not accepted**). **ISS-034/024/044/045 OPEN.** **ISS-045:** Vercel prod identity **NOT VERIFIED** (not PR preview). Radar closed snapshot **0** rows; candidates **176** Nov 12. **No scanner source fix.** PR **#243** superseded — leave **OPEN**. Runbook: `docs/release/batch227-scanner-p0-acceptance-v1.md`.

**Post-Batch 191 ledger attestation (Nov 10 ~1:30 PM ET, PR #233):** Owner-verified job ledger (Lovable read-only): Nov **6/9/10** PM/RTH/AH publication counts in runbook; Nov **10** RTH **43** pubs (**7/7** + publish RPC), **4** aborts; feed **107** rows, six tabs **`evaluated`**, Gappers **0** unresolved, NHL **available**. **Nov 10 AH not accepted.** **ISS-034** / **ISS-024** **OPEN** — historical per-tab evaluation + authenticated UI not verified (`docs/release/batch191-scanner-acceptance-v1.md`).

**Post-Batch 217 merge, Nov 9 (historical):** PR #230 merged at `main=79260fbb`; Vercel check passed. Preview-auth #231 later merged to `main`. **ISS-040 OPEN**; **ISS-025** authenticated UI **NOT VERIFIED**.

**November 9 evening status supersedes the afternoon narrative below:** GitHub `main=17a31da8` (Batch 216 merged). GitHub → Lovable guarded apply **succeeded** (Actions `42676903219`), integration/editor included main; owner set `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true` for automatic forward-sync. **ISS-040 OPEN only for unattended post-merge acceptance**, not source parity or activation; Edge deployment remains separate. Owner-reported Batches **215/216 Edge deploy completed**. **ISS-034** root cause still **NOT YET VERIFIED** (marker correlation open). **ISS-043** awaits closed-session observation after Edge deploy. **ISS-025:** Nov 9 RPC 3,776 rows / 1,525 symbols; Batch 217 readiness in PR; authenticated UI **NOT VERIFIED**.

**November 9 afternoon status (historical):** GitHub `main=ff81065b`. One-time GitHub → Lovable sync succeeded (integration/editor `fee9ab51`); activation variable returned to **false**. Permanent automatic sync is **not** active (**ISS-040 OPEN**). 09:30 ET 7/7 finalize recorded `http_546` and aborted without publication; Edge v518 logs did not name the stage. Recovered at 11:50 ET with 113 rows across six tabs; 10:55–11:50 ET jobs all published (**ISS-034 OPEN**). Batch 216 records the stage boundary only; root cause **NOT YET VERIFIED**.

**November 9 morning status (historical):** GitHub `main=c7cf47ee`; Lovable integration/editor `a751f7d5`; Batch 211 apply SKIPPED, **ISS-040 OPEN**. Batch 215 PR #227 merged but closed-session Edge activation not verified (**ISS-043 OPEN**). Today 09:30 ET 7/7 finalization recorded `http_546` without publish; 09:05 ET job aborted after a delayed finalize, 09:20/09:25 recovered with 94-row publishes (**ISS-034 P0 OPEN**). Friday Nov 6 RTH 47 published / 26 aborted; AH 48 published. Nov 7 and Nov 8 each 288 weekend aborts. Batch 213 diagnostic RPC exists in production with expected EXECUTE ACL and empty search_path; actual migration ledger remains unverified (**do not blindly reapply**). Admin authenticated UI/role remains unverified. All PRs #220–#227 are merged in GitHub; source merge does not establish Edge deployment.


**Historical baseline (Nov 6):** `origin/main` **`67e3418a`** (2026-11-06, Batch **191.1** PR **#221**; prior baseline **`3c810c4b`**). Batch **190.15** merged (PR **#217**); reported Edge **2026-11-04** + SQL **`supabase/migrations/20261104230000…`** via Lovable Drizzle **ledger idx 68** (`schema_migrations` **no** matching row — record only). **Nov 6 2026 (reported):** Batch **190.16** owner checkpoint — **`sync-screener-data`** Edge **v516**, six consecutive natural premarket generations (narrow window); recorded under Batch **210** example manifest `historical_evidence.production_checkpoint_2026_11_06` — **does not close ISS-034**. Batch **195** merged (PR **#212** → **`5d6399de`**); **ISS-037** merged (PR **#215** → **`3bd3ee68`**) — production verification **NOT VERIFIED** for either. Batch **196.2** (**#211**); **196.1** Fly v46 (**#209**/**#210**). Batch **192** (**#208**); Batch **191** docs (**#207**). Nov 2 premarket PASS (60/62/63). Master backlog: `docs/release/STOCKSIST_MASTER_PENDING_BACKLOG_2026-10-28.md`.

Original ten Lovable scanner warnings: `docs/release/lovable-scanner-reliability-warnings.md` — disposition in master backlog §4; do not reassign all ten wholesale.

**09:42 ET log/source follow-up:** Lovable's diagnostic read found Edge runtime **version 518**, a **09:35 ET HTTP 409** for `sync-screener-data`, but no matching 09:30 HTTP 546 request record, stage-enter/exit evidence, or explicit `CPU Time exceeded` message in its sampled 14:25–14:40 UTC log window. The **database** `continue_last_error=http_546` on the 09:30 job remains confirmed. Exact runtime failure stage and CPU-vs-other-resource cause remain **UNVERIFIED**; prioritize correlating logs and bounded stage tracing, not speculative infrastructure changes. During this Lovable **plan-mode** log review, Lovable created **two Git commits altering only `.lovable/plan.md`**; the new integration **and editor** tip is `a751f7d5854114fab651f0fbd29214c3da5bff0d`, **86 commits ahead** of main and still **5 behind**. GitHub compare verified no other path changed between the previous and new integration tips. The plan artifact is a Lovable-only overlay, not a backend deployment.

## Current active triage

| ID | Priority | Open item | Status / next action |
| --- | --- | --- | --- |
| **ISS-050** | P1 | Historical campaign operations: state + lock inside worktrees (reverted to 16/BKH twice), `.bak` deleted, no worker failure terminal, 52-min wait after worker exit, tests writing the live run log | **FIXED in git, merged** PR **#297** @ **`53871c51`**. Operational reliability V2 source on `main`; Fly/worker deploy optional while campaign **halted**. Run **#19** retired Conservative (Option B) on Dec 2; halt **`incomplete_terminal_evidence`** until owner clearance; run **#20** unauthorized. |
| **ISS-049** | **P0** | Radar V2 replace_radar_v22_candidates_v1 statement cancellations / failed-save bursts | **MITIGATION DEPLOYED, ACCEPTANCE OPEN.** PR #264 merged 47f2136b; Fly **v50** deployed Nov 18 ~18:06 UTC with 30s checkpoint-aligned failure backoff; first postdeploy publish_candidates_v2 HTTP 200, 130s bridge timeout. Historical Lovable reports: 23 DB cancellations / 24h, 99 failed Radar saves / 8 min; precise 57014 burst correlation still unresolved. **Separate (Batch G #299):** safe-delete guard rejected **unqualified** `DELETE` in replace RPCs — fixed in git migration **`20261203153000`**; **not** the same proven root cause as statement cancellations. Need natural post-v50 failure/backoff and 24h persistence observations after SQL apply; do not redeploy Fly absent evidence. Runbook iss049-radar-persistence-statement-cancel-v1.md. |
| **ISS-034** | **P0** | Scanner repeated-session acceptance / finalize stalls | **v530 DEPLOYED; Option B ON; PARTIAL ACCEPTANCE.** #273 markers on v530; **11** consecutive pubs through 18:30 UTC. Batch **191** matrix + opening-bell + multi-day acceptance **OPEN**. Layer C+reconcile SQL pending for stranded-job audit on Option B publishes. |
| ISS-033 | P0 | Premarket `day.v=0` vs `min.av` | **Fixed in git + Edge D1 deployed** (`23980c31…`). November 2 premarket acceptance window reported **PASS**. Keep broader Batch 191 matrix open until regular and after-hours checks are verified. |
| ISS-024 | P0 | Tab evidence / Gappers inputs | **Layer B** verified. **Layer C** **applied directly in production** (Nov 2025 owner SQL); **do not reapply** `20261116153000`. Option B reconcile bundle remains git-only if ever needed. **Layer D** on `main`; UI **NOT VERIFIED** (final inspection). |
| **ISS-025** | **P0** | AM Inbox continuation loading and authenticated UI acceptance | **CLIENT FALLBACK IN LIVE SOURCE; UI ACCEPTANCE OPEN.** Qualified candidates default to up to six when priority=0, without View all; qualifying zero-priority natural session not witnessed. **Separate backend ACL corrected:** public.late_session_handoff_list_active_v1(date) anon EXECUTE=false after owner-authorized Nov 18 direct Lovable SQL, authenticated/service_role true; this was **not** marked as ledger migration. Preserve next-session/expiry and frontend entitlements. |
| **ISS-047** | P1 | Watchlist V2 stale after alternate add paths; row workflow links omit session `securityId` | **FIXED in git (Batch 232, merged PR #250).** Authenticated Watchlist checklist **NOT VERIFIED** (`batch232-watchlist-reliability-v1.md`). |
| **ISS-048** | P1 | Journal / Action Center workflow drops handoff `securityId` on outbound navigation | **Source complete** (Batch **233** PR **#251** merged `72c1a57c`). **OPEN only for authenticated production acceptance** (`batch233-journal-action-center-reliability-v1.md`). |
| ISS-036 | P1 | Extreme / unreliable volume acceleration display | Batch **196.1** merged (`797cc615`) and Fly **v46** deployed 2026-11-04. Worker `/health` **running**, Polygon subscribed. Live acceleration-value acceptance **NOT VERIFIED** (no sampled rows this window). |
| ISS-032 | P2 | Journal terminal-error loading | Fixed on `main` (Batch **188**) → **Batch 193** acceptance. |
| ISS-026 | P1 | Earnings ranking / Edge | **Source complete** (Batch **187**–**187.2**): dedicated calendar fetch, `rankEarningsByMarketImpact`, truncation flags, AM Inbox copy. **Edge activation UNVERIFIED** (`get-pre-market-workspace`, `sync-earnings-finnhub`, `sync-catalyst-events`) — owner-authorized Lovable deploy only; no new ranking code in Group 3. |
| ISS-027 | P1 | Risk / AI Brief mobile layout | Fixed on `main` (Batch **188**) → **Batch 193**. |
| ISS-028 | P1 | TSLA/SpaceX direct catalyst in UI | **Source complete on `main`** (Batch **195** + **195.1** issuer attribution, wire/editorial badges, `hydrateCatalystEventVerification`, Radar `headlineQualifiesForTickerScopedNews`). **Nov 27 follow-up (git):** editorial Motley Fool merger/earnings keyword headlines demoted at classify/ingest/UI + AI Analyst selection (`editorial-source`, `event-type-integrity`). Group 3: Edge **`precedence.ts`** authority multiplier parity with client + **`attribution.ts`** `reconcileAttributionWithLiveRules` / `headlineQualifiesForTickerScopedNews` for ingest/brief paths. **Vercel + Edge deploy NOT VERIFIED** — **cannot close**. |
| ISS-029 | P2 | Homepage AI Trader / countdown | **Fixed** (Batch **189**). |
| ISS-030 | P2 | Carryover mobile cards | Fixed on `main` (Batch **188**) → **Batch 193**. |
| ISS-031 | P1 | Homepage movers vs Radar tabs | Explained — different universes. **Nov 5 reported:** homepage pricing copy read as **real-time** while delayed-feed disclosures apply elsewhere — see **ISS-038**. |
| **ISS-038** | P2 | Homepage delayed-data copy vs real-time wording | **FIXED in git (Batch 202 + Group 4 billing/disclaimer/admin plan bullets).** `SUBSCRIPTION_MARKET_DATA_FEATURE` in `public-market-copy.ts`; Billing, Disclaimer, Admin Subscriptions aligned to **15-minute delayed** policy. **OPEN** until **Vercel production** visual/sign-off. Runbook `batch202-public-launch-readiness-v1.md`. |
| **ISS-039** | P2 | Cross-platform release provenance vs live deployment identity | **SOURCE CORRECTED, ACCEPTANCE OPEN.** Fly v52 is registered in `batch-32b.fly-radar-v52.provenance.v1.001.json` (observer `manual_import`, rollback v51). A historical digest is last-attested deployment evidence and is not classified Healthy as the current runtime. No live Fly observation is invented. Vercel deploy of the Operations page is still required. |
| **ISS-040** | P2 | GitHub main → Lovable integration automated source sync | **Guarded apply run `43319836884` succeeded** (Nov **12** after #251; check + integration-sync jobs). That does **not** attest Lovable **editor** SHA or live Edge/Vercel/Fly identity. **OPEN** for independent editor-parity check; never interpret source sync as Edge/DB deploy. |
| **ISS-043** | P1 | Scanner cron starts closed-session generations | **CLOSED (Nov 23–25).** Generations within **04:00–19:55 ET**; no cron change. |
| **ISS-042** | P1 | Admin access gate, role verification and diagnostic dashboard | Batch 214 PR #226 **MERGED**. Authenticated owner role/UI **NOT VERIFIED**. Batch 213 RPC is present in production with expected EXECUTE ACL and empty search_path, but migration ledger provenance **NOT VERIFIED**; do not reapply blindly. Verify admin and non-admin behavior; no unsolicited role grants. |
| **ISS-044** | **P0** | Radar V2 closed-session park empty; feed can remain after-hours | **FLY FIX DEPLOYED, 20:00 ET ACCEPTANCE OPEN.** Closed-park retry shipped in v49 and was retained through later releases. Current production release is **v52**; rollback reference is **v51**, not v49. Read-only Nov 22 radar_v22_closed_snapshot count=0 (does not alone identify cause). Need a naturally observed 20:00 ET parked snapshot when candidates exist. No redeploy or rollback without owner authorization. |
| **ISS-045** | P1 | NHL UI shows baseline unavailable while feed reports baseline available | **CONFIRMED (code, Nov 11).** **219.3B** on `main`. Feed reports NHL **`available`** @ Nov **12 ~11:00 AM** (Layer B). **Vercel production deployment identity NOT VERIFIED** — do not infer from PR preview. **OPEN** until verified prod deploy + owner authenticated NHL tab acceptance. |
| **ISS-041** | P2 | Client `resolveMarketSessionAt(ms)` without a schedule treats weekends as open | **FIXED in git** (PR **#255** merged `90ddda12`): `scheduleOrFallback` → `resolveSessionSchedule(date, null)`. **User-visible impact NOT VERIFIED.** |
| **ISS-037** | P2 | Screener free-float missing or unreliable | **H.3 corrects publish path** (PR pending): durable `symbol_free_float_observations`, market-data persist, publish overlay + RPC `float_shares`; handoff `float_turnover`. Client display path unchanged (`useRadarFloatForSymbols`). **OPEN** until owner SQL/Edge deploy + post-deploy scanner/handoff sampling (was **0/118** scanner, **0/292** handoffs). |
| **ISS-051** | P1 | npm dependency advisories (production + toolchain) | **REMEDIATED — npm scope (FINAL-03).** **zod 4.6.7** + `@vercel/cli-config` override; **`npm audit` 0** highs. Lovable **`bun.lock`** advisories remain **platform-managed** — not merged into `main`. Disposition: `iss051-dependency-disposition-final-01.md` (update in FINAL-03 PR). |

**Verification (not new implementation):** Batch **174** **CONDITIONAL**; Batch **175** persistence **PASS**, UI **NOT VERIFIED**; PR **#174** **CLOSED** unmerged.

## Confirmed

| ID | Item | Evidence |
| --- | --- | --- |
| ISS-002 | Navigation routes | `npm run integrity` (2026-10-24). |
| ISS-003 (Fly) | Radar worker v45 parity | Read-only 2026-10-24 **PASS**. |
| ISS-020 | `day.v=0` missing volume | Fixed #169. |
| ISS-021 | Premarket session labels | Batch **178**. |
| ISS-016–019 | npm / bundle / browserslist | Partially mitigated; remainder **Batch 202** / **198**. |
| ISS-015 | Production `chat` not on recovered delivery | R06 catalyst/failure shared closure changes on `main` after merge; **runtime OPEN** until Lovable deploy `chat` (+ related AI Edge per closure table) + R02 acceptance. |
| ISS-022 | Catalyst headline issuer mismatch | Batch **181**. |
| ISS-023 | Mobile navigation freeze | Fixed git Batch **184**; mobile re-check **Batch 193**. |
| ISS-046 | Catalyst Upcoming Earnings summary **0** | **FIXED + UI VERIFIED (Nov 12).** Production **821** upcoming / **791** last 24h. PR **#248**. |

## Reported

| ID | Item | Notes |
| --- | --- | --- |
| ISS-003 (Vercel/Edge) | Manifest / revision ids | Partial screener fingerprints recorded Oct 28; full matrix unknown. |
| ISS-005 | Batch 34 status | Not refreshed. |
| ISS-006 | Catalyst distribution | Deferred — **Batch 203**. |
| ISS-007 | AI Analyst streaming | R06: Deno stream terminal/orchestrator/validation tests **pass** on canonical source; **runtime** tied to ISS-015 deploy + R02 acceptance (no new streaming defects found in engineering pass). |
| ISS-037 | Screener free-float reliability | See active triage; **NOT VERIFIED** — investigation deferred post–Batch **196.2**. |
| — | Day Trade Radar qualification counts (Nov 5) | **Reported:** displayed qualification counts require database reconciliation; no inconsistency confirmed — **Batch 196** acceptance. |
| — | Watchlist Analysis pending (Nov 5) | **Reported:** **17** symbols rendered with many **Analysis pending** states — log correlation deferred (**ISS-007** / batch **204** unless reproduced with backend evidence). |

## Deferred (product / platform)

| ID | Item | Master batch |
| --- | --- | --- |
| ISS-008 | Real-time feed / 23×5 | R07 engineering: worker tape ↔ `equity-session-control`, entitlement probe helper, activation runbook. **Production BLOCKED** until provider entitlement, `OVERNIGHT_SCANNER_PIPELINE_READY`, Fly deploy, owner flags. Batch **205** obligations otherwise preserved in git. |
| ISS-009 | AI Trader | **Shelved until 2027** (nav hidden Nov 27; infra preserved OFF) |
| ISS-010 | Broker | **R09 engineering PARTIAL (batch 207):** Read-only connectivity + Journal import + execution safety in git; **live provider connectivity and trading remain OFF** until owner selects broker, legal/compliance, credential store, and separate execution authorization |
| ISS-011 | Billing / commercial monetization | **R08 (PARTIAL):** Provider-neutral checkout/webhook/lifecycle in git; production payment processor, secrets, migration, and `VITE_SELF_SERVICE_BILLING_ENABLED` remain **OFF** until owner selects processor and authorizes go-live. Massive data subscription separate from app billing. |
| ISS-012 | SEC schedule edits | No new batch unless new evidence |
| ISS-013 | Community | **R10 engineering PARTIAL (batch 209):** Waitlist enrollment separated from newsletter; dormant Community/moderation contracts in git; **public Community activation OFF** |
| ISS-014 | Sitemap | **FIXED in git (FINAL-05)** — ticker-filtered sitemap Edge + `/support`; activation pending Vercel/Edge |
| ISS-018 | Middleware deprecation | **FIXED in git (Batch 1)** — `@vercel/functions/middleware` entrypoint; Vercel prod acceptance not re-run from Cursor |

## Historically verified

| ID | Item | Boundary |
| --- | --- | --- |
| ISS-004 | Gate I.3 SEC activation | Historical PR #163. |
| — | Catalyst Calendar V4 production SQL bundle (**0068–0072**) | Applied **2026-11-29**; activation blocker **closed** (dedupe acceptance optional). |
| — | TRUNCATE grant remediation (**0067** / `20261128180000`) | Applied **2026-11-29**; v1 ×28 shared tables. |
| — | TRUNCATE grant remediation v2 (**78** / `20261204120000`) | Applied **2026-12-03**; **43** private tables; **86/86** unauthorized TRUNCATE combinations denied. |
| — | Anthropic provider credit exhaustion | **Recovered Nov 27**; 2,507 Watchlist successes owner-reported; residual errors = acceptance observation only. |

## Not a defect

- MCP id `hedgefun-mcp` / generated bundle.
- Lovable integration branch role and protected files.
