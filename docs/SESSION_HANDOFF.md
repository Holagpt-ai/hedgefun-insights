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

## 2026-12-31 — MOBILE-01 phone experience (PR open, not merged or deployed)

- Branch `claude/mobile-01-financial-app-experience` from `main` `07f3c04b`. PR: https://github.com/Holagpt-ai/hedgefun-insights/pull/411 (implementation head `7b2ccc59`).
- Phones (0–767px) get their own homepage, header, search sheet, bottom navigation, grouped drawer, ticker sheet and footer under `src/components/mobile/`. Tablet and desktop render the existing components.
- Checked locally: typecheck, build and integrity pass; targeted tests match `main` (59 failing, 363 passing) on the main comparison run, with intermittent `AIAnalystChat` failures on a rerun; 320/390/400x512/767px browser checks; 768/1024/1440px comparison against untouched `main`. Vercel preview, signed-in and Pro states, and physical devices are not checked.
- No Supabase, migration, Edge Function, Fly, cron or dependency changes. Production state was not touched.
- Open: see MOBILE-01 entries in `docs/ISSUE_REGISTER.md`.
- Next: owner review of the preview. MOBILE-02 (destination pages) is not started.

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

[PR #404](https://github.com/Holagpt-ai/hedgefun-insights/pull/404), implementation `e613addc1f7823e076058999c238de9fe17f22d7`. The 390 px cold-load lab populated the December grid in 25.3 seconds versus 41.0 seconds for the baseline. DDC rendered one tender-offer row. Production verification is pending a Vercel release. After approval, verify December month and week counts and the DDC row. QT-03 continues monitoring.

## 2026-12-26 — CAL-01 Calendar coverage and syndication

[PR #403](https://github.com/Holagpt-ai/hedgefun-insights/pull/403), implementation commit `302b334dc0e80dad7c55b18a081f05cc82d17a6b`, is open. Focused tests cover all 18,776 rows and a week extending into January, plus DDC-style GlobeNewswire duplicates and links to either copy. After the approved Vercel release, check late-December month cells, the week snapshot, and one December 23 DDC tender offer. The next queued development item is QT-03 replay monitoring. Recurring SEC ingestion was untouched.

## 2026-12-26 — Filing question request isolation

Suggested Questions and Ask Stocksist use the shared panel and the filing ID in its current query. Source inspection found that an earlier answer could resolve after selecting another filing or question. The panel now isolates state by filing and cancels superseded requests. The existing sign-in gate, model routing, and filing briefs are unchanged. This is a frontend-only fix.

## 2026-12-26 — Filing panel Close button

The Homepage Close → next filing sequence worked on production PR #400. A click on the Calendar close glyph left the filing URL and panel open. The shared filing panel now has an explicit 44px Close button that calls the existing URL close handler. Escape and direct links use the existing behavior. Verify two consecutive filing buttons without a refresh on each route after the frontend release.

## 2026-12-26 — Filing button reliability

On live PR #399, some Homepage and Day view filing clicks did not keep the shared detail panel open. These entry points now seed the filing record from the displayed row when it is already validated, so a click can open without a repeat day-feed lookup. The shared panel retains the selected URL and uses Close or Escape for dismissal. Direct filing links can still fetch their records. Vercel frontend only.

## 2026-12-24 — AIR verified disclosure fallback

PR #398 merged at `abd0e705`. The deployed Edge brief returned the AIR amendment sentence once and the live Calendar showed it once. A cold Homepage open still showed the source-only record. The shared panel can now display one reviewed Item 9.01 excerpt for issuer CIK 1750 and accession `0001104659-26-140617` while the dynamic brief is unavailable. A successful live brief takes precedence and is never combined with the reviewed excerpt. The official SEC source remains linked. This is a Vercel-only release and needs no Edge deploy, migration, or ingestion change.

## 2026-12-24 — AIR amendment takeaway

PR #397 merged at `d1be04bf`. All six homepage rows showed substantive excerpts and Eastern filing times in production. AIR’s Item 9.01 sentence appeared twice in its detail view because it was extracted from both the introductory note and the item text. This follow-up preserves the first occurrence before the takeaway limit and deduplicates the normalized client response. Verify AIR from Homepage and Catalyst Calendar after the scoped Edge release.

## 2026-12-24 — Live homepage filing excerpt audit

At PR #396, all six homepage records were audited. AIAI and AIR used generic form labels and lacked a time. Their official filings contain the quarter and going-concern disclosure, and the MRO Holdings acquisition financial-statement amendment, respectively. The filing brief now reads the primary document of a large SEC submission within a bounded stream, preserves the EDGAR header, and avoids reading exhibits. The homepage surfaces source-backed actions for short 8-K excerpts and identifies unavailable excerpts. Release verification covers all six visible records and leaves recurring SEC ingestion outside the change.

## 2026-12-24 — Filing citation and ALCO excerpt follow-up

PR #395 is live at `3401941f`. Its production check verified ALCO’s December 23 acceptance time at 5:21 p.m. EST, but the card showed the standard Item 5.02 heading. On ADT, quote spacing was clean and `Clark v.` stayed together, but court abbreviations still split the citation. This follow-up preserves citations inside parentheticals and displays the named officer’s resignation intent and effective date from the disclosure. PR #396 merged at `3ac87d4a`. Live Homepage and Calendar showed the full ADT citation, and ALCO’s homepage card showed the CFO resignation and effective date.

## 2026-12-24 — Filing timestamps and expanded disclosures

The homepage shows the reported filing or announcement time in Eastern time when available. Visible SEC rows can use the official submission header and a short excerpt from the same filing brief used by the panel. When that document is unavailable, metadata from the public record supplies the available time and topic. The six-row, seven-calendar-day homepage window still rolls forward on refresh, and dated detail links resolve independently of that window. The shared panel shows the first three disclosure points and lets readers expand additional points. Both filing extractors normalize quote spacing. PR #395 merged at `3401941f` and the scoped Edge deployment completed.

## 2026-12-24 — Filing panel and ticker preview follow-up

PR #394 adds shared caching and one bounded retry for public filing briefs across Homepage and Catalyst Calendar. It decodes filing punctuation and uses arrow-led question rows, a company and delayed-price header, and a price-only ticker preview. PR #394 merged at `9887a0d4`, Lovable deployed `homepage-intelligence`, and both live ADT entry points showed Item 8.01 takeaways. No migration or recurring SEC operation is part of this release.

## 2026-12-24 — Filings & Announcements rollout

PR #393 was squash-merged at `301f0080` after CI and the Vercel preview passed. Lovable Cloud applied the coverage RPC at managed ledger ID 104 and deployed only `homepage-intelligence`. Both live entry points opened the same December 23 ADT 8-K. The homepage retrieved document takeaways, while Calendar showed the public-source fallback on recheck. Some takeaways included encoded HTML punctuation. The existing recurring SEC stream was active at revision 16 and was not changed by the filings release.

## 2026-12-24 - SEC prevalidated checkpoint

Massive cutover bridges the completed recovery ledger by exact filing-date identities and independently compares the next finalized date with the official EDGAR daily master index. The activation RPC commits revision 16, the filing-date cursor, and the first successful Massive write in one transaction. Direct-feed anchors stay historical. Production remains paused at revision 15 pending both live gates.

The recovery worker independently re-fetches Latest Filings against the proposed anchors before bridge writes. The service-only v2 reconcile RPC advances the canonical revision and records independent validation in the same transaction. A rejected validation leaves the prior revision paused. Production remains paused at rev 15. Dec 22 Massive overlap and Dec 23 attribution passed. The recovery bridge can read up to 100 pages with a checked overlap between adjacent pages. Ordinary ingestion keeps its 20-page limit. The cutover still requires the live SEC bridge, independent prevalidation, managed migrations and writer setup, and a successful first Massive sync.

## 2026-12-23 — SEC Massive feed cutover preparation

Official EDGAR backfill is complete through December 22 (58/58). Dec 14–22 ledger totals: 2,359 public Catalyst rows and 3,056 private issuer rows. Recurring SEC ingestion remains paused at canonical revision 15. Massive Dec 22 matched 276/276 public and 553/553 issuer ledger records by accession and CIK. The Dec 23 query before finalization returned zero.

PR #390 adds a read-only `massive_diagnostic` plus an opt-in `SEC_EDGAR_FEED_PROVIDER=massive` recurring writer. The separate filing-date cursor advances at most one finalized Eastern date per run and rotates through the previous seven calendar dates for late arrivals. Its transaction verifies first-run public and private recovery overlap, rejects shrinking previously observed eligible coverage, writes both row types idempotently, and commits the cursor only after readback. Reconciliation and independent validation at canonical revision 16 or later are required. Production remains paused at revision 15. The migration is unapplied and does not seed the cursor. Following verified cutover, seed `through_date` and `replay_date` at the proven recovery boundary, pin the validated SEC issuer-universe snapshot, and explicitly configure any verified weekday closures. Existing direct SEC mode remains the default. Local adapter fixtures, strict shared-module typecheck and isolated PostgreSQL checks passed. Hosted verification and managed migration/deployment remain pending.

## 2026-12-23 — SEC refusal research (read-only, nothing changed)

- At main `bdfcf6f3`, the source deployed on December 13, a refused ticker-map request returns 502 `CIK_MAP_UNAVAILABLE`. Only a refused daily-index request returns 403 `PROVIDER_FORBIDDEN` or 429 `PROVIDER_RATE_LIMITED`. The December 14 responses (requests 104676, 105285, 105693) carry the latter, so they came from the daily-index request. This rests on source and the deployment record. Running bytes were not read back, and no URL, refusal text or egress IP was stored.
- The diagnostic build (`recover-sec-edgar-gap`, submitted hash `1cdb5245…`, from `8107fdf4`) was deployed December 15 per `docs/release/r12.3-containment-deployment/`. It has no recorded execution.
- Next step, only with separate owner approval: confirm that deployment in Lovable Cloud, then send one `dry_run` for 2026-12-07 on the existing path. Stop on any refusal. SEC stays paused at 42/49, revision 15.

## 2026-12-23 — Polygon guest calendar review (PR #389)

- Code commit `1a34ca4c` on [PR #389](https://github.com/Holagpt-ai/hedgefun-insights/pull/389): the selected-day fetch no longer replaces the calendar with a loading skeleton, and four hook tests cover it. Typecheck, build, integrity and 49 focused tests passed locally.
- A local dev server against the public feed, signed out, showed the DDC headline with GlobeNewswire links at `/calendar?q=DDC&calEvent=be6ae3f7-363e-44a8-bee2-afd7672930b1`. That link has no `calDate`, so it opens today. Use `&calDate=2026-12-23` after December 23 ET.
- Vercel rejected the earlier heads through `b9a43d44` with "You don't have permission to create a Preview Deployment" and created no deployment. The cause is unverified.
- Open: December had 18,776 public rows against the 6,000-row cap, so month cells after about December 7 show only the selected day. The DDC story also appears twice, from two source labels.
- Not merged or deployed to production. SEC remains paused at 42/49, revision 15.

## 2026-12-23 — Polygon guest calendar coverage

Managed run `5a9ca2d1-2294-49c0-99fc-52dcb86f415c` published DDC event `be6ae3f7-363e-44a8-bee2-afd7672930b1`. The public daily RPC returns that row. The guest calendar omitted it when the monthly feed hit its 6,000-row cap before local ticker filtering. The source correction supplements a capped month with the existing public daily feed for the selected date. Preview and production verification pending. SEC remains paused.

## 2026-12-23 — Remaining launch acceptance

#377 and #359 are merged. QQQ spark navigation and VBIO first load have prior production evidence. Verify stock chart Candles default and explicit URL style retention after release, plus the remaining chart surfaces and mobile layout when market data is available. Complete one cross-platform acceptance pass, including a separate Free session, GA4 conversions, SEO coverage and normal welcome delivery.

Polygon #386 is serving on revision 266 per Lovable. Job 55 runs every 15 minutes. Runs `d036fd20-5378-486b-a1de-fabe571d013f` and `63dfe1ed-555b-4ff1-a62e-99ed7e5ba868` produced no eligible public story. Observe a normal qualifying event and verify its guest route. Distinguish older news pipeline rows using their source markers. The managed observation ended on exhausted credits.

QT-03 #360 remains a draft with a genuine rejected replay already recorded. A qualifying genuine filled replay with reconciled fees and P&L remains open. Hosted AI Trader remains deferred.

## R05 Polygon news scheduling and public distribution

Job 55 `catalyst-intel-news` runs every 15 minutes. The first scheduled run (`33120510-6585-4761-a970-c70221ad9492`) completed on December 23 at 00:08 UTC with HTTP 200 on revision 259, 8 new raw stories and 6 new internal events. Global distribution remains off. A Polygon-specific publication gate is prepared in source. Guest publication verification remains open pending deployment and activation.

SEC recovery remains paused. `recover-sec-edgar-gap` uses a direct requester for daily indexes and ticker data. `SEC_TRANSPORT_MODE=gateway` applies to Catalyst’s separate feed. Both December 14 refusals predate diagnostic source changes, so the rejected URL, response classification and observed egress IP remain unverified. Verify the live diagnostic closure before any separately authorized request on the existing path.

## VI-09 — Stock detail first load (closed)

[PR #379](https://github.com/Holagpt-ai/hedgefun-insights/pull/379) merged at `997d3d825b208f578eb60311a52f09822bb6fe05`. [Vercel production deployment](https://vercel.com/carlos-acostas-projects-0ab3595d/hedgefun-insights/8E3viNWX8TZ8SgBWmsV32yP9DADd) succeeded. On December 22, 2026, a fresh tab opened [VBIO’s stock detail](https://stocksist.com/stocks/VBIO?range=1M) directly and rendered the 1M TradeCanvas chart on the first navigation without a reload.

**Next launch blocker — R02.** The December 21 Lovable transcript confirms the extra revision changes and the two-target request. Actor and trigger attribution still require the managed project’s platform audit events for 22:30–22:35 UTC. See the issue register for all 12 revision pairs.

## VI-08 — TradeCanvas viewport fit

The shared TradeCanvas renderer refits when a different history window loads and retains the viewport on price updates within the same window. Four focused tests passed locally. Verify VBIO’s 1M chart on the Vercel preview, including a switch between 1Y and 1M.

## VI-07 — ETF spark card chart links (closed)

Production verified on December 22, 2026. Clicking the homepage Nasdaq 100 ETF (QQQ) spark card opened [the ETF chart section](https://stocksist.com/etf/qqq#price-chart), focused `#price-chart`, and rendered two TradeCanvas canvas layers on the first navigation.

## VI-06 — Stock chart layout and controls

Stock detail and expanded charts share URL-backed view settings. The responsive detail grid reserves room for the column gap and the expanded view shows range and intraday controls above the shared renderer. Deployment preview and live CPHI browser verification remain pending.

## Shared price chart controls

[PR #373](https://github.com/Holagpt-ai/hedgefun-insights/pull/373) at implementation commit `3074a151` adds fullscreen to the shared chart and exposes styles and indicators in stock overview, Radar detail and calendar full charts. Compact hover previews retain their existing layout. All 37 focused tests passed locally. Verify fullscreen, style switches and indicators in the deployment preview before production release.

## Stock detail one-month chart

[PR #370](https://github.com/Holagpt-ai/hedgefun-insights/pull/370) changes the 1M request to daily bars across 30 days. The previous hourly request could hit the provider's base-bar cap and return only the oldest session. The code and regression test are at `de3df4fb`. All 19 focused chart tests passed locally. Production verification is pending. Verify the 1M range after frontend deployment.

## VI-04 — TradeCanvas comparison, calendar and sparklines

Verify the live stock and ETF comparison pages, calendar full chart, and homepage sparkline after the frontend deployment. SEC stays paused.

## VI-03 — TradeCanvas chart default

The frontend release sets TradeCanvas as the source default for shared market price charts. Verify the production deployment and live data, hover, and interval changes. SEC remains paused.

## 2026-12-21 — R02 ACL activation and closeout

Managed migration `20261221230000` applied by itself from `ebb4a84e`, ledger 99→100. The canonical SQL SHA-256 is `6e4d7cca66f0c6702304b2760e65b4cde7cb69ffd95933c971ed8ed40553f6d9`. Independent production catalog checks found no anon or authenticated TRUNCATE grants on all 20 targets, no app-role EXECUTE on both trigger functions, three trigger bindings and all target RLS and service-role privileges retained. Job count remains 36. Welcome remains on and bulk/execute/admin stay off. No Edge deploy or email change. Lovable recorded its tracking overlay at `e3f98fa2`. R02 verdict is conditional: ACL remediation verified; 12 unexpected Edge revision increments remain unattributed and GA4 conversion delivery and separate Free-session acceptance remain unverified. QT-03 draft #360 passed a genuine offline rejection replay on the original SGOV event and 24 Polygon minute bars (`below_vwap`, zero fills, reconciliation passed). A qualifying real capture still needs a filled-trade replay. SEC read-only state confirms 42/49, next 2026-12-07, revision 15, unreconciled with no lease. No new provider clearance found after the recorded 403; no provider probe, writes or resume.

## 2026-12-21 — R02 launch acceptance and ACL remediation

Managed R05/R06 ran from `0d9e2919` with integration `fd328d85`. `chat` revision 804 completed one signed-in Pro Analyst stream and disclosed delayed data and missing context. `sync-economic-calendar` revision 76 refreshed BLS and Fed successfully. Polygon isolated trial returned 43 publisher-matching articles; HPE returned zero explicitly dated announcements. Both alternatives remain off. R02 signed-in dashboard, scanner tabs, homepage My Assets, Catalyst and AM/PM briefs rendered. Watchlist had 12 symbols with partial analysis availability. Search Console read sitemap successfully (14,196 discovered); AAPL is discovered and not indexed. GA4 Stocksist Web receives page events; signup/newsletter conversions and a separate Free session remain unverified. Welcome is 1; bulk/execute/admin 0. SEC remains paused. Lovable requested only the two Edge deploys; 12 other live revisions advanced in the window and their provenance is unknown. R02 remains open. Apply only `20261221230000` after explicit owner approval, verify targeted ACLs by catalog, and obtain platform deployment attribution. Resume QT-03 and SEC work only after closeout.

## 2026-12-21 — R03 welcome-only activation

Managed `newsletter-welcome` deployment used [PR #361](https://github.com/Holagpt-ai/hedgefun-insights/pull/361) merge `ec4d7378532da57d555e527ea7463147856de397`. Lovable verified the source import closure. Live bundle readback and a runtime version ID were unavailable. The controlled signup recorded consent and one welcome, and owner screenshots confirmed Gmail Promotions delivery at 4:52 p.m. ET. On separate owner approval, Lovable saved `NEWSLETTER_WELCOME_ENABLED=1` for future consenting signups. `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE`, and `NEWSLETTER_ADMIN_NOTIFICATION_ENABLED` stayed `0`. At 22:00:12 UTC the no-send preview returned HTTP 200 with no subscriber, provider contact, or send. The preview does not expose live flag propagation. Await a normal new signup for post-activation delivery evidence. Lovable integration commit `b12bd7d7` contains a Strategy Lab compatibility and lockfile change outside R03. GitHub reconciliation stages the byte-identical Strategy Lab page from that commit and preserves the existing `bun.lock` integration overlay allowed by `scripts/lovable-sync/overlay-policy.mjs`. Merge that source reconciliation before the next forward sync. QT-03 remains parked in #360.

## 2026-12-21 — R03 welcome delivery retries

Welcome sends use a Resend idempotency key scoped to the subscriber and consent cycle. Delivery status writes are conditional on the subscriber still being active in that cycle. Sender-domain verification and a managed welcome-only acceptance run remain pending. The mocked Edge suite passed 13/13 and the existing newsletter client suite passed 31/31. Continue from `cursor/r03-welcome-delivery-retry`.

## 2026-12-21 — QT-02 Strategy Lab

QT-01 merged via PR #358 at `03dac6af1c180ba54e6869c72e79ed93e8c87b71`. [Actions run 50702208061](https://github.com/Holagpt-ai/hedgefun-insights/actions/runs/50702208061) passed at PR head `966f9fd4`. The worker is a delayed paper replay foundation. Fly deployment remains deferred.

Draft [PR #359](https://github.com/Holagpt-ai/hedgefun-insights/pull/359) adds the canonical export serializer, native BacktestNode CLI path, and development-only `/dev/strategy-lab` result viewer. 14 local worker tests passed. The Stage A fixture remains 243.1914. Native bar-close replay reconciles at 103.68. The TypeScript serializer, worker CLI, and result parser passed a local round trip. Verify branch CI and review the replay fill model before merging. Hosted operation, automatic input collection, and persistence remain deferred.

## 2026-12-20 — VI-02 site-wide visual intelligence (merged)

Merged at **`29793d06`** (PR **#357**). Site-wide Quick View, envelope Explain via `homepage-intelligence`, lazy chart AI panel (copilot flag off by default).

## 2026-12-20 — VI-01 unified chart platform (merged)

Merged at **`7b37d121`**. Unified chart facade, delayed feed metadata, Quick View, envelope types, lightweight default. TradeCanvas remains a disabled candidate; Chart Copilot isolated from public `chat`.

## 2026-12-19 — Homepage AI contextual actions complete

PR **#355** merged at `29f9d4243eac4f5138826d75a5760e1e2fc1fe5c`. Central eligibility, heatmap Explain, remaining-answer metadata and publisher-diverse overviews are on `main`. Production `homepage-intelligence` is deployed and allowlisted acceptance succeeded. No further source PR is required for ISS-077. Keep rollout mode, pilot IDs, quotas and the public Analyst route unchanged unless a later batch says otherwise.

## 2026-12-18 — Homepage pilot authenticated acceptance path

Source now supports a zero-cost authenticated pilot eligibility check. After review and merge, forward-sync main, deploy only `homepage-intelligence`, allow the normal Vercel production build, then test one signed-in allowlisted homepage request. Do not change global chat routing, rollout mode, pilot IDs, model settings, quotas or unrelated deployables.

## 2026-12-18 — Homepage pilot isolation handoff

Review the homepage-scoped router change and focused tests. After merge, deploy only `homepage-intelligence`, configure the scoped model settings, leave global chat routing off, and perform the bounded allowlisted pilot. Do not replay ledger 99. Public client flag remains off.

## 2026-12-18 — Claude tier benchmark handoff

PR #351 merged at `8e82510a808f68f183809d65a4062e910aa6a2b2`. Lovable reported 9 successful synthetic requests, no retries. Haiku/Sonnet/Opus input tokens each 305; output tokens 1,106 / 942 / 1,178. Each cited S1 in 3/3 cases and answered the tested figures correctly. Haiku case 1 and Opus case 3 reached the output limit. Average latency 2.36 / 2.87 / 4.32 seconds. No live routing, deployment or configuration changed. Next decide the Deep entitlement and authorize a bounded managed pilot with independent spending controls and tool/stream acceptance.

## 2026-12-18 — Claude financial tiers handoff

Review the Claude tier benchmark and configuration in `docs/release/ai-model-router-v1.md`. Run focused Deno tests and dry run, then obtain authorization for bounded live testing and managed configuration. Existing homepage deep entitlement is unlimited/admin. Amazon Ergo remains an optional Bedrock experiment. No production settings changed.

## 2026-12-17 — AI model router v1 handoff

- Review the source PR for the shared router, homepage and chat integration, focused tests and synthetic benchmark. Anthropic remains the default. Private chat requires separate provider opt-in.
- 41 focused Deno tests, both Edge typechecks against mirrored upstream dependencies, and local bundles passed. Live provider compatibility remains unverified.
- After authorized merge, use the managed Edge workflow and verify the exact deployed source. Set provider keys and independent spending controls before testing. Keep public homepage AI off.

## 2026-12-17 — Homepage Edge deployment verified

- PR #345 merged at `310ec78946d4f21e58092bf33adcc3af77832200`. Lovable reports a successful homepage-only redeployment from synced revision `e2494b49fa59de092d7d29155a5de2528c5b2932`. Gateway probes returned 401 for missing and invalid JWTs. The disabled gate returned 503 for the public anon bearer.
- No deployment version was exposed. A real signed-in request has not been tested. Keep AI disabled until the owner separately authorizes a bounded pilot or public activation.
- Budget migration is already applied at Drizzle ledger 99. Do not replay SQL. No frontend publish or other function deployment was reported.

## 2026-12-17 — Homepage Edge deployed, JWT correction pending

- Lovable deployed `homepage-intelligence` from source matching main `ce72bb84b50a8fb317e8696bb0a31657f01d92d5`. The disabled gate returned 503, including for missing and invalid bearer tokens. Gateway JWT enforcement is off.
- The source correction adds the function's `verify_jwt = true` config. After authorized merge, synchronize this config to managed source, redeploy only the function, and test missing and invalid JWT rejection. Keep AI disabled.
- Budget migration already applied and verified at ledger 99. Do not replay it. No frontend was published. The platform did not expose a deployment version.

## 2026-12-17 — Homepage Edge bundle correction

- Lovable applied the budget migration once, recorded Drizzle ledger 99 and passed all nine read-only postflight checks. The managed source commit was `7cff5a79136b47894bb3cb2a6ee57b140b348eb2`. No frontend was published.
- Edge bundling failed on the cross-function chat import. Merge the source correction with authorization, then deploy only `homepage-intelligence` from main through Lovable and verify its version and JWT enforcement. Keep AI gates off. Do not reapply SQL.

## 2026-12-17 — Homepage AI rollout preparation

- Main merged PR #342 at `eba9788836b0ffc8e9756b16c1d144038f38cfed`; Vercel reported success. The owner supplied a live layout screenshot.
- Review the source-only rollout follow-up and `docs/release/homepage-ai-controlled-rollout-v1.md`. It adds explicit pilot/public modes, a server-side pilot allowlist, and a read-only postflight SQL check.
- Local verification passed the isolated PostgreSQL quota/postflight runner, 9 Deno tests and Edge typecheck via a local mirror of pinned upstream dependencies.
- No production operations were performed. Separate authorization is required for managed migration/Edge deployment and for a bounded pilot or public activation. Client and server gates remain off. SEC remains paused.

## 2026-12-17 — Homepage integration review

- Owner approved the current visual direction for integration and expects continued layout tuning. Review the homepage PR against main. Adjust the scoped `--hp-gap`, `--hp-card-padding`, `--hp-rail-width`, `--hp-page-max-width`, `--hp-page-padding` and `--hp-mobile-page-padding` tokens for future tuning.
- The CSS change preserves existing values. Local acceptance for the preceding implementation passed build, typecheck, focused tests, isolated PostgreSQL checks and mocked browser smoke checks. AI is disabled and no production backend rollout is authorized.

## 2026-12-16 — Homepage Phase B acceptance handoff

- Continue on `cursor/homepage-intelligence-phase-a-20261216`. Local acceptance corrected a TypeScript history-role inference error, an obsolete calendar test expectation, and the Edge client type.
- Passed: Vite build, project typecheck, 17 focused Vitest tests, 8 Deno policy/evidence tests, migration order, integrity and 5 integrity tests. Isolated PostgreSQL acceptance passed ACL and concurrent quota checks via `node scripts/supabase/homepage-ai-budget-pg-test.mjs`.
- Browser smoke checks used intercepted fixtures on desktop/mobile. A synthetic Pro session verified heatmap preview, Spanish switching, plan selection and chart navigation. Production auth and provider calls remain unverified.
- Edge typecheck passed against the pinned esm.sh dependency graph via a local HTTP mirror of upstream responses. Direct Deno network access is blocked. GitHub reports Vercel preview success for 73393a66. The preview redirects unauthenticated visitors to Vercel sign-in. No GitHub Actions run was reported for this commit.
- No production changes. The client and server AI gates remain off, the budget migration is unapplied and SEC ingestion remains paused. Review branch CI before any separately authorized merge or rollout.

## 2026-12-16 — Homepage intelligence Phase B handoff

- Continue on `cursor/homepage-intelligence-phase-a-20261216`, based on `79029b817ba27a19d51af17cf22679cebb2aeaf3`. Source-only work includes the homepage UI actions, isolated Edge handler, prepared budget migration and tests. No merge, deployment, migration execution or activation occurred.
- Local verification used Node's TypeScript stripping to run the policy and evidence tests plus filing-selection assertions. Full Vite build, TypeScript project checks, Deno runtime tests and pgTAP/database concurrency checks remain unverified in this environment.
- Run `npm run typecheck`, `npm run test -- src/lib/homepage/__tests__/homepage-filing-selection.test.ts src/components/home/v21/homepage-phase-a.test.ts`, `npm run build`, and `deno test supabase/functions/homepage-intelligence/*_test.ts` in the project environment. Run the prepared pgTAP test only in an isolated database with the migration applied.
- Before any separately authorized rollout, validate role permissions and concurrent quota reservations, signed-in plan states, source links, Spanish/mobile rendering and error states. The frontend constant and server `HOMEPAGE_AI_ENABLED` gate remain off. SEC recovery stays paused.

## 2026-12-16 — Homepage intelligence Phase A handoff

- Work on `cursor/homepage-intelligence-phase-a-20261216`. The frontend draft was ported to GitHub main `196dd91b1ddfd2fd513a5835c600d044cc0f9c8a`; Lovable draft commit `e284ab4d1d4c7c60831b74d68afcd2022fc6e047`. No merge, deployment, migration or production activation was performed.
- Lovable reported build and type check passing, integrity clean and 29 focused tests passing. One existing calendar outbound test failed. These results are from the draft environment; run branch CI independently.
- Phase B remains: connect a verified filings/announcements feed, source-backed AI explanations and follow-ups, and enforce server-side entitlement, rate and cost controls before any homepage AI activation. Keep delayed market data.
- Check signed-in Pro/Unlimited states, Spanish rendering and a dense heatmap in acceptance. The draft could only visually exercise a small dataset. Verify chart navigation and the calendar test discrepancy.

## 2026-12-15 — Stocksist GA4 property

- Created Google Analytics account Stocksist and web property/stream Stocksist Web for https://stocksist.com. Measurement ID `G-R6SRCT2JB0`. GTM `GTM-MZP5DFWF` version 2 reports live with the Google tag and `signup_complete` and successful `newsletter_subscribe` event tags scoped to `stocksist.com`. The previous ID was `G-BK613PL2H1`.
- GTM controls loading through `index.html`; the public source constant is aligned to the new stream. Live event receipt and conversion delivery in GA4 remain unverified. Do not fabricate conversions. Newsletter delivery gates are unchanged.

## 2026-12-15 — R03 welcome-only activation preparation

- R03 welcome-only activation is prepared in source. Set `NEWSLETTER_SEND_DOMAIN=send.stocksist.com`, confirm the domain-restricted `RESEND_API_KEY`, and enable `NEWSLETTER_WELCOME_ENABLED=1` only after deploying newsletter-welcome. Keep bulk delivery and admin notifications disabled. Verify with a consenting test signup after activation. GA4 ownership and GTM publication are recorded in the Stocksist GA4 checkpoint. No production changes from this source batch.

﻿# Session handoff — December 15, 2026 (R02-SYNC)

PR #336 merged at b7c04a40551cc28611721b9eb5472c7a0432e8c8. Managed evidence 912858482223af27fbbb1b7cae62b147719c4021 records nine Edge deployments from 8107fdf48e44d978644e87a721314784a8b048f7. Runtime bundle bytes were unavailable. Ledger 98, revision 15, jobs 50 and 52 unchanged. Original window 39/39, extended recovery 42/49 through the Dec 13 target. Dec 7–13 remain outstanding. Ingestion stays paused and unreconciled. Catalyst sec-latest-filings.enabled = false. Job 50 attempted zero sources. SEC access restoration remains unverified.

Owner direction on Dec 15 is to finish the site before returning to SEC. Preserve containment and the stale coverage warning. No probes or checkpoint edits. Continue only outstanding R03 delivery and consent, R05 non-SEC sources and R06 provider readiness. Reserve authenticated checks and security for one final R02 pass. No acceptance verdict yet. The Dec 15 workstation report closes R04 recovery. Run #19 was conservatively retired at journal sequence 2 on Dec 2. Keep the DTCX halt and Run #20 suspension.

R02-SYNC registers the 59 reviewed R12 paths only. No integration push or production operation.

---

# Session handoff — December 13, 2026 (ISS-076 security attribution conflict)

**Status:** Canonical `main` **`e96f8df527201af12d82d3381652b0c8b3f0364a`**. Production ledger **97** (`20261213170000` applied). Recovery **7/39**, SEC Catalyst rows **3,070**, private issuer evidence **2,165**, insertion ledger **1,924**, cumulative recovery insertions **2,616**, next **2026-11-02**, revision **15**, **82** anchors, paused, job **52** unchanged, R08 unapplied. November 2 dry run blocked on one false `NO_ELIGIBLE_TICKER` (CIK `0001696558`, accession `0001213900-26-114920`); evidence `docs/release/r12-group2-nov02-blocked/` @ **`09ea5c53`** (integration).
**Engineering (ISS-076 PR #335):** Head **`d1e49bcccdd80a4ddbd3d02d64994f9131a55e0f`**. Migration `20261213180000` drops legacy identity CHECK before backfill; H.3 seeds populated legacy rows. Exchange-qualified security evidence only; CIK-scoped issuer identity; forward migration **`20261213180000` only** (ledger **98**). Do **not** reapply `20261213170000`.
**Next:** Merge ISS-076 PR when approved. Lovable applies only `20261213180000`, deploys both SEC functions, then fresh November 2 dry run. No merge/deploy/recovery from Cursor.

---

# Session handoff — December 13, 2026 (ISS-075 issuer-level SEC evidence)

**Status:** `main` is **`e96f8df527201af12d82d3381652b0c8b3f0364a`** after PR **#334**. Ledger **96**. Recovery remains **2/39**, cumulative Catalyst insertions **692**, stored SEC Catalyst filings **1,146**, recovery insertion ledger **0**, next partition **2026-10-28**, revision **15**, **82** historical anchors, unreconciled, ingestion paused. Group 1 stopped before any October 28 write (`docs/release/r12-group1-oct28-blocked/`). October 27 snapshots on integration branch; overlay registration stays an R02 item.
**Engineering:** Issuer-only filings (`ISSUER_LEVEL_MULTI_TICKER`, `AMBIGUOUS_MULTI_CLASS`, and after ISS-076 `NO_ELIGIBLE_TICKER` for verified issuer + conflicting exchange evidence) persist in private `sec_edgar_issuer_filing_evidence`. Invalid universes and `NO_USABLE_TICKER` still fail closed. Forward migrations `20261213170000` and `20261213180000` are **unapplied** until Lovable runs them. October 26 and October 27 are not replayed.
**Next:** After ISS-076 merge, Lovable applies both forward migrations, then deploys `recover-sec-edgar-gap` and `sync-sec-edgar-filings` together.

---

# Session handoff — December 13, 2026 (R12 operational closeout) — superseded by ISS-075

PR **#333** later merged and deployed. Ledger is **96**. The migration fingerprint below is the committed blob, not the earlier CRLF hash.

**Status:** Production is `main` **`b096f9a63d3d4c79b8b581143cde3f6005fdf358`**. Ledger **95**. R12 migration applied. Recovery **2/39**, cumulative insertions **692**, stored filings **1,146**, next partition **2026-10-28**, revision **15**, **82** historical anchors, unreconciled, ingestion paused, consecutive failures **4**, job **52** unchanged. Lovable evidence **`634a423fd5eae89e99b60b508dd5b34d0cc6b129`** (Gates A–D) and **`5a6e083ef77710bf6d877062b0266bdbed49bd25`** (Gates E–F). October 27 write matched the dry run at **2,551 ms** (468 inserted, 5,071 parsed). ISS-052 source and runtime are closed. Do not replay October 26 or October 27.
**Engineering:** This branch adds `20261213140000_r12_recovery_accounting_and_resume_v1.sql` (committed-byte SHA-256 `ae6a3c48632d2731ab6e7927c9bcd92d0ccc4f5c5550552190cab186fb5a8dee`, 19,032 bytes, blob `fc663a29b728a228dc7f21eb17d280f1a6f242b3`) without editing the applied R12 migration. A recovery insertion ledger distinguishes pre-existing rows from recovery inserts. A new partition outcome separates this invocation, earlier recovery insertions, and rows present before recovery. `recovery_acceptance` stays on the reconciled revision, and resume validation must match the current checkpoint revision and the current `ingestion_paused_at`. An invalid ticker map cannot classify CIKs as out of scope. That migration was later applied as ledger **96**.
**Next:** Review the closeout PR. Do not merge from Cursor. After approval, Lovable applies only `20261213140000`, then deploys `recover-sec-edgar-gap` and `sync-sec-edgar-filings`, and does not run a partition between those steps. Continuation starts at **2026-10-28** in groups of at most **5** partitions, one worker, and stops on the first provider or database error. Do not resume, extend coverage, reconcile, or start R02.

---

# Session handoff — December 12, 2026 (R12 release-blocker corrections)

**Status:** PR **#332** corrections implemented at **`3600b141e9738bc188262e8edbd4effd199fb003`**. This continuity note is the following commit on the same branch. `main` remains **`2375d2a1`**. Ledger **94**. Checkpoint revision **15** / **1/39** / next **2026-10-27** / **224** insertions / **82** historical anchors **unchanged**. No production writes. Migration `20261212220000` **unapplied**. Committed-byte SHA-256 **`0a99a405e089af018380d06f0b02cebae9be4c75ee39300fdaf1ec340f6ed631`**.
**Engineering:** Edge reconcile uses `p_observed_at` and SQL writes `anchor_observed_at`. Calendar `no_index` commits through the partition RPC. Historical anchor lists are recomputed and the original requirements stay. Bridge persistence is read back. Filing inserts are lease-fenced. The finalized-date ceiling is enforced in SQL. H.3 loads reviewed `tslib@2.8.1` (`ebce3cd5…`) through the Deno import map.
**Next:** Confirm CI on **#332**, including H.3. Do not apply SQL, deploy Edge, call resume, or start R02.

---

# Session handoff — December 12, 2026 (R12 SEC recovery closeout) — superseded

**Status:** PR **#332** closeout @ **`597a83b70e83b4ee9b909fa5766c9a2f6f70a31a`**. `main` remains **`2375d2a1`**. Ledger **94**. Checkpoint revision **15** / **1/39** / next **2026-10-27** **unchanged**. No production writes. Migration SHA-256 **`a3b232f4f64488063232b2839051c83bcc5c6ad15c17b658eba982b0dbc57a25`**.
**Engineering:** Coverage extension is a dedicated paused, lease-checked RPC. Generic persistence cannot move coverage, anchors, revision, or completed outcomes. Fresh-feed bridge walks at most 20 Latest Filings pages and blocks reconciliation until every eligible filing before the recovered boundary is persisted. Partition completion is lease-fenced and idempotent. Reconciliation is atomic and evidence-bound. Resume requires a recorded independent dry-run validation for the reconciled revision. Migration `20261212220000` remains **unapplied**.
**Next:** Review CI on **#332**. Do not apply SQL, deploy Edge, or call resume. Do not start R02.

---

# Session handoff — December 12, 2026 (ISS-071 complete + Edge type-check PR) — superseded

**Status:** PR **#331** merged @ **`2375d2a1`**.

---

**Status:** **ISS-071 COMPLETE** — ledger **94**; migration `20261212210000` applied **2026-12-12 21:48:55 UTC** (SHA-256 `769d30d2…`); Lovable **`6c8a0f68`**, **`fdf91066`**. R10 activation ledger **93** unchanged in record (`30098cf2`). `main` @ **`bcbd8302`** (**#330** merged). R08 payment **unapplied**.
**Engineering:** Five-file Edge **type-check reconciliation** PR pending (cherry-pick from integration `8e46441f`); **no** Edge redeploy from that PR. **66/213** anon write grants on other tables — R02 acceptance only; no blanket ACL work.
**Next:** Merge type-check PR; **Vercel** for #330 SPA if not yet deployed.

---

# Session handoff — December 12, 2026 (R10 targeted production stabilization) — superseded

**Status:** Merged **#330** @ **`bcbd8302`**.

---

# Session handoff — December 12, 2026 (R10 — Lovable preflight ACL fix) — superseded by activation

**Status:** **PR #329** merged; ACL-corrected migration applied per activation record above.

---

# Session handoff — December 12, 2026 (R10 — community, alerts & media, PR #328 merged)

**Status:** Engineering on `main` (R10). Production migration **unapplied** pending ACL correction above.

---

# Session handoff — December 12, 2026 (R09 — merged PR #327)

**Status:** **Merged** to `main` @ **`f40099dc4c1caa791f637245f19992cbc8c48ae3`** (approved head **`3e04bd9270b0e85755e5116ac74bace45bd704b9`**). Vercel production check **SUCCESS**. Broker engineering readiness; live provider OFF.

---

# Session handoff — December 12, 2026 (R09 — broker connectivity & execution safety, PR pending) — superseded

**Status:** PR **#327** on `cursor/r09-broker-integration` @ **`25c4fcab`** off merged R08 **`716f666c`** — read-only broker contracts, Journal broker import path, execution safety (simulation gate, lifecycle events, paper validation, risk binding). **No live broker**, **no credentials**, **no SQL apply** (ledger **92**), **no Edge/Fly/cron**.
**Tests:** Vitest R09 targeted **18** (broker-connectivity **5**, broker-import **3**, execution-router + paper + safety **10**); `npm run typecheck` + `npm run build` pass.
**Activation blocked:** broker provider unset; `BrokerConnectionService` fail-closed; credential store unconfigured; AI Trader **OFF**; `DEFAULT_EXECUTION_MODE` **observe**.
**Next:** Owner selects broker + compliance; configure server credential store; separate authorization for execution; optional future migrations/RPCs if provider mapping requires.

---

# Session handoff — December 12, 2026 (R08 — merged PR #326)

**Status:** **Merged** to `main` @ **`716f666c396c36dbb0d5953b524317db0036872f`** (approved engineering head **`0f1c390b66b078dc1254bb67cc7b8a5696728619`**). Vercel production check **SUCCESS**. Migration `20261211210000_payment_provider_events_r08.sql` **unapplied**; ledger **92**; commercial/payment flags **OFF**.

---

# Session handoff — December 12, 2026 (R08 — DB & payment lifecycle completion, PR #326) — superseded by merge above

**Status:** Superseded — see merged R08 entry.
**Tests:** Deno commercial **35**; Vitest commercial **7**; `npm run test:payment-r08-pg`; typecheck + build pass.

---

# Session handoff — December 11, 2026 (R08 — payment integrity corrections, PR #326)

**Status:** Superseded by DB/lifecycle pass above (same PR #326).
**Owner policy still open:** trialing / past_due / grace entitlement; unlimited SKU activation; processor choice at go-live.
**Activation blocked:** `payments === null`; `VITE_SELF_SERVICE_BILLING_ENABLED` / `SELF_SERVICE_BILLING_ENABLED` / `PAYMENT_OWNER_AUTHORIZED` / `PAYMENT_WEBHOOK_ENABLED` off.

---

# Session handoff — December 11, 2026 (R08 — commercial platform & monetization)

**Status:** Superseded by integrity pass above (same PR #326).

---

# Session handoff — December 11, 2026 (R07 — real-time & 23×5 overnight)

**Status:** **Merged** PR **#325** @ `0acd2d17`. Fly Radar **v53** deployed; Edge `841ebe77`. Pipeline flags **false**; delayed feed unchanged.
**Rollback:** v52 `deployment-01M9BT6RYNTHGG83QNRR859TT5`.
**Activation:** `docs/release/r07-managed-production-activation.md`.

---

# R04–R06 follow-up — December 15, 2026

R04 recovery closed per the owner-supplied workstation report. Journal sequence 2 matches the live checkpoint. Do not restore, reinitialize or retire Run #19 again. Keep incomplete_terminal_evidence at DTCX. Clearing the halt and authorizing Run #20 require separate decisions. For R05 see ISS-068 through ISS-070. After authorization, ISS-070 targets sync-economic-calendar. ISS-068/069 target sync-catalyst-news and sync-catalyst-company-events. Keep alternative registry rows disabled pending approval and source access verification. Keep job 53 intact. R06 runtime verification remains part of final R02.

# Session handoff — December 11, 2026 (R06 — consolidated AI reliability & accuracy)

**Status:** **Merged** PR **#324** @ `6d9ae3d4`. Lovable R06 deploy evidence **`9a0f9088`** (four Edge functions). Catalyst attribution + `AI_ENTITLEMENT_ERROR`; official IR requires `ISSUER_APEX_HOST`.
**Carry-forward:** R04 recovery closed per Dec 15 workstation report; R05 **partially activated**; R05 evidence **`8e64d24b`**; **36** jobs; ISS-068/069/070; MCP undeployed.
**Tests (R06):** Vitest ai-analyst **87** passed; Deno chat/watchlist/brief/catalyst/failure **pass** (use `deno test --allow-read` where tests read function source); `npm run typecheck` + `npm run build` pass.
**ISS-015 / ISS-007:** Source closure changes require Lovable Edge redeploy (`chat` mandatory; see PR body closure table). Authenticated AI acceptance remains **R02** after provider funding restored.
**Owner blockers:** Anthropic account balance / API suspension (Dec 11); fund provider before paid generation acceptance. Vercel SPA deploy after merge for client catalyst attribution fixes.

---

# Session handoff — December 11, 2026 (R03 — GTM bootstrap correction)

**Status:** Merged PR **#323** @ `d3ad841` — restores standard GTM head snippet (`GTM-MZP5DFWF`). **Deploy:** Vercel from GitHub `main` after merge — not Lovable publish.
**Continuity synced:** PR **#322** @ `8f002d1f`; integration **`20f3d19`** / workflow **`48675925102`**; Lovable **`9cd2f863`**; ISS-058 MCP undeploy; R01 complete; security impact UNVERIFIED.
**Dec 15 update:** Search Console had zero submitted sitemaps for stocksist.com. GTM-MZP5DFWF showed no tags. Confirm a Stocksist GA4 destination before configuration. Reserve conversion testing for R02. The newsletter operators must use the updated handlers before any preview. Delivery stays off. The Dec 14 Anthropic receipt proves a credit purchase only. R06 authenticated acceptance remains outstanding.

---

# Session handoff — December 10, 2026 (Closeout Assignment 3 — final production acceptance)

**Status:** Closeout complete in Cursor. Report `docs/release/closeout-assignment-3-final-production-acceptance-report.md`. **Development freeze** on approved core roadmap @ `8f002d1f` (PR **#322**).
**Production evidence imported:** Closeout 1 `516c354c`, Closeout 2 campaign `0cf6c5fb` (+ `closeout-assignment-2-evidence/`). Canonical continuity updated; **no** reverse-merge from Lovable integration.
**Launch verdict:** **CONDITIONAL GO** — authenticated UI checklist, ISS-064, GSC/GA4, scanner natural-session matrix, security disposition, superseded PR closure remain owner-dependent.
**Catalyst:** Campaign **PASS** (250 eval, 0 writes); cursor `2026-10-06T17:45:03.831217+00:00` / `d0a51705-c118-4824-968a-b8c383bdf669`; **park** backlog until SEC policy.
**Next:** Owner executes `closeout-assignment-3-authenticated-acceptance-checklist.md`; merge closeout PR when approved; launch decision.

---

# Session handoff — December 10, 2026 (Closeout Assignment 2 — authorized Catalyst campaign) — executed

**Status:** PASS @ Lovable **`0cf6c5fb`**. Ten pages / 250 evaluations; 0 promotions, 0 writes (all `sec_frozen`). Report `docs/release/closeout-assignment-2-catalyst-activation-report.md`.
**Smoke:** `sync-catalyst-news` / `sync-catalyst-company-events` auth checks only — not ingestion acceptance.

---

# Session handoff — December 10, 2026 (Closeout Assignment 1 — managed production release) — executed

**Status:** PARTIAL PASS @ **`516c354c`**. Four Edge functions @ `d976c7ca`; INTU public row removed (1 row). Report `closeout-assignment-1-managed-production-release-report.md`.

---

# Session handoff — December 9, 2026 (Assignment 1 — operations runtime reliability) — merged

**Status:** PR **#320** merged as `3c9b99d0f866c55a762e41a923de96bcc6380ec5`. OPS-01/02/03 source on `main`. December 8 scanner `provider_as_of` limitation preserved — do not re-investigate.

---

# Session handoff — December 8, 2026 (ISS-067 residual public-write confirmation)

**Status (historical):** PR **#319** merged as `23ab00da`; three publisher functions deployed. Public writes gated off until owner trials.

---

# Session handoff — December 8, 2026 (Batch 3.4 — ISS-067 catalyst distribution correction)

**Status (historical):** PR **#318** merged. Read-only backlog acceptance; distribution source on `main`.

---

*(Older handoffs preserved below in repository history.)*
---

# Session handoff — December 8, 2026 (ISS-067 residual public-write confirmation)

**Status (historical, pre-merge):** PR **#319** https://github.com/Holagpt-ai/hedgefun-insights/pull/319 later merged as `23ab00da` and was deployed. See the December 9 handoff.
**Scope:** confirmed, failed, and uncertain public upserts. The backlog cursor stops at the first unresolved candidate. **No production write, deploy, SQL, or gate change.**  
**Batch 3.4 evidence:** `d62efa785de042236b0f4e4a3d155d6abe79e61a` (`docs/release/batch-3.4-catalyst-distribution-production-deployment-report.md`). Read-only acceptance passed. Public writes stay off.  
**Affected Edge scope after merge, Lovable only:** `sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`. Do not deploy `sync-catalyst-sec` or resume SEC recovery.

---

# Session handoff — December 8, 2026 (Batch 3.4 — ISS-067 catalyst distribution correction)

**Status:** PR **#318** merged and deployed. Read-only backlog acceptance passed. Public writes were not authorized.  
**Initial correction:** `dc537557a0ef5187de58642a36ce79d570c7f76b`. Execution-defect fix is the later commit on this branch.  
**Base `main`:** `07244f4d810c4b174d0d8a5a54b8f4b7862d2b02`.  
**Findings commit:** `3a60f4d5c7ed33c910fd44a2a1a69dacdbcb2eee` (`docs/release/batch-3.3-controlled-feature-activation-report.md`).  
**Scope:** evidence-based SEC freeze, dry-run/write dedupe parity, bounded backlog. Backlog continuation stops on a blocking distribution failure. Dedupe lookups finish before upserts. Production later deployed the three publisher functions and passed read-only acceptance. Public writes were not turned on.  
**Deploy manifest (after merge, Lovable only):** `docs/release/batch-3.4-iss067-edge-deploy-manifest.md` — `sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`, `sync-catalyst-sec` (SEC recovery stays frozen).

**Reconciled production evidence (not re-executed here):**
- PR **#317** merged; SQL ledger **92**; **ISS-066** contained (`batch-3.2c-newsletter-containment-production-report.md` @ `3a60f4d5`).
- Batch 3.2 eight Edge deploys (`batch-3.2-production-edge-deployment-report.md`).
- Fly Radar **v52** from `f4d3c4e1`; rollback **v51** (`batch-3.2b-fly-radar-worker-rollout-report.md`).
- Historical derived processing complete; source ingestion parked (Batch 2 reports imported from `3a60f4d5`).
- Batch 3.3: nothing activated; 23 non-SEC projections were a snapshot, not an acceptance quota.

**ISS-066 preserved:** visitor INSERT on `newsletter_subscribers` stays revoked (ledger **92**). Signup remains `newsletter-welcome` / `newsletter-manage`. Dispatch gates stay off.

---

# Session handoff — December 8, 2026 (Batch 3.1 — production activation corrections)

**Status:** PR **#316** merged. Fly worker later **v52** (rollback **v51**).  
**Scope:** ISS-060–065 source fixes from Lovable Batch 3 report @ **`8d0f8472`** (`docs/release/batch-3-production-feature-activation-report.md`). PR review fixes: ISS-062 dry-run readiness projection + persist gate; ISS-064 per-row movers freshness; ISS-065 catalog unavailable vs unknown_confirmed.  
**Head SHA:** `e3e7d5b5d50683b58f4cd6dda2db659d0d9c2806` (review fixes `e6ac2f9198764d6f3a850d888775bb848597ece3`; prior `4afde42a5044c8748442d5d1fcc5251255b38889`).  
**Production:** unchanged — no SQL, Edge, Fly, secrets, gates, email, or ingestion.  
**Checks:** movers/middleware SEO Vitest; catalyst post-collector + readiness Deno; `npm run typecheck` + `build` + `integrity`.  
**Deploy manifest:** `docs/release/batch-3.1-production-deploy-manifest.md` (Edge includes **`sitemap`** + account/newsletter + catalyst collectors; Fly worker; Vercel middleware).  
**Next:** owner Lovable/Vercel/Fly deploy after merge; replace Resend key + newsletter operator secret; catalyst dry run; Penny flag after one RTH evidence session.

**Batch 2C (same day):** The store was unavailable on that host. Superseded by the Dec 15 workstation confirmation. Run **#20** remains unauthorized.

**Batch 2 derived (Lovable `009e2238`):** complete — do not rerun processors.

---

# Session handoff — December 8, 2026 (Batch 1 — infrastructure, security & performance completion)

**Status:** PR **`cursor/final-infrastructure-performance-completion`** (merged).  
**Scope:** Lovable forward-sync continuity policy (**ISS-040**), Unified Release provenance (**ISS-039**), Vercel middleware entrypoint (**ISS-018**), bundle/code-splitting, MCP disposition doc (**ISS-058** owner action unchanged).  
**Production:** unchanged — ledger **91**; bridge **v327**; scanner **v553**; Fly **v51**; **`mcp`** deploy/disable still owner-only.  
**Checks:** `test:lovable-sync`, `test:release-control`, `typecheck`, `build`, `integrity`, focused Vitest regressions.  
**Next approved roadmap phase:** Historical data completion (Batch 2) — **not started** in this assignment.

---

# Session handoff — December 6, 2026 (FINAL-07.5 — Fly scanner worker deployed)

**Status:** Fly **`stocksist-radar-v22-worker` v51** deployed from **`db14c713`** (FINAL-07.5). Attestation: `final-07-5-fly-scanner-worker-deployment-report.md`.  
**Production:** ledger **91**; bridge **v327**; scanner Edge **v553**; **`PENNY_CONTINUATION_PUBLISH_ENABLED` off** (no secret changes).  
**Rollback:** **v50** `deployment-01M7QXBMQERTR1FCQZVCT4V00M`.  
**Pending:** natural market-session Fly acceptance; MCP (**ISS-058**); incident log investigation.  
**No further deploys from this batch.**

---

# Session handoff — December 6, 2026 (FINAL-07.4 — canonical security closeout) — **merged PR #313 @ `db14c713`**

---

# Session handoff — December 5, 2026 (FINAL-07.1 — production corrective PR merged @ `044d9332`)

**Status:** **PR #312** `cursor/final-07-production-corrections` @ **`481b474f`** — Radar bridge Edge packaging fix + canonical ledger **89** SQL + RPC ACL tests + incident/classification docs. **Do not merge** until reviewed.  
**Production (Lovable, executed):** SQL ledger **85→89**; Edge **10/12** deployed; **`radar-worker-bridge`** blocked (bundler); **`mcp`** blocked (publish-only). Evidence: `docs/release/final-07-lovable-cloud-deployment-report.md` @ integration **`3d01c1a0`**.  
**GitHub `main`:** **`e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4`**. Integration **`3d01c1a0ec0e4fd3747197bd1234e0a1839f866e`**.  
**Remaining activation:** redeploy **`radar-worker-bridge`** after this PR; MCP owner decision; optional SQL **31600** for `behavior_profile_list_candidates_v1` when authorized.  
**No production SQL/Edge/Fly from Cursor in this batch.**

---

# Session handoff — December 5, 2026 (FINAL-07 — consolidated production release prep)

**Status:** Development **FINAL-03 → FINAL-06 merged** on GitHub **`main`** @ **`e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4`**. Lovable partial activation — see deployment report + FINAL-07.1 PR.  
**FINAL-07:** Release intent in `docs/release/final-07-consolidated-production-release-v1.md`.  
**Vercel Production:** deploy **`8314318720`** @ `e60ef2ca`.  
**No further FINAL-07 git sync from Cursor unless authorized.**

---

# Session handoff — December 5, 2026 (FINAL-06 — advanced market intelligence) — **merged @ `e60ef2ca`**

**Status:** PR **#311** **merged**. Penny producer, catalyst distribution wiring, Dockerfile penny-evidence `COPY`. **PRODUCTION ACTIVATION PENDING** per `final-06-advanced-market-intelligence-v1.md` + FINAL-07 consolidated manifest.  
**No production SQL, Edge deploy, Penny enablement, ISS-006 production writes from Cursor.**

---

# Session handoff — December 5, 2026 (FINAL-05 — account, newsletter & public platform) — **merged @ `73498b03`**

**Status:** PR **#310** **merged**. **PRODUCTION ACTIVATION PENDING** (FINAL-07 SQL/Edge manifest).  
**FINAL-05 (this batch):** Production newsletter runner wired to verified brief/movers/catalyst sources + shared dispatch ledger; atomic claim RPC + pagination fix; consent/unsubscribe + welcome retry; account-delete cascade-safe completion + stale processing recovery; export pagination + error surfacing; full Edge activation manifest.  
**Checks:** `npm run typecheck`, `build`, `integrity`; vitest account/newsletter/analytics/seo; `deno test` deletion-process.  
**Activation:** `docs/release/final-05-account-newsletter-public-platform-v1.md` (SQL ledger after owner **85** — not guessed).  
**No production SQL apply, Edge deploy, live email, or account deletion from Cursor.**

---

# Session handoff — December 5, 2026 (FINAL-04 — historical intelligence completion) — **merged @ `9be215e1`**

**Status:** PR **#309** merged. Post-market lifecycle execution safety landed in **`ef8313b2`**. **PRODUCTION ACTIVATION PENDING** (bridge RPC + Edge + post-market).  
**Activation:** `docs/historical-intelligence/final-04-historical-intelligence-completion-v1.md`.

---

# Session handoff — December 5, 2026 (FINAL-03 — security, data integrity & application corrections) — **merged @ `6705bd4e`**

**Status:** PR **#308** merged. zod **4.6.7**; ISS-054/053/055; economic attribution; AM Inbox formatting. **Vercel production activation** per owner evidence only.

---
# Session handoff — December 4, 2026 (Final bounded historical recomputation — bridge, Lovable environment)

**Status:** Executed 19:25–19:29 UTC under owner authorization, one sequence, editor `b0f3067d`. Equivalent TypeScript runners via `npx vite-node --config vitest.config.ts` (PowerShell not used). Caps: `FINAL_01_WRAPPER=1`, `PROFILE_BATCH_SIZE=50`, `PROFILE_MAX_BATCHES=5`, `PROFILE_MAX_SECURITIES=50`, `FORWARD_OUTCOME_BATCH_SIZE=25`, `FORWARD_OUTCOME_MAX_BATCHES=4`, `EPISODE_LINK_MAX_SECURITIES=25`. Transport: bridge. All four commands exit 0.  
**1. Preflight:** `final_01_preflight_ok`, caps matched.  
**2. Behavior profiles:** 50 processed, **0 recomputed / 0 created / 0 updated, 50 skipped (already current), 0 failed**; stop reason `max_securities`; resume cursor `0b8a9595-e5cc-4a71-82e6-c1973e7f5f57`.  
**3. Forward outcomes (first run on this path):** 4 batches, 100 securities, **35,516 outcome records generated and applied**, 1,004 skipped as existing; stopped at the batch cap; last security `1893a1aa-e37a-462b-be94-b9e02f17735b` (runner has no resume-cursor input; a rerun restarts from the first candidate and skips existing).  
**4. Episode linkage (first run on this path):** first 25 candidates considered, 8 had corporate events and were processed (17 had none); 571 episodes and 23 events examined; **11 links written**; 1,759 outside-window rejects, 0 wrong-security, 0 timestamp, 0 other.  
**Limitation:** standalone stale-profile inventory (`list-stale-behavior-profiles-prod.ts`) omitted — needs direct PostgreSQL; runner reported `inventorySkipped: bridge_transport`. `print-derived-freshness-sequence.ts` not in the authorized list, not run.  
**Not done (by directive):** no external ingestion, campaign restart, run #20, SEC, SQL migrations, deployments, audits, development. Counts above are runner-reported; no independent database verification was performed.  
**Blocker:** none. Logs: `/mnt/documents/final-historical-recompute-logs/`.  
**Next approved batch:** none.

---

# Session handoff — December 4, 2026 (Final production activation — scanner redeploy, Lovable Cloud)

**Status:** Executed 19:04–19:11 UTC under owner directive (broad audits and acceptance reviews canceled; owner inspects the website). Editor `c1a864ae` = integration `7053fd86` + platform commit `31f35844` + FINAL-02 record commit; main `91277a4b` is an ancestor; `supabase/` byte-identical to the integration.  
**Edge:** `sync-screener-data` only, **v549 → v551** (v550 served one request during rollout), source SHA-256 `d0a9b761…fc9cd` — identical to FINAL-02 (same source redeployed). Rollout landed inside the 19:05 UTC scheduled run; all requests HTTP 200; the 19:10 UTC scheduled run was served by v551 with HTTP 200. No run was forced.  
**Historical:** bounded recomputation is runnable from the Lovable environment over the Dec 2 bridge (`RADAR_BRIDGE_URL`, `RADAR_WORKER_SECRET` present; values never printed). The PowerShell wrapper cannot run here (PowerShell not installed); its steps are `npx vite-node` calls runnable in the same order with the same caps. Profile recompute proven on this path (Dec 2); forward-outcome recompute and episode linkage never run on it. **Nothing executed; writes need explicit owner authorization.** Run **#20** unauthorized.  
**Not done (by directive):** no audits, dashboard inspection, SQL, migration replay, SEC, Fly, secrets, cron, frontend publish.  
**Blocker to deployment:** none.  
**Next approved batch:** none.

---

# Session handoff — December 4, 2026 (FINAL-02 — production activation, Lovable Cloud) — **CONDITIONAL GO**

**Status:** FINAL-02 executed 18:18–18:35 UTC. Editor `31f35844` (= integration `7053fd86` + platform commit). Edge `sync-screener-data` **v547 → v549**, source SHA-256 `d0a9b761…fc9cd` (ISS-034 `session_kind_drift` guard live; **not yet exercised** at a session transition).  
**Vercel:** deployment SHA **not verified** (no access); live bundle contains react-router 7.18.7 + SEC pause notice (FINAL-01 content). Owner to confirm commit `91277a4` in Vercel.  
**New confirmed defects:** ISS-053 calendar month label (non-US time zones), ISS-054 stock page shows "$0.00 · IPO Filed" on market-data 429, ISS-055 admin overview static figures.  
**Historical:** bounded procedure runnable from Lovable via bridge (preflight OK, read-only); writes await owner authorization. Run **#20** unauthorized.  
**Preserved:** ledger 85, 1,147 profiles, 42 float observations, SEC paused (1/39), 35 cron jobs, 18 secrets.  
**Report:** `docs/release/final-02-production-completion-report.md`. **Next approved batch:** none — owner conditions in report section 8.

---
# Session handoff — December 4, 2026 (FINAL-01 — merged @ `91277a4b`)

**Status:** PR **#307** merged. See FINAL-02 production report and FINAL-03 above for current state.

---

# Session handoff — December 4, 2026 (Batch H.3.3 — SEC dedupe lookup correction, ISS-052) — **merged; deploy deferred**

**Status:** **H.3.3** merged **`main` `a019ffdc`** (PR **#306**). Lovable integration **`e9bf03e7`**. **SEC recovery deploy post-launch.**  
**Production (preserve):** activation **`dfc91e24`**; **1/39**; Oct 26 complete; **ISS-052** open until post-launch Edge redeploy.

---

# Session handoff — December 4, 2026 (Batch H.3.2 — SEC recovery completion) — **merged**

**Status:** **H.3.2** merged to **`main`** **`13b985f7`**. Float persistence **production-verified** (ledger **85**).

---

# Session handoff — December 4, 2026 (Batch H.3.1 — production activation defect corrections)

**Status:** **H.3.1 corrective PR** on **`cursor/batch-h3-1-activation-defects`** — fixes three defects after partial H.3 Lovable activation record **`54e507e3`**. **No production SQL/Edge/deploy from Cursor.**  
**GitHub `main` (base):** **`a4f4d513`** (H.3 PR **#303** merged).  
**H.3 production (owner, preserve):** SQL ledger **80–84** applied; Edge **market-data v810**, **sync-screener-data v545**, **radar-worker-bridge v320**, **sync-sec-edgar-filings v260**, **warm-symbol-free-float v1**, **recover-sec-edgar-gap v1**; Chat **v739**, Economic **v12**, Watchlist **v362**. Float cache **10** verified observations (preserve). SEC recovery **0/39** partitions, checkpoint revision **15**, ingestion paused, job **52** unchanged.  
**Ledger 81 note:** applied SQL comment used a non-ASCII dash variant vs git migration comment (`—` vs mojibake in owner record) — semantics unchanged.  
**ISS-051 OPEN.**  
**Next after H.3.1 merge:** Owner Lovable forward SQL **`20261204210000`** + redeploy **`recover-sec-edgar-gap`** (and existing H.3 edges if bundle desired); then bounded SEC recovery dry_run/write under owner control.

---

# Session handoff — December 3, 2026 (Batch H.3 — Market & Historical Intelligence) — **merged; partial prod activation**

**Status:** **H.3 merged** PR **#303** @ **`a4f4d513`**; Lovable activation **`54e507e3`** applied ledger **80–84** with three confirmed defects (SEC env, SEC holidays, float INSERT).  
**Report:** `docs/release/batch-h3-market-historical-intelligence-report.md`.

---

# Session handoff — December 3, 2026 (Batch H.2 — production activation prep) — **superseded**

**Status:** **H.2 merged** — Chat/Economic/SEC SQL per Lovable record.  
**Handoff:** `docs/release/batch-h2-production-activation-handoff-v1.md`.

---
