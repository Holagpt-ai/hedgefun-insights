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

## 2026-12-27 — LAUNCH-01 Homepage and chart loading

[PR #406](https://github.com/Holagpt-ai/hedgefun-insights/pull/406), implementation `0ed0898e2209cdb8ca2dd71fcce2cd583343db73`. The signed-out 390 px lab used locally served builds, the public backend and 4× CPU slowdown. Two baseline and candidate runs showed VBIO chart readiness at 18.9–48.2 s versus 15.0–19.5 s. Homepage filing rows appeared at 24.4–32.2 s versus 24.6–26.4 s. Homepage hero timing was slower in both runs, even with a smaller initial JavaScript payload. Production verification is pending. SEO remains deferred.

## 2026-12-27 — LAUNCH-01 Homepage hero first render

[PR #407](https://github.com/Holagpt-ai/hedgefun-insights/pull/407), implementation `0871f948fbc4638ec3a60875ce7fb6ebe288eda4`. The signed-out 390 px lab measured the hero at 2.8–3.8 s on the baseline and 2.1–2.6 s on the candidate. Filing rows took 14.8–16.1 s and 16.7 s, respectively. Initial JavaScript fell from 2.29 MB to 1.54 MB uncompressed. Production verification remains open. SEO stays deferred.

## 2026-12-27 — LAUNCH-01 signed-out stock catalyst summary

[PR #405](https://github.com/Holagpt-ai/hedgefun-insights/pull/405) at implementation `730d9ee9eaa2e5703a7e0e64292641fc9f1e73de` routes guest stock summaries through the existing public catalyst feed. In signed-out 390 px tests, production VBIO rendered its chart but the private catalyst lookup returned HTTP 401. The candidate rendered its chart and showed the no-verified-event state after four HTTP 200 public feed responses. The Catalyst workspace requires sign-in. Production verification is pending a Vercel release.

## 2026-12-27 — LAUNCH-01 Calendar load time

[PR #404](https://github.com/Holagpt-ai/hedgefun-insights/pull/404), implementation `e613addc1f7823e076058999c238de9fe17f22d7`. The Calendar now reads up to six public RPC pages in parallel across the full month and week window, with a sequential fallback for changing page boundaries. DDC deduplication still applies. Production verification is pending.

## 2026-12-26 — CAL-01 Calendar coverage and syndication

[PR #403](https://github.com/Holagpt-ai/hedgefun-insights/pull/403) removes Calendar’s 6,000-row cutoff for month and week views and groups same-wire copies of the same issuer headline. Implementation `302b334dc0e80dad7c55b18a081f05cc82d17a6b`. Production verification is pending a Vercel release.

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

PR #395 is live at `3401941f`. Its production check verified ALCO’s December 23 acceptance time at 5:21 p.m. EST, but the card showed the standard Item 5.02 heading. On ADT, quote spacing was clean and `Clark v.` stayed together, but court abbreviations still split the citation. This follow-up preserves citations inside parentheticals and displays the named officer’s resignation intent and effective date from the disclosure. Production acceptance requires the updated Vercel frontend and only the `homepage-intelligence` Edge deployment.

## 2026-12-24 — Filing timestamps and expanded disclosures

The homepage shows the reported filing or announcement time in Eastern time when available. Visible SEC rows can use the official submission header and a short excerpt from the same filing brief used by the panel. When that document is unavailable, metadata from the public record supplies the available time and topic. The six-row, seven-calendar-day homepage window still rolls forward on refresh, and dated detail links resolve independently of that window. The shared panel shows the first three disclosure points and lets readers expand additional points. Both filing extractors normalize quote spacing and keep legal citations together. This release requires only a scoped `homepage-intelligence` deploy after merge.

## 2026-12-24 — Filings & Announcements

Homepage Filings reads the public feed newest-day first, including complete-submission SEC `.txt` links, and reports freshness from verified ingestion status when `public_sec_filing_coverage_v1` is available. Homepage and Catalyst Calendar share a deep-linkable filing panel with source-grounded takeaways, the original source, suggested questions, and Ask Stocksist on the existing homepage AI limits. The panel falls back to the public source record when the filing document is unavailable. [PR #393](https://github.com/Holagpt-ai/hedgefun-insights/pull/393) records implementation `1200ca8729b3357d4f3e260694398591a9b2bd6c` and was squash-merged as `301f0080bf4ba1a146ac4dc1242ac87f7417ebf0` after CI and Vercel preview passed.

Lovable Cloud applied `20261224170000_public_sec_filing_coverage_v1.sql` (managed ledger ID 104) and deployed `homepage-intelligence` with JWT verification enabled. The public RPC returned verified coverage through December 23. Lovable recorded generated migration metadata and database types in `3eecf72f9fe642bfa93ce3ce155319a2e00d9041`. Its direct ADT 8-K smoke test returned three source-grounded bullets for Item 8.01. Recurring SEC ingestion was left at its existing active revision 16.

Live signed-out verification opened ADT filing `2083cf7f-7995-47e6-a094-e831ded40cf3` from Homepage and Catalyst Calendar. After deployment the homepage showed verified freshness and takeaways. The calendar panel retained the public-source fallback on recheck. Open follow-ups are to identify the cause of the calendar fallback and decode HTML entities displayed in takeaways.

## 2026-12-24 - SEC prevalidated checkpoint

Massive cutover bridges the completed recovery ledger by exact filing-date identities and independently compares the next finalized date with the official EDGAR daily master index. The activation RPC commits revision 16, the filing-date cursor, and the first successful Massive write in one transaction. Direct-feed anchors stay historical. Production remains paused at revision 15 pending both live gates.

The recovery worker independently re-fetches Latest Filings against the proposed anchors before bridge writes. The service-only v2 reconcile RPC advances the canonical revision and records independent validation in the same transaction. A rejected validation leaves the prior revision paused. Production remains paused at rev 15. Dec 22 Massive overlap and Dec 23 attribution passed. The recovery bridge can read up to 100 pages with a checked overlap between adjacent pages. Ordinary ingestion keeps its 20-page limit. The cutover still requires the live SEC bridge, independent prevalidation, managed migrations and writer setup, and a successful first Massive sync.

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

## 2026-12-23 — Stock chart defaults and release evidence

- Default the stock overview to Candles at the existing 1D range and carry its selected style to Full Chart.
- Record the #386 Polygon collector deployment and write-mode verification, including the remaining publication evidence.

## R05 Polygon news scheduling and public distribution

Job 55 `catalyst-intel-news` runs every 15 minutes. The first scheduled run (`33120510-6585-4761-a970-c70221ad9492`) completed on December 23 at 00:08 UTC with HTTP 200 on revision 259, 8 new raw stories and 6 new internal events. Global distribution remains off. A Polygon-specific publication gate is prepared in source. Guest publication verification remains open pending deployment and activation.

SEC recovery remains paused. `recover-sec-edgar-gap` uses a direct requester for daily indexes and ticker data. `SEC_TRANSPORT_MODE=gateway` applies to Catalyst’s separate feed. Both December 14 refusals predate diagnostic source changes, so the rejected URL, response classification and observed egress IP remain unverified. Verify the live diagnostic closure before any separately authorized request on the existing path.

## VI-09 — Stock detail first load (closed)

Middleware embeds the current deployment’s JS and CSS entry paths and requires HTML revalidation. [PR #379](https://github.com/Holagpt-ai/hedgefun-insights/pull/379) merged at `997d3d825b208f578eb60311a52f09822bb6fe05`. [Vercel production deployment](https://vercel.com/carlos-acostas-projects-0ab3595d/hedgefun-insights/8E3viNWX8TZ8SgBWmsV32yP9DADd) succeeded. On December 22, 2026, a fresh tab opened [VBIO’s stock detail](https://stocksist.com/stocks/VBIO?range=1M) directly and rendered the 1M TradeCanvas chart on the first navigation without a reload.

## 2026-12-22 — VI-08 chart viewport fit

Refit TradeCanvas when the history window changes and clarify daily, weekly and monthly bar interval labels.

## VI-07 — ETF spark card chart links (closed)

Production verified on December 22, 2026. Clicking the homepage Nasdaq 100 ETF (QQQ) spark card opened [the ETF chart section](https://stocksist.com/etf/qqq#price-chart), focused `#price-chart`, and rendered two TradeCanvas canvas layers on the first navigation.

## 2026-12-22 — VI-06 stock chart layout and controls

Fixed the stock detail chart grid width and consolidated the expanded chart controls. Stock detail and expanded charts now share URL-backed range, intraday interval, session, style and indicators. The expanded header shows the ticker and company name when available.

## Shared price chart controls

[PR #373](https://github.com/Holagpt-ai/hedgefun-insights/pull/373) at implementation commit `3074a151` adds fullscreen to the shared chart and exposes styles and indicators in stock overview, Radar detail and calendar full charts. Compact hover previews retain their existing layout. All 37 focused tests passed locally. Verify fullscreen, style switches and indicators in the deployment preview before production release.

## Stock detail one-month chart

[PR #370](https://github.com/Holagpt-ai/hedgefun-insights/pull/370) changes the 1M request to daily bars across 30 days. The previous hourly request could hit the provider's base-bar cap and return only the oldest session. The code and regression test are at `de3df4fb`. All 19 focused chart tests passed locally. Production verification is pending. Verify the 1M range after frontend deployment.

## VI-04 — TradeCanvas comparison, calendar and sparklines

Stock and ETF return comparisons, the calendar full price chart, and index and intraday sparklines use TradeCanvas. Comparison curves retain per-symbol timestamps.

## VI-03 — TradeCanvas chart default

TradeCanvas is the application default for the shared Stocksist price charts and ticker chart route. Native OHLCV hover, chart types, and studies are wired to delayed Stocksist bars.

## 2026-12-21 — R02 ACL activation and closeout

Managed migration `20261221230000` applied by itself from `ebb4a84e`, ledger 99→100. The canonical SQL SHA-256 is `6e4d7cca66f0c6702304b2760e65b4cde7cb69ffd95933c971ed8ed40553f6d9`. Independent production catalog checks found no anon or authenticated TRUNCATE grants on all 20 targets, no app-role EXECUTE on both trigger functions, three trigger bindings and all target RLS and service-role privileges retained. Job count remains 36. Welcome remains on and bulk/execute/admin stay off. No Edge deploy or email change. Lovable recorded its tracking overlay at `e3f98fa2`. R02 verdict is conditional: ACL remediation verified; 12 unexpected Edge revision increments remain unattributed and GA4 conversion delivery and separate Free-session acceptance remain unverified.

## 2026-12-21 — R02 launch acceptance and ACL remediation

Prepared a scoped R02 migration for catalog-confirmed ACLs. Isolated PostgreSQL verification passed for all 20 tables and both trigger routines, including idempotent reapply, retained service grants and normal target writes that fire existing triggers. Production application requires owner approval.

## 2026-12-21 — R03 welcome-only activation

Managed `newsletter-welcome` deployment used [PR #361](https://github.com/Holagpt-ai/hedgefun-insights/pull/361) merge `ec4d7378532da57d555e527ea7463147856de397`. Lovable verified the source import closure. Live bundle readback and a runtime version ID were unavailable. The controlled signup recorded consent and one welcome, and owner screenshots confirmed Gmail Promotions delivery at 4:52 p.m. ET. On separate owner approval, Lovable saved `NEWSLETTER_WELCOME_ENABLED=1` for future consenting signups. `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE`, and `NEWSLETTER_ADMIN_NOTIFICATION_ENABLED` stayed `0`. At 22:00:12 UTC the no-send preview returned HTTP 200 with no subscriber, provider contact, or send. The preview does not expose live flag propagation. Await a normal new signup for post-activation delivery evidence.

## 2026-12-21 — R03 welcome delivery retry protection

- Use consent-cycle provider idempotency and guard subscriber status updates against resubscription and unsubscribe races.

## 2026-12-21 — QT-01 Nautilus paper foundation (merged #358 at 03dac6af)

- Add `services/nautilus-paper-worker` (Python 3.12) with pinned `nautilus_trader==1.231.0`, deterministic delayed paper replay for Radar HOD/VWAP breakout fixtures, Strategy Lab API contracts, LGPL notice, Docker build + pytest.
- CI: `.github/workflows/qt-01-nautilus-paper-worker.yml` — passing [Actions run 50702208061](https://github.com/Holagpt-ai/hedgefun-insights/actions/runs/50702208061) @ `966f9fd4` (5 pytest, golden P&amp;L 243.1914, no registry/Fly).
- No broker, Fly deploy, migrations, or production secrets.

## 2026-12-20 — VI-02 site-wide visual intelligence (PR #357)

- Merged at `29793d06`. Site-wide Quick View, envelope Explain, chart AI panel shell (copilot off by default).

## 2026-12-20 — VI-01 unified chart platform (PR #356)

- Merged at `7b37d121`. Unified chart facade, delayed feed metadata, Quick View, envelope schema, lightweight-charts default, disabled TradeCanvas candidate.

## 2026-12-19 — Homepage AI contextual integration (PR #355)

- Merged at `29f9d4243eac4f5138826d75a5760e1e2fc1fe5c`. Centralized allowlist-checked homepage AI availability so the hero and contextual controls cannot drift.
- Replaced the disabled heatmap placeholder with the shared sourced market explanation path.
- Added optional, ledger-derived remaining-answer metadata to successful answers; unavailable ledger reads do not invent a count.
- Added bounded market-news publisher diversification with stronger-source preference.
- Production `homepage-intelligence` is deployed; allowlisted acceptance succeeded. ISS-077 closed. Public AI Analyst routing unchanged.

## 2026-12-18 — Homepage pilot authenticated client path

- Added a zero-cost authenticated eligibility probe to `homepage-intelligence`.
- The homepage enables AI only after the server confirms the signed-in user is allowed by the active rollout policy.
- Signed-out and non-allowlisted visitors remain gated. The probe performs no quota reservation, evidence load or provider request.
- Deployment and authenticated production acceptance remain pending.

## 2026-12-17 — AI model router v1

- Add opt-in DeepSeek and Qwen routes alongside Anthropic for homepage and AI Analyst requests. Preserve the chat tool continuation contract and existing plan controls.
- Add usage events, optional token-cost estimates, synthetic benchmark and rollout guidance. No production settings or deployments changed.

## 2026-12-17 — Homepage Edge deployment verified

- Lovable redeployed `homepage-intelligence` with gateway JWT verification enabled. Missing and invalid bearer requests returned 401. The disabled AI gate returned 503 for the public anon bearer.
- The budget migration remains applied at Drizzle ledger 99. AI remains disabled and no frontend was published.

## 2026-12-17 — Homepage Edge deployment

- Record the managed deployment and add explicit gateway JWT verification for `homepage-intelligence`. The gateway setting requires a redeployment to take effect. AI remains disabled.

## 2026-12-17 — Homepage Edge bundle correction

- Share model identifiers through `_shared/ai-model-ids.ts` so the homepage Edge function can bundle independently. Preserve chat policy exports.
- Record the managed budget migration and successful postflight. Edge deployment remains pending.

## 2026-12-17 — Homepage AI controlled rollout preparation

- Add explicit server rollout modes and verified-user pilot allowlisting. Add read-only postflight SQL and exercise it in the isolated PostgreSQL runner. Document activation and rollback order. No production changes.

## 2026-12-17 — Homepage layout tuning

- Centralize the homepage's primary spacing, rail width and page dimensions as scoped CSS properties while retaining the approved defaults.

## 2026-12-16 — Homepage Phase B acceptance corrections

- Preserve typed conversation roles, correct the catalyst calendar test to its actual route, and type the Edge database client explicitly.
- Add an isolated PostgreSQL acceptance runner for budget ACL and concurrent quota behavior. No production changes.

## 2026-12-16 — Homepage intelligence Phase B (branch source)

- Added contextual explain actions, public filing and announcement selection, source-linked inline answers and contextual follow-ups.
- Prepared a gated, authenticated Edge handler with server-side plan resolution, bounded requests and atomic quota reservation migration. No production activation or deployment.

## 2026-12-15 — Stocksist GA4 property

- Align the public measurement ID with the new Stocksist Web stream `G-R6SRCT2JB0`. GTM `GTM-MZP5DFWF` version 2 reports live with signup and successful newsletter tags. GA4 receipt remains unverified.

## 2026-12-15 — R03 welcome-only activation preparation

- R03 adds independently gated welcome delivery, optional admin notification, and a saved-signup acknowledgement when welcome delivery is disabled.

﻿# Changelog

## 2026-12-15 — R02-SYNC and R12 containment

- When main is already an ancestor, validate a repair candidate for main-owned continuity drift. Keep unrelated changes blocked and preserve read-only checks.
- Registered 59 exact integration evidence paths from 18 R12 directories in the forward-sync policy. Main retains ownership of continuity files and release manifests.
- PR #336 merged at b7c04a40551cc28611721b9eb5472c7a0432e8c8. Managed evidence 912858482223af27fbbb1b7cae62b147719c4021 records nine Edge deployments from 8107fdf48e44d978644e87a721314784a8b048f7. Runtime bundle bytes were unavailable. Ledger 98, revision 15, jobs 50 and 52 unchanged. Original window 39/39, extended recovery 42/49 through the Dec 13 target. Dec 7–13 remain outstanding. Ingestion stays paused and unreconciled. Catalyst sec-latest-filings.enabled = false. Job 50 attempted zero sources. SEC access restoration remains unverified.
- Earlier ISS-075 group 1 stop at 2/39 was superseded. October 27 snapshots and October 28 blocked-run evidence remain on integration.

## 2026-12-14 — R12.1 SEC provider-refusal diagnostics (engineering)

- HTTP 403 and 429 from EDGAR were returned as `PROVIDER_FORBIDDEN` or `PROVIDER_RATE_LIMITED` with the response body discarded, so the December 14 recovery stops could not be classified.
- The requester now keeps a sanitized class (`undeclared_automation`, `access_denied`, `rate_or_fair_access`, `access_denied_unclassified`, or `empty`), an optional provider reference token, and `Retry-After` seconds. Refusal bodies are read only up to a fixed byte cap. A failed body read still returns the 403 or 429 result. Gap recovery includes those fields for both the daily index and the ticker-map request. The provider page text and the User-Agent are not returned.
- No rate, identity, proxy, or endpoint change. Production stays at the December 14 stopped checkpoint until a separately authorized recovery.
- Confirmed bypass: AI Analyst document enrichment called `safeFetch` with the generic Catalyst User-Agent and could request `sec.gov`, a subdomain, or a redirect onto those hosts outside `createSecRequester`. While the December 14 provider restriction is unresolved, that path fails closed with `sec_access_deferred` and does not invent filing facts. Stored filing rows, search-result URLs, and non-SEC page fetches stay in place. The Fly SEC gateway stays inactive.

## 2026-12-13 — ISS-076 security attribution conflict (engineering)

- Treat only exchange-qualified parenthetical ticker text as verified security evidence; ignore generic parenthetical corporate text for attribution (fixes false `NO_ELIGIBLE_TICKER` on November 2 recovery dry run per managed evidence `docs/release/r12-group2-nov02-blocked/`).
- When issuer identity is valid but an exchange-qualified symbol does not match CIK listings, persist private issuer evidence with `NO_ELIGIBLE_TICKER` and record the conflicting symbol in provenance. No Catalyst fan-out and no fallback ticker.
- Forward migration `20261213180000_r12_issuer_security_attribution_conflict_v1.sql` extends issuer-evidence allowlists, backfills issuer identity to `sec:{accession}:{cik}:issuer` for joint-filer safety (drops the legacy identity CHECK before UPDATE, then validates the CIK-scoped CHECK), revokes helper EXECUTE from client roles, and records conflicting symbols in provenance. H.3 seeds ledger-97 rows in the old identity format and applies `20261213180000` against a populated `sec_edgar_issuer_filing_evidence` table. Committed Git blob **10,656** bytes, blob `949ee9932ca673bc34277e2352a5648829963d61`, SHA-256 `5decedf98ad208cc5e555ef2348a773caa85c214c7409129ec075283245d280b`. Production already has `20261213170000` (ledger **97**); apply only `20261213180000` (ledger **98**), then deploy both SEC Edge functions. Fresh November 2 dry run after deploy.

## 2026-12-13 — ISS-075 issuer-level SEC evidence (engineering)

- Keep verified issuer-level SEC filings in private `sec_edgar_issuer_filing_evidence` instead of blocking a partition when a filing has more than one candidate security. Ticker attribution is unchanged: no fan-out, no synthetic ticker, and no public Catalyst distribution.
- `ISSUER_LEVEL_MULTI_TICKER` and `AMBIGUOUS_MULTI_CLASS` count as issuer coverage only after a durable insert and read-back. `NO_USABLE_TICKER`, an invalid ticker universe, and an incomplete provider response still fail closed. Catalyst insertion baseline stays **692**. ISS-076 adjusts `NO_ELIGIBLE_TICKER` handling (see entry above).
- Correct the applied `20261213140000` fingerprint to committed bytes: size **19,032**, blob `fc663a29b728a228dc7f21eb17d280f1a6f242b3`, SHA-256 `ae6a3c48632d2731ab6e7927c9bcd92d0ccc4f5c5550552190cab186fb5a8dee`. Forward migration `20261213170000` is unapplied. Its committed-byte SHA-256 is `672ace04f64cd950e82757232f9ad0ad97ee172e2542319ac6387e5a5f66d7af` (18,056 bytes, blob `aa964e571a8826ad3d704fd319a4c94285dc2234`).
- Production remains ledger **96**, recovery **2/39**, next partition **2026-10-28**, with Group 1 stopped before any write. October 26 and October 27 are not replayed.

## 2026-12-13 — R12 operational closeout (engineering)

- Record production through October 27: ledger **95**, recovery **2/39**, **692** insertions, **1,146** filing rows, revision **15**, next **2026-10-28**. Lovable evidence `634a423fd5eae89e99b60b508dd5b34d0cc6b129` and `5a6e083ef77710bf6d877062b0266bdbed49bd25`.
- Add durable recovery insertion accounting, separate initial R12 acceptance from later resume validation, and return shared provider and issuer diagnostics. Migration `20261213140000` is unapplied. October 26 and October 27 outcomes stay unchanged. Publication timestamps for those daily-index rows stay null.
- Reject an invalid or empty ticker map before classifying issuers, bind later resume validation to the current pause episode, and persist non-overlapping terminal insertion counts from the recovery ledger. The committed-byte fingerprint of `20261213140000` is SHA-256 `ae6a3c48632d2731ab6e7927c9bcd92d0ccc4f5c5550552190cab186fb5a8dee` (19,032 bytes, blob `fc663a29b728a228dc7f21eb17d280f1a6f242b3`). A 19,552-byte hash was CRLF-normalized content.

## 2026-12-12 — R12 release-blocker corrections (engineering, `3600b141`)

- Align the reconcile RPC with `p_observed_at` / `anchor_observed_at`, commit calendar `no_index` outcomes, persist historical anchor accounting, read back bridge filings, and fence filing inserts on the recovery lease.
- Pin H.3 `tslib@2.8.1` to the reviewed lock-matching bytes. Migration `20261212220000` remains unapplied (SHA-256 `0a99a405e089af018380d06f0b02cebae9be4c75ee39300fdaf1ec340f6ed631`). Production checkpoint unchanged.

## 2026-12-12 — R12 SEC gap recovery closeout (engineering, `597a83b7`)

- Coverage endpoint changes only through `extend_sec_edgar_gap_recovery_coverage_v1`. Fresh-feed bridge evidence and lease-fenced partition commit are required before atomic reconciliation. Resume requires independent dry-run validation tied to the reconciled revision.
- Migration `20261212220000` remains unapplied. Production checkpoint unchanged (revision 15, 1/39, 224 insertions).

## 2026-12-12 — R12 SEC gap recovery integrity (engineering)

- Fail-closed recovery lookup; lease-fenced state apply; monotonic coverage extension; atomic checkpoint reconciliation RPC.
- Migration `20261212220000` not applied. Production checkpoint unchanged (revision 15, 1/39).

## 2026-12-12 — ISS-071 anon price-alert table grants (production)

- Migration `20261212210000` applied; ledger **94**; SHA-256 `769d30d2f6789e5c875207aec349a0014e9899820f10a3efdc70d3538f2bc561`.
- Lovable evidence `6c8a0f68`, `fdf91066`. Authenticated/service_role and R10 function ACLs preserved.

## 2026-12-12 — R10 production activation (Lovable `30098cf2`)

- **SQL:** `20261212153000` applied; ledger **93**; SHA-256 `ddfe9ec4040d6694e1837d8f28fa88ebcd5a98c6ad0a6eeb510bdd1fcd3a604d`.
- **Edge:** `evaluate-user-price-alerts`, `account-delete`, `community-waitlist-enroll`, `community-waitlist-withdraw`.
- **State:** Community UI off; fail-closed evaluator not deployed; R08 payment migration still unapplied.

## 2026-12-12 — R10 targeted production stabilization (PR #330 @ `3122c21c`)

- **PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/330

- **ISS-053:** `buildMonthGrid` uses `getUTCDate()` for displayed day; timezone regression tests.
- **Bootstrap:** `safeBrowserStorage` + `resolveSupabaseAuthStorage`; theme/language providers hardened.
- **ISS-071:** Migration file on `main`; production apply recorded separately (ledger **94**).

## 2026-12-12 — R10 Lovable preflight ACL correction (PR #329 merged)

- **PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/329

- **Migration:** Explicit `REVOKE` from `PUBLIC`, `anon`, `authenticated` on privileged alert RPCs, patch helpers, and trigger guard functions; `service_role` EXECUTE retained.
- **Tests:** Lovable `ALTER DEFAULT PRIVILEGES` simulation in `test:price-alert-r10-pg`; post-migration privilege check SQL; rollback contract tests.
- **Ops:** `evaluate-user-price-alerts-failclosed` fallback; `r10-compatible-rollback-package-v1.md`; activation runbook updated for blocker and gates.

## 2026-12-12 — R10 alert integrity & deployment compatibility (PR #328 merged)

- **Price alerts:** Partial JSON patches preserve trusted observation fields; column-level UPDATE grants + client guards; `trigger_outcome` / `newly_triggered`; unique-index preflight RPC; embedded PG suite `test:price-alert-r10-pg`.
- **Evaluator:** Batched symbol quotes, explicit `deferred` + `completeness`; triggers only on trusted observations.
- **Community:** Auth + account-email match; `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED` default off; `community-waitlist-withdraw`; activation runbook.

## 2026-12-12 — R10 community, alerts & media foundation (engineering, PR pending)

- **Price alerts:** Observation integrity (no ref init on bad quotes, out-of-order/future guards); atomic `apply_user_price_alert_evaluation_v1`; REVOKE authenticated trigger INSERT; toast freshness uses `quote_observed_at`.
- **Community:** `community_waitlist_enrollments` + `community-waitlist-enroll` Edge; form no longer treats newsletter duplicate as Community enrollment.
- **Contracts:** Notification delivery channels (external disabled), future alert conditions, Market Pulse enrichment boundary, Community moderation domain, editorial/TV draft lifecycle.
- **Pro page:** Webinars/workshops/community labeled planned or Coming Soon.

## 2026-12-12 — R09 merged (PR #327 @ `f40099dc`)

- Broker read-only foundation and execution safety on `main`.

## 2026-12-12 — R09 broker integrity & safety corrections (PR #327)

- **Sync:** bounded adapter pages, no silent slice/drop; cursor scoped by integration + external account + resource; advance only after durable persist; confirmed import counts; oversized page rejection.
- **Normalization:** execution staging only (no fabricated closed trades/direction); trade materialization flag disabled until provider reconciliation exists.
- **Import:** row/finalize RPC handling; staging rows via start/finalize without `journal_import_row_v1` while materialization inactive.
- **Connection:** trusted session user + integration ownership; expired/revoked states fail closed.
- **Execution:** paper validation hardening; risk approval snapshot fields; unknown submission → `SYSTEM_ERROR` not rejected; fill quantity consistency.

## 2026-12-12 — R09 broker connectivity & execution safety (engineering, PR pending)

- **Read-only broker layer:** `src/lib/broker-connectivity/` — `ReadOnlyBrokerAdapter` (no submit/cancel/close/transfer), connection states, sync contract (cursor after persist), credential-store interface (unconfigured by default), fail-closed `BrokerConnectionService`, fixture adapter for tests only.
- **Journal:** `src/journal/import/broker/` — normalize historical broker executions, account-scoped identity keys, `runBrokerExecutionImport` via existing `journal_import_*` RPCs; internal disabled presentation contract in `broker-connection-presentation.ts`.
- **Execution safety:** Paper mode requires `executionSurface: "simulation"`; order lifecycle distinguishes accepted/pending vs filled; paper adapter validates qty/price/TIF, duplicate client order id, insufficient sell/close; risk decision binding prevents cross-intent reuse.
- **No** SQL migrations, **no** live broker APIs, **no** customer connect UI; AI Trader remains **OFF**.

## 2026-12-12 — R08 merged (PR #326 @ `716f666c`)

- Payment/commercial engineering merged to `main`; Vercel production check reported SUCCESS; `20261211210000_payment_provider_events_r08.sql` remains **unapplied** (ledger **92**).

## 2026-12-12 — R08 DB & payment lifecycle completion (PR #326, engineering)

- **Trusted plans:** Provider price IDs authoritative; metadata corroboration only; no `no_payment_required` grant; trialing non-grant.
- **Isolation:** `mutate_entitlement` + record-only path; failed checkout does not downgrade paid/manual Pro; ownership validation on customer/subscription.
- **SQL:** Reconciliation retry, ambiguous same-timestamp rejected (no lexical event-id tie-break), no `pro_monthly` fallback, atomic mutation subtransaction rollback.
- **Checkout:** `checkoutAttemptId` + `checkout_v1_{user}_{plan}_{attempt}` idempotency; block checkout when provider sub id on profile not canceled.
- **Tests:** `npm run test:payment-r08-pg` on embedded Postgres (integration + concurrent duplicate + ACL/TRUNCATE).

## 2026-12-11 — R08 payment integrity corrections (PR #326, engineering)

- **Fail-closed durable processing:** No production in-memory dedup; missing `payment_provider_events` / RPC / DB errors block entitlement mutation and return retryable webhook failures (non-2xx on `outcome: error`).
- **Atomic application:** `apply_payment_provider_event_v1` — row `FOR UPDATE` claim, profile lock, provider-event ordering columns, admin/unlimited preservation, stale subscription guard; service_role-only EXECUTE; RLS deny anon/authenticated.
- **Stripe normalization:** Checkout completion requires paid subscription mode + trusted price id; maps real provider statuses; unknown prices reject access; `constructEventAsync` on raw body.
- **Checkout/portal:** HTTPS allowlist for `stocksist.com`; block duplicate active checkout; customer-mapping DB errors fail closed.
- **Tests:** Deno commercial **30**; pgTAP `payment_provider_events_r08.test.sql` (post-migration); Vitest commercial **7** unchanged.

## 2026-12-11 — R08 commercial platform & monetization (engineering)

- **Provider-neutral billing:** `_shared/commercial/` — trusted plan catalog, server activation gates, checkout/portal handlers, idempotent webhook processor; Edge `commercial-checkout`, `commercial-portal`, `commercial-webhook` (legacy `stripe-*` wired to same handlers).
- **Security:** Client `planKey` only — provider price IDs from env; duplicate/out-of-order events; no entitlement grant on `payment.failed`; production billing fail-closed without `PAYMENT_OWNER_AUTHORIZED`.
- **Migration (file only):** `20261211210000_payment_provider_events_r08.sql` for webhook dedup (**not applied**).
- **Client:** `billing-client.ts`, `commercial-plans.ts`; `payments` export remains **null**; `VITE_SELF_SERVICE_BILLING_ENABLED` unchanged.

## 2026-12-11 — R07 real-time market data & 23×5 overnight (engineering)

- **Worker ↔ session:** `radar-tape-session.ts`; Fly `run.ts` / `ws.ts` use `equity-session-control` for tape expectation and overnight-quiet WebSocket policy.
- **Entitlement:** `massive-entitlement-assessment.ts` + `polygon-epoch-ms.ts` — bounded header-auth snapshot probe; observational latency only (capability dimensions stay `unknown`); sanitized probe errors; no live probes in tests.
- **Constants:** `CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE=2026-12-07`. `OVERNIGHT_SCANNER_PIPELINE_READY` remains **false**.
- **Runbook:** `docs/release/r07-managed-production-activation.md`. No Fly deploy, migrations, or production feed activation.

## 2026-12-15 — R04 checkpoint confirmed on the original workstation

- The owner supplied read-only verification of the live checkpoint and backups. Machine `827400b7394d58` exited 1 without terminal evidence after a statement timeout. Option B retired execution 19 at 2026-12-02T18:35:20Z (journal sequence 2, `execution_retired`). Executions completed 19, last reconciled 18. No pending run. The 2,500 uncertain requests remain inside 10,014 reserved. With 9,071 used, the remaining allowance is 30,915 of 50,000. Campaign halted at DTCX.

## 2026-12-15 — R05 economic and Catalyst sources (ISS-068 through ISS-070)

- Added opt-in polygon-globenewswire-news and hpe-news-calendar adapters with publisher checks, independent source identities, explicit calendar dates and fixture coverage. No new schedules or automatic failover.

- Separate future-month Fed 404s into pending_fed_months when the current ET calendar matches and both providers succeed. Keep failed fetches, current or past 404s and partial-source failures visible.
- Added fixture tests for month rollover, reversed response order, real errors and absent or mismatched current calendars. Source change only.

## 2026-12-11 — R06 consolidated AI reliability & accuracy (merged #324 @ `6d9ae3d4`)

- **Catalyst evidence:** Enrich internal catalyst rows with symbol-scoped attribution before precedence scoring (fixes false `relatedHeadline` demotion when `tickerSpecific`/`attributionClass` omitted). Official IR requires existing `ISSUER_APEX_HOST` association — not arbitrary `investor.*`/`ir.*` hostnames with title match alone. Fix `scoreCatalystRow` `.map` arity bug in candidate pool.
- **Provider taxonomy:** Classify Anthropic billing/quota `error.type` values; map HTTP **402** / billing types to client `AI_ENTITLEMENT_ERROR` in brief and watchlist structured logs (no retry policy change).
- **Preserved:** Brief session isolation, watchlist V2 containment, chat stream terminal/orchestrator behavior — no new provider, no production generation.
- **Deploy:** Lovable Edge redeploy required for changed closures (`chat`, `analyze-watchlist-tickers-v2`, `generate-daily-brief`, `get-daily-brief` per closure diff vs `d3ad841`); Vercel for SPA catalyst paths after merge. Anthropic funding required before production AI acceptance (R02).

## 2026-12-15 — R03 newsletter preview and explicit renewal

- Added operator-only preview paths in newsletter-welcome and newsletter-dispatch. Guarded authenticated legacy consent renewal against concurrent unsubscribe. Added isolated handler regressions. No subscriber migration, live messaging or activation.

## 2026-12-11 — R03 GTM bootstrap correction

- **Fix:** Restore standard Google Tag Manager head snippet for `GTM-MZP5DFWF` in `index.html` (accidentally removed May 2026 with legacy inline GA4). Does **not** re-add direct `gtag/js` GA4 to avoid duplicate tracking with GTM-managed destinations.
- **Continuity:** PR **#322** @ `8f002d1f`; Lovable integration `20f3d19`; sync run `48675925102`; evidence `9cd2f863`; **ISS-058 CLOSED** (MCP undeployed).
- **Deploy:** Vercel after merge only.

## 2026-12-11 — R01 security & infrastructure closeout (operations)

- **ISS-058:** MCP runtime removed in Lovable Cloud (404); closure digest `448d6209…` on git `main`.
- **Security:** ISS-056 / legacy twelve-RPC **contained**; unauthorized access **UNVERIFIED** (owner disposition).

## 2026-12-10 — Closeout Assignment 3 (final production acceptance & launch readiness)

- Imported Lovable evidence **`0cf6c5fb`**: `closeout-assignment-2-catalyst-activation-report.md` + `closeout-assignment-2-evidence/` (250-eval campaign PASS, 0 writes).
- Final report `closeout-assignment-3-final-production-acceptance-report.md`; authenticated checklist; continuity sync (`PROJECT_MEMORY`, `SESSION_HANDOFF`, `ISSUE_REGISTER`, `DEPLOYMENT_STATUS`).
- **Launch verdict: CONDITIONAL GO.** Development freeze on core roadmap @ `d976c7ca`. Catalyst backlog **parked** until SEC policy. No application code changes.

## 2026-12-10 — Closeout Assignment 2 (remaining activation preflight + catalyst execution)

- **Evidence import:** `closeout-assignment-1-managed-production-release-report.md` from Lovable integration **`516c354c`**; distinguishes repo closure fingerprints from Lovable submitted-source hashes.
- **Operational prep:** Bounded Catalyst distribution campaign (≤250 evaluations) with copy-ready Lovable instruction; preserved checkpoint `2026-10-02T22:25:07.483108+00:00` / `994f8c1c-67cf-40ce-93cb-bdb9d4761de7`; INTU `701edd3e…` re-evaluation rules documented (no canonical intel mutation).
- **Collectors:** `sync-catalyst-news` / `sync-catalyst-company-events` invocation contracts + non-ingestion smoke procedures (`sync-catalyst-ir` not re-verified).
- **ISS-064 / ISS-065:** Consolidated newsletter owner checklist; production SEO spot-check (`/stocks/AAPL`, `/etf/SPY` canonical **VERIFIED**, `/stocks/ZZZZQ`, sitemap index); ETF sitemap exact **SPY** `<loc>` count **UNVERIFIED** (curl exit **28** at 60 s / 180 s) — accepted limitation; **S1** GSC sitemap fetch + URL inspection (indexability ≠ sitemap occurrence count). No sitemap retries or SEO dev batch.
- **Continuity:** `PROJECT_MEMORY`, `SESSION_HANDOFF`, `ISSUE_REGISTER`, `DEPLOYMENT_STATUS` updated. **No** production campaign, credentials, or delivery executed in Cursor.

## 2026-12-10 — Closeout Assignment 1 (managed production release, Lovable)

Recorded from integration evidence **`516c354c`** (not executed in Cursor): deploy four Edge functions @ `d976c7ca`; INTU public remediation Option A; NAMM/MKZR verified; Penny structured logging and 14 handoffs; protected state preserved (ledger 92, jobs 35). PARTIAL PASS: news/events collectors unscheduled; Penny next-AM pending.

## 2026-12-09 — Final development & public platform closeout (Assignment 3, PR #321)

Single implementation package from main `3c9b99d0`. Head `6aa2a7e8` (review round 2). **Not merged. Not deployed.**

- **Catalyst earnings integrity:** `resolveDistributionEarningsDisposition` blocks schedule announcements (including INTU “to Announce … Results on …” without persisted `earnings_disposition`). Public `earnings` requires `results_reported`. Earnings schedule inference applies only to `EARNINGS` (or rows with persisted `earnings_disposition`); product launches / partnerships with generic “to announce” stay eligible. Calendar collision checks scheduled earnings dates. Remediation procedure documented; production row `intel:v1:701edd3e…` unchanged until owner action.
- **Penny delayed-feed carry:** Late-session `next_session_carry` reuses `assessPennySymbolFreshness` (`verifiedExpectedProviderDelayMs` + `dataDeliveryPolicy`, 900s + 120s slack); no global weakening of observation-age caps.
- **Penny observability:** `radar-worker-bridge` emits bounded `penny_continuation_capture` logs. Radar **market** publisher sets `next_session_carry` only after Continuation V1 late-window + category qualification (not all RTH rows).
- **Catalyst dedupe preload:** `collectIntelDistributionProspectiveDedupeKeys` aligns post-collector lookup with collision scheduled earnings dates.
- **Public platform:** Newsletter/calendar “provider-reported schedule” copy; owner checklists for newsletter (ISS-064) and Search Console sitemap (ISS-065).
- **Continuity:** Assignment 2 managed activation report imported (`f290439e`). Protected state preserved (ledger 92, Radar v52, SEC frozen).

## 2026-12-09 — Operations runtime reliability (Assignment 1, PR #320)

Source correction only. Production acceptance is not claimed.

- **OPS-03 / ISS-039:** Fly v52 attestation recorded from the December 8 rollout report (`batch-32b.fly-radar-v52.provenance.v1.001.json`, observer `manual_import`). The Operations page shows release, source SHA, digest, attestation time, and evidence source. A historical digest is the last attested deployment. Current runtime stays unverified unless a separate observation matches it.
- **OPS-01:** Extended-session provider freshness uses the selected-price clock when one is supplied. Snapshot `updated` alone is unverified, not healthy and not a confirmed failure. Previous-day, regular-session, missing, future, and closed-session rules stay in place. Scanner `provider_as_of` is unchanged because the December 8 generation did not retain `lastTrade.t` or `min.t`.
- **OPS-02:** Checkpoint age, provider-event age, receive age, and V2 publication age stay separate. An intentional pause is shown only when the worker reports `feed_stale`. A quiet feed is a possible contributor, not a confirmed cause. The 15-second worker threshold and the V2 publication window are unchanged. No Fly worker change.
- **Continuity:** PR #319 merged and deployed (`iss067-final-production-deployment-report.md` @ `6d48739e`). Ledger **92**. Radar **v52**, rollback **v51**. Historical derived processing complete. All ten activation gates disabled.
- **Deploy after approval:** Vercel. No Scanner Edge, Fly, or SQL.

## 2026-12-08 — ISS-067 residual public-write confirmation (PR #319)

Batch 3.4 production deployment and read-only acceptance passed (`docs/release/batch-3.4-catalyst-distribution-production-deployment-report.md`, evidence commit `d62efa78`). Public writes stay unauthorized.

- **Write result:** each public upsert row is `confirmed`, `failed`, or `uncertain`. Confirmation is a dedupe-key read-back. An aggregate count does not identify which rows succeeded. A blocking result stops later batches.
- **Backlog:** the continuation cursor stops at the first unresolved candidate. Confirmed counts and explicit retry ids are preserved. A later retry still dedupes a row that actually landed.
- **Deploy scope (not executed):** `sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`. `sync-catalyst-sec` and `sync-catalyst-reactions` share the module and do not receive a public write client.

## 2026-12-08 — Batch 3.4 catalyst distribution final correction (ISS-067, PR #318)

Findings: `3a60f4d5` / `docs/release/batch-3.3-controlled-feature-activation-report.md`.

- **SEC freeze by evidence provenance:** registered `SEC_FILINGS` source on any evidence row blocks readiness promotion and public projection, including financing and M&A labels and rows already marked `ready`. Missing source catalog fails closed. Existing public rows are not deleted.
- **Dry-run dedupe parity:** public `intel:v1:` and earnings-calendar keys load before evaluation; in-run keys carry across batches; duplicates are counted separately from new projections; lookup failure stops without writes. Dry run does not persist readiness.
- **Bounded backlog:** `runIntelDistributionBacklog` plus `scripts/catalyst/run-intel-distribution-backlog.ts` (default limit 25, max 100, cursor continuation, gates off unless env already authorizes them). A blocking distribution stop leaves the cursor on the last completed candidate.
- **Partial distribution:** public dedupe lookups for the run finish before the first upsert. A later lookup failure reports the running write count and the unwritten event ids.
- **Continuity imported from `3a60f4d5`:** Batch 3.2 Edge report, Batch 3.2C ledger **92** / ISS-066 containment, Batch 3.3 disposition, historical derived reports. Local Fly v52 attestation kept.

## 2026-12-08 — Batch 3.2C newsletter consent security hardening (PR #317 merged)

- **ISS-066:** Drop `Allow anonymous insert` on `newsletter_subscribers`; `REVOKE INSERT` from `PUBLIC` / `anon` / `authenticated`; explicit `service_role` DML grant. Controlled signup remains `newsletter-welcome` / `newsletter-manage` (service_role). **Consent ≠ verified mailbox ownership.**
- **Tests:** `batch32c_newsletter_subscribers_insert_containment_v1.test.sql`; migration contract Vitest; `truncate_remediation_privileges_v1` intake policy count updated.
- **Deferred (assessment dispositions unchanged):** game leaderboard projection, season winner identifiers, affiliate intake, contact abuse controls — see `lovable-rls-broad-access-finding-2026-11-26.md`.
- **Production:** applied after merge as SQL ledger **92**. Evidence: `docs/release/batch-3.2c-newsletter-containment-production-report.md`. Dispatch gates unchanged.

## 2026-12-08 — Batch 3.1 production activation corrections (PR #316)

Lovable readiness findings @ editor **`8d0f8472`** / report `docs/release/batch-3-production-feature-activation-report.md`. Deploy intent: `docs/release/batch-3.1-production-deploy-manifest.md` (includes **`sitemap`** Edge).

- **ISS-060:** Radar worker `barRetentionMs` **18m** (Penny three completed 5m windows to T−15m); regression tests.
- **ISS-061:** Penny publisher accepts canonical RTH session **`market`** (`penny-continuation-publish-session.ts`).
- **ISS-062:** Readiness promotion + `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED`; post-collector dry-run projects eligibility in memory (`projectIntelDistributionBundleReadiness`) without `updateEvent` unless persist authorized; SEC frozen.
- **ISS-063:** `resolveSupabaseUserAuthConfig` — `SUPABASE_ANON_KEY` fallback on `account-export`, `account-delete`, `newsletter-manage`; Stripe checkout/portal aligned (billing still deferred).
- **ISS-064:** Per-row movers freshness (stale/malformed/future excluded); calendar `provider_reported`; `run-newsletter-preview-prod.ts` (no send/ledger).
- **ISS-065:** `middleware-stock-catalog.ts` — confirmed unknown vs unavailable catalog; sitemap ETF exclusion; newsletter subscribe tracking centralized in `subscribeToNewsletter`.
- **Protected:** historical campaign, derived counts, gates, SEC recovery, Radar Fly v51 — **no production deploy** from this batch.

## 2026-12-08 — Batch 1 infrastructure, security & performance completion (merged)

- **Lovable sync (ISS-040):** `overlay-policy.mjs` — main-authoritative continuity reset, Lovable execution-report overlay allowlist, auto-resolve `docs/SESSION_HANDOFF.md`-class merge conflicts; `deno.lock` overlay; regression fixtures for FINAL-07 conflict class.
- **Release provenance (ISS-039):** `provenance-runtime.mjs`, `record-attestation.mjs`, manifest `final-075.provenance.v1.json` + attestations; runtime **MATCH/MISMATCH/UNKNOWN** vs deployment intent (FINAL-07.5 Fly v51, MCP blocked, SQL ledger 91).
- **Middleware (ISS-018):** `middleware.ts` imports `next` from `@vercel/functions/middleware` (supported entrypoint).
- **Bundle:** dashboard/watchlist lazy routes, vendor manual chunks — entry `index` **2418 → 1216 kB** minified (**682 → 339 kB** gzip) per local `npm run build` @ `224d2ccf` baseline vs batch branch.
- **MCP (ISS-058):** disposition runbook `batch1-mcp-runtime-disposition-v1.md` — no production deploy/disable from Cursor.

## 2026-12-06 — FINAL-07.5 Fly scanner worker production rollout (executed)

- **Fly:** `stocksist-radar-v22-worker` **v50 → v51** from `main` **`db14c713`**; image `deployment-01M9652AQDPDSKT69HHYQWN4A7`.
- **Acceptance:** bridge HTTP 200; closed-market health; gates unchanged.
- **Report:** `final-07-5-fly-scanner-worker-deployment-report.md`.

## 2026-12-06 — FINAL-07.4 canonical security closeout (PR #313 merged @ `db14c713`)

- **SQL:** Canonical mirror of production ledger **91** (`20261206003500_final073_legacy_rpc_execute_containment_v1.sql`); Git blob `6b1a86ab713c5117b3fffe504b9c6c687ed6231a`; SHA-256 `2a9519dd09bc73cf957c419d1d05dd6f6fe9c0104c1cd3fb0cff41f081d0d488` (LF file bytes, final newline).
- **Tests:** Twelve-RPC ACL pgTAP, ledger 90/89 regressions, finalize→copy preservation, inventory helper classification.
- **Security:** Incident tracks A/B; legacy integrity investigation plan; Fly prep only.

## 2026-12-05 — FINAL-07.1 production deployment corrections (PR #312 merged @ `044d9332`)

**PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/312

- **CI fix:** `newsletter_subscribers.unsubscribed_at` prerequisite migrations (`20261205155500`, `20261205231400`) — FINAL-05 RPC dependency.

- **Radar bridge:** Edge-local `penny_publisher_verified_evidence` contract under `supabase/functions/_shared/radar/` (removes invalid `src/` import).
- **SQL:** Canonical mirror of production ledger **89** (`20261205231500_final07_revoke_default_execute_new_rpcs_v1.sql`); additive `behavior_profile_list_candidates_v1` EXECUTE hardening (`20261205231600_*`).
- **Security:** RPC incident record + bounded older-RPC classification; pgTAP remediation pattern; grant authoring runbook.
- **Evidence:** `final-07-lovable-cloud-deployment-report.md` (Lovable execution).

## 2026-12-05 — FINAL-07 consolidated production release prep (sync blocker resolved)

- **Forward sync:** Merge `e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4` into Lovable integration; `docs/CHANGELOG.md` + `docs/SESSION_HANDOFF.md` conflicts resolved; overlay drift only outside allowlist.
- **Release records:** `final-07-consolidated-production-release-v1.md` + manifest `final-07.consolidated.production.v1.json`.
- **Vercel:** GitHub **Vercel** status **success** on `e60ef2ca`; deployment id `WagQn3LdCoFoLfkyXGY52Usg2SbE`.
- **No production SQL, Edge, Fly, flags from Cursor.**

## 2026-12-05 — FINAL-06 runtime connections (PR #311)

- **Penny producer:** `penny-publisher-verified-evidence.ts` + `persist_v2#resolvePromotionReasonPayload` attach minute-bar CS1/10m evidence on `promotion_reason`; deferred `penny_publisher_evidence_limitation` when history insufficient.
- **Catalyst writes:** `serve-bot.ts` / `http.ts` pass `publicDistributionWriteClient` for news/ir/events only; HTTP test proves dry-run does not upsert.
- **CI:** Screener Deno workflow paths/tests extended for penny producer + capture regressions.

## 2026-12-05 — FINAL-06 gap-fix — Penny + catalyst integration (PR #311)

- **Penny delivery:** `penny-continuation-radar-delivery-policy.ts` — delayed feed → `documented_delayed` + 15m bound; stale/unknown feed → integration rejected (not `near_real_time` hardcode).
- **Penny persist:** Parse `penny_continuation_handoff_upsert_v1` JSON outcomes; do not count HTTP 2xx with `applied: false` as persisted.
- **Penny evidence:** `promotion_reason.penny_publisher_verified_evidence` for CS1 windows + 10m shares/min; explicit `missing_row_evidence` when absent; revoke/expire RPCs wired after publish.
- **Catalyst ISS-006:** `runPostCollectorIntelDistribution` batches all event IDs (25 per batch); write path via `distribution-bridge.ts` + `intel-distribution-public-write.ts` when operator env + write gate + optional Supabase client.
- **Tests:** 19 deno + existing vitest; activation manifest updated (no Fly redeploy for gap-fix).

## 2026-12-05 — FINAL-06 advanced scanner, momentum radar & catalyst intelligence (initial source)

- **Advanced signals:** Documented reuse of Fly `scanner-events` / `momentum-metrics` / `lifecycle` / late-session handoffs; Radar `BreakoutMomentumEvidence` UI unchanged contract.
- **Penny Continuation:** Gated `capture-penny-continuation-from-v22` on `radar-worker-bridge`; AM Inbox handoff read + badge enrichment (`PENNY_CONTINUATION_PUBLISH_ENABLED` default off).
- **Catalyst ISS-006:** Post-collector intel distribution dry-run (`CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED`) on collector bots; writes still require existing write gate.
- **Docs/tests:** `final-06-advanced-market-intelligence-v1.md`; vitest + deno regression tests.

## 2026-12-05 — FINAL-05 gap-fix: newsletter dispatch, account lifecycle, export (PR #310)

- **Newsletter:** Shared `_shared/newsletter/dispatch-batch` (claim-before-send, consent, per-recipient unsubscribe); RPCs `newsletter_try_claim_delivery_v1` / `newsletter_list_dispatch_candidates_v1`; operator runner assembles verified `daily_briefs` / `market_movers` / `catalyst_events`; fails closed without content/credentials.
- **Welcome / manage:** `consent_at` + `welcome_delivery_status`; retry welcome when subscription persisted but send failed; welcome copy no longer promises daily pre-open delivery.
- **Account delete:** `account_deletion_requests` survives auth user delete (`ON DELETE SET NULL`); mandatory newsletter cleanup errors block completion; stale `processing` reclaim.
- **Account export:** Paginated watchlists (500×20), `price_alerts`, truncation + aggregated DB errors → 500; Account UI honest partial-export disclosure.
- **Tests:** dispatch-batch, edition-sources, delivery-execution, deletion-process (vitest + deno).

## 2026-12-05 — FINAL-05 account, newsletter & public platform (initial source)

- **Account:** `account-delete` / `account-export` Edge functions; Account settings deletion dialog + JSON export; preference save error toasts.
- **Newsletter:** `content-assembly.ts`, delivery ledger migration, `newsletter-dispatch` Edge, `welcome_sent_at` idempotency on `newsletter-welcome`; delivery runner disabled by default.
- **SEO:** `/support` in sitemap contracts; ticker filtering in sitemap Edge; stock detail noindex for invalid/reserved symbols (**ISS-014** git fix).
- **Analytics:** `conversion-events.ts` dedupe for signup + newsletter paths.
- **Docs:** `final-05-account-newsletter-public-platform-v1.md`. **Activation:** SQL `20261205160000_final05_account_newsletter_platform_v1.sql` + Edge deploys + Vercel — not applied from Cursor.

## 2026-12-05 — FINAL-04 historical intelligence completion (merged PR #309 @ `9be215e1`)

- **Forward outcomes:** Resumable runner (`FORWARD_OUTCOME_AFTER_SECURITY_ID`), unified `event: summary`, failure stops cursor (`run-forward-outcomes-derived.ts`).
- **Episode-event links:** Paginated continuation (`EPISODE_LINK_AFTER_SECURITY_ID`); no full-candidate preload + slice.
- **Stale profiles:** Bridge action `behavior_profile_list_stale` + RPC `behavior_profile_list_stale_v1`; postgres/bridge inventory script.
- **Repeat Movers:** `derivedFreshnessState` / disclosure on Radar Repeat Movers candidates (`derive-repeat-mover-derived-freshness.ts`).
- **Lifecycle:** Post-market derived planner + incremental observations preflight (automation disabled by default).
- **Docs:** `final-04-historical-intelligence-completion-v1.md`; ISS-050 notes PR **#297** merged.
- **Activation:** SQL `20261205140000` (next ledger after owner **85**) + `radar-worker-bridge` deploy — not applied from Cursor.

## 2026-12-05 — FINAL-04 completion (PR #309 follow-up)

- **Continuation:** exclusive cursor stays on last success; `retrySecurityId` for failed securities (forward outcomes + episode links).
- **Campaign:** fail-closed provider ingestion authorization (`parseCatchUpCampaignState`, halt, `pendingRun`).
- **Incremental:** `runIncrementalHistoricalObservations` integrates `runHistoricalCatchUpRollout` with lock + target session resolution.
- **Post-market:** `runPostMarketDerivedLifecycle` subprocess execution, overlap lock, step checkpoints, scheduler foundation metadata.

## 2026-12-05 — FINAL-03 security, data integrity & application corrections (merged PR #308 @ `6705bd4e`)

- **ISS-051:** **`zod@4.6.7`** app + MCP bundle; **`@vercel/cli-config` → zod 4.6.7** override; **npm audit 0** highs (was 4 × GHSA-mrhx-c7xc-m3w5).
- **ISS-054:** Stock quote view-model — no **$0.00** / false pre-IPO on **429**/**502**; stale cache disclosure; `StockHeader` / `StockStatsTable` / `resolveStockHeaderPriceState` zero-price guard.
- **ISS-053:** `formatCalendarMonthTitle` + UTC-stable `buildMonthGrid`; regression tests.
- **Economic calendar:** Source attribution from `economic_events` + sync metadata; **CalendarPowerSection** no longer advertises inactive Finnhub ingest.
- **ISS-055:** Admin overview — real signup/plan counts, month-over-month signup deltas, entitlement-aware recent signups; removed fabricated growth/revenue chart.
- **AM Inbox:** Human-readable continuation categories + ET trader timestamps on Morning Opportunity board.
- **Deploy:** Source only — **PRODUCTION ACTIVATION PENDING** until Vercel merge deploy.

﻿# Changelog

## 2026-12-04 — Final bounded historical recomputation (bridge)

- **Landed:** one capped sequence, 19:25–19:29 UTC, all exit 0. Profiles: 50 processed, 0 updated, 50 skipped current. Forward outcomes: 100 securities, 35,516 records applied, 1,004 skipped existing. Episode linkage: 8 securities processed (of 25 considered), 11 links written.
- **PR / head:** none (no source change); editor `b0f3067d`; main `91277a4b`.
- **Deployment state checked:** none — no deployment, SQL, SEC, cron, secret or frontend action. Counts are runner-reported only.
- **Open problems:** stale-profile inventory omitted (needs direct PostgreSQL); forward outcomes and linkage cover only the capped first candidates.
- **Next approved batch:** none.

## 2026-12-04 — Final production activation: scanner redeploy (Lovable Cloud)

- **Landed:** Edge `sync-screener-data` v549 → v551 (source SHA-256 `d0a9b76164c5f1e16ce37bf33b999c25d37456c3a02845950022ab22037fc9cd`, unchanged from FINAL-02). Nothing else.
- **PR / head:** PR #307, main `91277a4b`; integration `7053fd86`; editor `c1a864ae`.
- **Deployment state checked:** request logs only — v551 first seen 19:05:25 UTC, 19:10 UTC scheduled run on v551, HTTP 200. No dashboard inspection, no forced run.
- **Historical recomputation path:** available in the Lovable environment via the bridge; not executed; awaits owner authorization.
- **Open problems:** unchanged from FINAL-02.
- **Next approved batch:** none.

## 2026-12-04 — FINAL-02 production activation (Lovable Cloud) — CONDITIONAL GO

- **Landed:** Edge `sync-screener-data` v549 (source SHA-256 `d0a9b76164c5f1e16ce37bf33b999c25d37456c3a02845950022ab22037fc9cd`); no SQL, secrets, cron, Fly, SEC or frontend action.
- **PR / head:** PR #307, main `91277a4b`; integration `7053fd86`; editor `31f35844`.
- **Deployment state checked:** first v549 run published 18:20 UTC; Vercel bundle `index-B8A5VoOT.js` contains FINAL-01 content; Vercel SHA not verified.
- **Open problems:** ISS-034 guard unexercised; ISS-051; ISS-052 (SEC frozen 1/39); new ISS-053, ISS-054, ISS-055.
- **Next approved batch:** none.

## 2026-12-04 — FINAL-01 consolidated launch completion

- **Roadmap:** FINAL-01 engineering → FINAL-02 activation → SEC recovery post-launch.
- **SEC:** Development frozen; honest Catalyst SEC pause disclosure; PR **#306** preserved, deploy deferred.
- **ISS-034:** Session-kind publish guard (`screener-publish-session-guard.ts`) on staged + monolithic finalize; abort detail `session_kind_drift`.
- **Historical:** `final-01-bounded-launch-freshness.ps1` — **`PROFILE_*`** caps, preflight, subprocess fail-fast, resume cursor; contract test.
- **ISS-051:** MCP SDK **1.32.2**; **React Router 7.18.7**, **Vite 6.4.6**, **Vitest 4.1.12**, postcss override **7.2.1**; audit **14 → 4** high (remaining **zod** / `@vercel/functions` chain — owner disposition).
- **FINAL-02 manifest:** `docs/release/final-02-launch-activation-manifest.md`.

## 2026-12-04 — Batch H.3.3 SEC dedupe lookup correction (ISS-052)

- **Store:** `findExistingDedupeKeys` batches at **100** keys with encoded-size ceiling; dedupes input keys; aggregates all batches; returns `null` on any batch failure (no partial success). Shared `gap-recovery-lookup-batching.ts`.
- **Reconciliation:** `accessionKeysPresent` / `accessionKeysInFilingDateRange` use the same bounded `.in` batching; gap-window accession reads paginate at 1000 rows; fail closed (`null`) instead of silent `continue` / empty set on error. Runner surfaces `DATABASE_ERROR` for reconcile and post-insert anchor refresh.
- **Diagnostics:** sanitized `sec_gap_recovery_lookup` JSON logs (operation, partition date, batch number, key count, encoded size, error category, HTTP status).
- **Production recorded (preserve):** Oct 26 recovery **PASS** on Edge v5 / **`dfc91e24`**; **1/39** partitions; **ISS-052** Oct 27–28 lookup failures before this deploy.
- **Tests:** `store_dedupe_lookup_test.ts` (351/500/1110/2000 keys, variable length, duplicates, oversized rejection, late-batch failure, pagination); runner fail-closed / state preservation cases.
- **Deploy scope:** **`recover-sec-edgar-gap` only** when owner approves. No SQL migration.

## 2026-12-04 — Batch H.3.2 SEC recovery completion

- **Checkpoint:** `recover-sec-edgar-gap` loads the same checkpoint columns as recurring SEC sync (`stream_key`, `pages_fetched` included). Missing, invalid, and database failures are distinct. Revision 15 / 82-anchor fixture.
- **Daily index:** official compact `YYYYMMDD` filing dates normalize to ISO dates without fabricating `accepted_at`. Empty normalization after relevant forms fails closed. Integration fixture produces catalyst rows and dedupes existing vs new.
- **Non-publication:** weekends, Veterans Day, and Thanksgiving complete from the SEC calendar before an HTTP request. Weekday 403/429 stay provider failures.
- **ISS-034:** Dec 4 opening CPU recurrence recorded. No scanner change — cause not demonstrated.
- **Float persistence:** production-verified (ledger 85). Not reopened.

## 2026-12-04 — Batch H.3.1 production activation defect corrections (PR #304)

- **SEC:** `recover-sec-edgar-gap` reads **`SEC_USER_AGENT`** (production secret contract); shared `sec-user-agent.ts`; config tests (no secret disclosure).
- **SEC recovery:** federal holiday + weekend non-publication calendar (`sec-non-publication-calendar.ts`); partition outcomes record reason/evidence; **403**/**429** never treated as empty coverage; regression fixtures through full **39**-partition window.
- **Scanner SQL:** migration **`20261204210000_screener_float_shares_insert_fix_v1.sql`** — `replace_screener_results_generation_v1` INSERT persists validated **`float_shares`**; Postgres integration regression.
- **Preserved:** ledger **80–84**; SEC checkpoint revision **15**; float observations; no Cursor production apply/deploy.

## 2026-12-03 — Batch H.3 Market & Historical Intelligence (PR #303)

- **Float / turnover:** `symbol_free_float_observations` + publish overlay; `warm-symbol-free-float` bounded cache warming; handoff turnover; tests.
- **Historical:** verified env-driven recompute scripts + `print-derived-freshness-sequence.ts`; campaign halt preserved.
- **SEC:** daily-index partition recovery (`dry_run`/`write`/`status`/`reconcile_checkpoint`); `sync-sec-edgar-filings` `RECOVERY_IN_PROGRESS` guard; migrations `180000`/`190000`.
- **Security:** accidental journal-runner tree disposition; `.gitignore` guard; forward-sync staging comment.

## 2026-12-03 — Batch H.2 final corrections (PR #302)

- **AI Analyst:** issuer-trusted official URLs; discovery not skipped on weak verified primary; attribution from evidence; authoritative fetch budget counts failures; deterministic pipeline integration test.
- **SEC:** migration reordered **`20261204130000`** + explicit service_role REVOKE/GRANT; contract test; runbook pre-resume + cron race guard.
- **Economic:** runbook ET/DST scheduling (not `5 9 * * *` UTC as 09:05 ET).
- **Not activated:** production cron, SEC write/SQL apply, economic recurring, `chat` Edge deploy.

## 2026-12-03 — Batch H.2 AI & Catalyst Intelligence (PR #302 initial)

- **AI Analyst:** chat request validation (400), incomplete-stream SSE error, catalyst `source_url` on client packet.
- **SEC:** `resume_sec_edgar_ingestion_v1` resets `consecutive_failures` (migration file only); activation runbook.
- **Economic:** recurring refresh activation runbook; BLS/Fed tests in CI workflow.

## 2026-12-03 — Batch H.1 production activation

- **Merged:** PR **#301** → `main` **`dd5ee761`**.
- **Vercel:** Production deployment attested @ `dd5ee761`; live **`index-DfItirpV.js`**.
- **Lovable:** overlay alignment **`12b047ab`**; integration **`e9ed800d`**; guarded sync **SYNCED**.
- **Pending owner:** Lovable Edge **`analyze-watchlist-tickers-v2` only**. **ISS-051 OPEN**.

## 2026-12-03 — Batch H.1 Security & Application Reliability (PR #301)

- **Dependencies:** safe npm overrides/bumps; audit **18 → 16** (**8** high remain — **ISS-051**); no `--force` or React Router 7.
- **Market data:** per-tab client gate + **localStorage** cross-tab **429** cooldown; cache/inflight before network; Retry-After at response time; regression tests.
- **Watchlist:** batch failure cooldown includes market-data codes; `data_unavailable` still-valid gate; pre-insert cooldown skip.
- **Calendar:** ET default month on fresh `/calendar` visits without `calDate`.

## 2026-12-03 — Final development closeout (Batches G + G.1 activated)

- **Merged + activated:** PR **#299** → `d2d84dd3`; PR **#300** → `main` **`b7cd3f3cc5741399aeecd93cfd5fcc654a0a3b05`**.
- **Vercel:** Production **`success`** on **`b7cd3f3c`**; live **`/assets/index-DsU7J0iH.js`**.
- **Lovable SQL ledger:** **76**, **77** (`20261203153000` safe-delete predicates); **78** (`20261204120000` TRUNCATE v2).
- **TRUNCATE v2 production:** **43** tables; **86/86** unauthorized `anon`/`authenticated` TRUNCATE combinations denied (PUBLIC/inherited included).
- **Lovable Git:** tip **`5ee78f57`**; Drizzle `drizzle.config.ts` platform syntax deviation recorded (env bracket lookup only).
- **Edge (reported):** `sync-screener-data` **`05fd9acc…c0d0`**; `analyze-watchlist-tickers-v2` **`d090607e…2a97`**.
- **G.1 fixes activated:** calendar observation guard; honest newsletter preview; bounded anon screener snapshots (429/cooldown); mobile stock layout.
- **Acceptance:** **CONDITIONAL GO** — no launch-critical defects on Lovable consolidated evidence; natural-session and authenticated UI items remain in maintenance backlog (`ISSUE_REGISTER.md`).
- **Preserved:** **1,147** profiles; campaign halted; run **#20** unauthorized; **Option B ON**; delayed-data configuration.

## 2026-12-03 — Batch G.1 launch defect corrections (PR #300 merged) — **detail**

- **P0:** Calendar pinned intelligence invalid `updated` timestamp guard; newsletter removes fabricated market-news sample.
- **P0:** TRUNCATE remediation v2 migration (43 private/account tables; disjoint from Nov v1 ×28); pgTAP fail-closed ×43; PUBLIC revoke.
- **P1:** Public screener anonymous delayed quotes via bounded `market-data` overlay; mobile stock detail overflow containment.

## 2026-12-03 — Batch G production activation (PR #299 merged) — **detail**

- **Merged:** PR **#299** → `main` **`d2d84dd330fdbb8a548d1a6556072a4186cfcdc7`**.
- **Lovable Git:** guarded forward-sync; integration paths through **`44772231`** alignment → post-activation **`5ee78f57`**.
- **Vercel:** Production deploy **`success`** for **`d2d84dd3`** then **`b7cd3f3c`** after G.1.

## 2026-12-03 — Batch G implementation closeout (PR #299 open)

- **CI:** `persistence_v2_rpc_contract_test.ts` — authoritative migration **`20261203153000_radar_ah_safe_delete_predicates_v1.sql`**; after-hours GRANT/REVOKE assertions match full signatures; **16/16** Deno contract tests.
- **Calendar:** `etTodayParts()` zero-padded **YYYY-MM-DD**; vitest `calendar-et-today-parts.test.ts` (12 months, ET midnight, today highlight).
- **Radar/AH tests:** `batch-g-ah-safe-delete-postgres_test.ts`; pg setup chain includes AH migration + `20261203153000`.
- **Dependencies:** `npm audit fix` (no `--force`) — **18** residual (8 high, 10 moderate); owner acceptance for MCP/vitest/vite/react-router majors.
- **Unchanged on branch (preserved):** ISS-034 finalize, safe-delete SQL, public/market/screener, Watchlist AI cooldown.
- **Not deployed** — owner Vercel + Lovable Edge + SQL only.

## 2026-12-03 — Batch G launch corrections (PR open) — **superseded by closeout entry above**

- **ISS-034:** Finalize uses frozen NHL snapshot only; load RVOL baselines for selected symbols (not full generation table).
- **ISS-049 / AH:** Migration `20261203153000` — explicit `DELETE` predicates for `replace_radar_v22_candidates_v1` and `replace_after_hours_generation_v1`.
- **Public:** Screener quote gate, `/markets` redirect, movers delay disclosure, anon catalyst off, calendar month/truncation fixes.
- **Watchlist:** 30-minute AI failure cooldown for batch/trigger invocations.
- **Not deployed** — owner Vercel + Lovable Edge + SQL only.

## 2026-12-02 — Final source closeout (PR #298)

- **Local DB chain:** `20260611190000_production_table_bootstrap_for_supabase_chain.sql` — disposable Postgres init for `daily_briefs` / `screener_results` before RLS migrations; **not** a required production migration (existing prod schema/RLS protected).
- **Historical store:** `Initialize-CatchupCampaignStore.ps1` clears read-only attribute after verified backup copy; regression in `catchup-reliability-v2.tests.ps1` (`90e3470d`).
- **Campaign (Option B Conservative):** run **#19** retired; **19/20**, **18** reconciled; **9071**/**10014**; **`DTCX`**; `pendingRun` cleared; halt **`incomplete_terminal_evidence`**; run **#20** unauthorized.
- **Activation inventory:** Layer C and **`rvol_5m`** migration **already applied** in production — **do not reapply**; remaining Scanner/Radar / publication / UI gates are final inspection only.
- **Development status:** launch-critical **source complete** on `main` + #298.

## 2026-12-02 — Historical Operational Reliability V2 (merged #297)

- **Merged:** PR **#297** → `main` **`53871c5100ddd52cf7bf49e9438588967c456a1b`**. **Not deployed.**
- **Store:** campaign state, lock, run log, journal and backups live in `%LOCALAPPDATA%\Stocksist\historical-campaign\<campaignId>\`; scripts refuse worktree paths; `-StatePath` required; in-repo `campaign-state.nov26.json` removed from git and ignored.
- **Checkpoint safety:** retained backups on every replace; SHA-256 journal; stale or out-of-band-modified checkpoints rejected (no auto-reset).
- **Worker failure:** `catch_up_failed` event from `runHistoricalCatchUpRollout`; bridge errors carry action + DB code; `radar-worker-bridge` table errors return `code`/`detail`; orchestrator halts `worker_failed`, records `pendingExecutionFailure`, and stops waiting once worker exit is confirmed.
- **Recovery:** `Resolve-CatchupFailedExecution.ps1` (Evidence / Conservative), `Clear-CatchupCampaignHalt.ps1`, `Restore-CatchupCampaignCheckpoint.ps1`, `Initialize-CatchupCampaignStore.ps1` — dry run by default, shared lock, journaled.
- **Tests:** `catchup-reliability-v2.tests.ps1` (wired into Vitest `catchup-ops`), `historical-catchup-failure-reporting.test.ts`.
- **Run #19:** retired by owner decision with **Option B Conservative** on the local external store (journal seq 2): pending cleared, **2500** reservation kept uncertain; **19/20**, **18** reconciled, **9071**/**10014**, **DTCX**; halt kept. Run **#20** not started. Nothing deployed.
- **Fix:** store seeding clears the read-only attribute copied from verified backups (first save previously failed closed).

## 2026-12-02 — Final Closeout Batch C (behavior-profile bridge transport)

- **Program:** Hard completion deadline **2026-12-05**; **feature freeze**. Behavior-profile activation via **radar-worker-bridge** when `RADAR_BRIDGE_URL` + `RADAR_WORKER_SECRET` set (PR **#296**, head **`855e88ae`**); direct Postgres path retained when bridge unset.
- **GitHub `main`:** **`48e1560832524883f244ef0a188b32147bc656e8`** — PR **#295** merged (behavior-profile activation). PR **#293** continuity merged earlier.
- **Campaign (preserved):** **19/20** slots; halt **`incomplete_terminal_evidence`**; run **#20** **not** authorized.
- **Runner:** `behavior-profile-recompute-prod.ts` + `behavior-profile-bridge-guard.ts`; runbook `behavior-profile-activation-v1.md`. **Production pilot not run** from Cursor (credentials required).

## 2026-12-02 — Final Closeout Batch C (continuity + behavior-profile activation source)

- **Runner (PR #295):** production project guard, canonical RPC path, bounded batch/cursor, created/updated/failed counts.

## 2026-12-01 — Historical eligibility performance V2 (target-session RPC) — PR #294 merged

- RPC `historical_rollout_symbols_completed_at_target` (paginated); legacy `historical_rollout_symbols_current_through` unchanged.
- Catch-up completed symbols via target-session index lookup; bridge list ordering fix; runbook `historical-eligibility-v2-deploy-v1.md`.

## 2026-12-01 — Final Closeout Batch 2D (campaign write attempt — BLOCKED)

- Entitlement halt cleared; run **#19** launched (`827400b7394d58`); worker **exit 1** (statement timeout); **no** terminal catch-up JSON; orchestrator **`incomplete_terminal_evidence`**.
- Run **#20** **not** executed. Checkpoint **9071**/**10014**; **`pendingRun`** on **#19**. Continuity: `final-closeout-batch2d-report-v1.md`.

## 2026-12-01 — Final historical orchestration release (Fly stderr + continuity)

- **`Invoke-FlyNative`:** informational native **stderr** no longer false-fails under `Stop`; nonzero exit still throws with code + stderr text.
- Regression: `catchup-invoke-fly-native.tests.ps1` + `fixtures/mock-native-fly.cmd`.
- Production recovery recorded: conservative pending retire **PASS**; gate-only **PASS**; budget **33418** remaining; writes **#19–#20** still halt-blocked.
- Continuity: Batch **2C** report + session handoff (PR **#291** merged on **`ba8669d`**).

## 2026-12-01 — Conservative entitlement reservation recovery + gate-only PASS (production ops)

- Owner-authorized conservative pending retire: **`entitlementProbeReservationPending` 14 → 0** without reducing **`providerReservedUncertain` 7514**.
- Production **`-EntitlementGateOnly`**: exit **0**; **`probesUsed` 3** → **`providerUsed` 9068**; **`executionId` `c1e008e7606842189b011302888ca6c8`**; **0** machines; preflight **on**; halt **unchanged**.
- First gate attempt failed before worker (stderr/`Stop`); unused reserve released; successful retry documented in `final-closeout-batch2c-report-v1.md`.

## 2026-12-01 — Final Closeout Batch 2C (entitlement recovery — BLOCKED)

- PR **#291** merged on `main` **`ba8669d449a2fccb4f7aa5e8b78f7c3533098a5e`**; operator workspace merged orchestration; campaign JSON backed up (**not** committed).
- **Phase A:** Pending **14** entitlement reserve **not** reconciled — no authoritative integrated run **#19** `executionId` / `probesUsed` in retained Fly logs or closeout archive (manual **`fb64ad8f…`** excluded).
- **Phase B:** `-EntitlementGateOnly` **not executed** (blocked by pending reserve guard).
- Fly **0** machines; image **`deployment-01M8S6EMW7KBFCZNTERZ8DSTCA`** reused (**no** redeploy). Report: `final-closeout-batch2c-report-v1.md`. Runs **#19–#20** remain **BLOCKED**.

## 2026-12-01 — PR #291 merge safety (pending reserve + gate-only + strict probes)

- Block new entitlement probes while `entitlementProbeReservationPending>0`; evidence-backed `Complete-PendingEntitlementProbeReconciliationFromEvidence` for prior attempt only.
- `-EntitlementGateOnly` on `run-fly-catchup-campaign.ps1` (no write slot; exit **0** on success).
- Strict integer-only `probesUsed` validation; deploy runbook abort-on-overlap (no unowned destroy).

## 2026-12-01 — Final Closeout Batch 2A (entitlement orchestration + continuity)

- **Root cause:** Integrated run **#19** `provider_entitlement_failure` traced to post-success entitlement probe cleanup (`Assert-ZeroFlyMachines` after unverified destroy), not Polygon entitlement API failure.
- **Fix (PR #291):** Owned-probe destroy verification + poll-until-absent; `Get-LatestFlyReleaseImageRef`; ANSI-stripped Fly log parsing; regression fixtures from production-shaped CLI/logs.
- **Docs:** `final-closeout-batch2a-report-v1.md`, `historical-fly-deploy-safe-v1.md`, `provider-accounting-batch2a-reconciliation-v1.md`; attestation `batch2a.2026-12-01.partial-scanner-radar.v1.json`.
- **Campaign state:** **not mutated** in git; reconciliation proposal only (**7514** uncertain holds **14** pending until owner re-run).

## 2026-12-01 — Final Closeout Batch 1 (historical ops partial)

- **Run #18 reconciliation:** Evidence archived; operator campaign checkpoint **9065 + 7500** (local; not committed).
- **Fly:** Deployed **v93** with `scripts/historical` in worker image; rolling floor **`2021-12-02`**; preflight **PASS** (`catch_up_preflight_ok`, exit **0**).
- **Campaign:** Run **#19** entitlement gate **FAIL** (`provider_entitlement_failure`); runs **#19–#20** writes **not** completed (**18/20**).
- **Git (continuity PR, pending):** Dockerfile `COPY scripts/historical`; Fly release `ImageRef` parse fix in `catchup-entitlement.ps1`.

## 2026-11-30 — Automatic rolling entitlement floor + execution safeguards (PR #290 merged)

- **Git:** Resolve Massive five-year drift before each campaign write — `resolve-provider-entitlement-floor.ts`, `resolve-entitlement-floor.ts`, `catchup-entitlement.ps1` wired into `run-fly-catchup-campaign.ps1`. **Safeguards (head `c4973742`):** pre-reserve probe allowance; Fly-only provider identity; bounded probe machine lifecycle and log gate (`executionId`); budget recheck before write slot; run **#18** reconciliation mandates **+1** probe. Vitest **11/11**; `catchup-orchestration.tests.ps1` **PASS**.
- **Docs (not applied in prod):** run **#18** reconciliation procedure; run **#17** behavior-profile recompute command; `automatic-entitlement-floor-v1.md`. Campaign **18/20 halted** with `pendingRun` until owner reconciliation.

## 2026-11-29 — Historical Intelligence Fly v78 deploy + preflight block (production ops)

- Deployed `stocksist-historical-backfill-job` **v78** from `main` **`4f2daf8a`** (`deployment-01M8MGBGM5VJ88TG54EZ84M2PD`). Preflight failed: entitlement floor `2021-11-29` / SPY **403 NOT_AUTHORIZED**. No campaign write run; preflight guard restored; **0** machines.

## 2026-11-29 — Calendar V4 gov ingest complete (owner-reported)

- PR **#289** + `sync-economic-calendar` deploy ~20:19:40 UTC; fingerprint `750089959cccdb4e686e2c62918433875bca7293f4c94182e6f2d00063901a30`. **13** unique events; BLS Nov/Dec + FOMC; dedupe 13→13.

## 2026-11-29 — BLS sched_list parser production correction (merged PR #289)

- **Root cause:** Official monthly list pages hyperlink release titles inside `<td>` cells; parser required flat text and returned zero tracked rows while marking BLS success.
- **Fix:** `stripBlsHtmlToText` + `<td>`-aware row walk; UTC-safe `parseBlsReleaseDate`; `bls_parse_zero_tracked` / `bls_access_denied` coverage semantics; parallel BLS/Fed fetches with independent half-timeout budgets.
- **Evidence:** Fixture from public `https://www.bls.gov/schedule/2026/11_sched_list.htm` content; Akamai denial sample `bls-access-denied-akamai.html` (local/Lovable curl HTTP 403 body).
- **Deploy:** `sync-economic-calendar` Edge only after merge.

## 2026-11-29 — BLS schedule source correction + Nov 29 activation closeout (merged PR #288)

- **BLS ingest:** fetch official monthly schedule list pages `https://www.bls.gov/schedule/{year}/{MM}_sched_list.htm` for each month overlapping the sync window (replaces `news_release/current_year.htm`, observed HTTP **404** in production). Existing HTML parsers unchanged; per-page `source_url`; partial month HTTP failures retained as honest partial coverage when any month succeeds.
- **Tests:** Deno regressions — `sched_list` parse, empty legitimate window, all-HTTP-failure, partial month failure, duplicate rows.
- **Continuity:** `PROJECT_MEMORY`, `SESSION_HANDOFF`, `DEPLOYMENT_STATUS`, `ISSUE_REGISTER`, `ARCHITECTURE` — Nov 29 activation (TRUNCATE **0067**, Calendar **0068–0072**, RVOL **0073**, ledger **75**, Edge fingerprints `c30be3f0…` / `af758645…`, Anthropic credit recovery, partial gov ingest).
- **Deploy:** `sync-economic-calendar` Edge only after merge.

## 2026-11-29 — Standard-tab 5m RVOL Edge publish (merged; PR #287)

- `sync-screener-data` attaches observation-coherent Radar V2 `rvol_5m` to standard-tab rows before atomic publish; bounded optional DB read; no extra provider fetches.
- Migration `20261129103000_screener_rvol_5m_results_v1.sql` adds `screener_results.rvol_5m` + RPC validation (non-finite rejection; omittable column).
- Frontend `fetchScreenerResultsRows` retries without `rvol_5m` when the column is absent (pre-migration safe).
- Session-kind gate on intraday overlay (pre/RTH/AH); Deno + Vitest regressions.
- RPC contract test corrected for `finalize_screener_52w_baseline_publish_v1` carry-forward latest migration (failure reproduced on base `0b3c2751`).
- **Deploy order:** Lovable SQL first → Edge `sync-screener-data` → Vercel frontend.

## 2026-11-28 — PR #286 privilege + pgTAP corrections (git only; on PR branch)

- Economic tables: `REVOKE ALL` → narrow grants; `REFERENCES`/`TRIGGER` (and `MAINTAIN` on PG17+ in step 5 forward migration).
- pgTAP: 56 TRUNCATE denials + full economic privilege matrix; runbook inventory **27 SELECT / 3 INSERT** policies; strengthened L0–L4 fingerprints.

## 2026-11-28 — Calendar V4 + database security recovery (git only; PR #286)

- Economic creation migrations: **GRANT-before-RLS** + narrow `service_role` `SELECT/INSERT/UPDATE`; explicit `REVOKE DELETE/TRUNCATE`; no `GRANT ALL`.
- Singleton `economic_sync_status` row: owner SQL `supabase/sql/calendar/economic_sync_status_singleton_init_v1.sql` or Edge upsert (removed rejected embedded `INSERT`).
- TRUNCATE remediation: `20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql` — **28** tables, `anon` + `authenticated` only.
- Vitest migration contracts + pgTAP privilege/truncate tests; runbook § migration compatibility + Nov 28 security inventory.
- **Production:** calendar + TRUNCATE migrations **not applied**; `sync-economic-calendar` **not deployed**.

## 2026-11-28 — PR #285 merged (`547da369`)

- Historical Intelligence execution safeguards on `main` (strict terminal reconciliation, persistent halts, pending-run exit **5**). Worker resume still owner-authorized.

## 2026-11-28 — PR #285 execution evidence + atomic state (git only)

- Worker exit uses live Fly machine count; missing exit codes do not complete `catch_up_partial_stop` unless `rollout_complete`; string/float provider counters rejected without coercion.
- `Save-CatchupCampaignStateFile` writes via validated temp + atomic replace; failed writes preserve checkpoint; `Commit-CampaignRunState` single flush after reconciliation.
- Vitest Batch 33.9 runs PowerShell suite in project `globalSetup` + `run-catchup-orchestration-vitest.mjs` (clean exit 0); 28 orchestration cases.

## 2026-11-28 — Historical execution safety final corrections (git only; PR #285)

- **Strict terminal reconciliation:** confirmed worker exit required before releasing uncertain provider reservations; queue-state + provider counter validation; `lastReconciledExecutionRun` duplicate guard; terminal JSON alone is not sufficient.
- **Persistent halts before lock release:** every applicable `haltReason` saved via `Commit-CampaignHaltState` before cleanup/exit; scale-up failures recorded without flyctl throw masking `scale_up_failed`.
- **Restart-safe pending accounting:** no startup auto-clear of `pendingRun`; unresolved pending blocks new runs (exit **5**) before halted/stuck gates; `pendingExecutionRun` / `pendingExecutionMachineId` persisted.
- **Regression:** `catchup-orchestration.tests.ps1` (22 cases), `catchup-orchestration-evidence.test.ts`, `batch33-9-ops-safeguards.test.ts` (480s harness). Production checkpoint `campaign-state.nov26.json` unchanged.

## 2026-11-28 — Historical Intelligence execution safeguards completion (git only; superseded by PR #285 head)

- **PR #284 merged** on `main` @ **`1959c6490fee611241524023e8ee1f03fc69312e`** (Batch 6 source complete; newsletter Edge deploy + billing deferral unchanged).
- **Persistent stuck-cursor halt:** `campaignHalted` / `haltReason` / `haltedAt` on campaign state; orchestration exit **4** when halted or pre-threshold; manual + recurring paths refuse before Fly.
- **Terminal reconciliation:** `Resolve-CatchUpMachineRunOutcome` — authoritative terminals only; contradictory/missing evidence exit **2**; conservative provider reservation; no cursor advance on failed reconciliation.
- Tests: `catchup-orchestration.tests.ps1` (initial 15 cases), `catchup-orchestration-evidence.test.ts`, `batch33-9-ops-safeguards.test.ts`.

## 2026-11-28 — Batch 6 PR #284 merged (`1959c649`)

- Account, newsletter, commercial foundation on `main`. Edge deploy for `newsletter-manage` / `newsletter-welcome` remains owner/Lovable; billing disabled.

## 2026-11-28 — Batch 6 PR #284 newsletter session identity binding (git only; pending push)

- Authenticated newsletter client requires `expectedUserId`; mismatched `session.user.id` returns unauthorized without Edge fetch.

## 2026-11-28 — Batch 6 PR #284 final blocking fixes (git only; pending push)

- `newsletter-welcome`: persistence independent of Resend; no compensating deletes; conditional resubscribe transitions; truthful `subscription_persisted` / `welcome_sent` body.
- Public client maps persisted-but-no-welcome to `subscribed_welcome_pending` (not hard error).
- `AccountPage`: account-scoped content boundary `key={user.id}` + unmount guards (no stale same-render id checks).

## 2026-11-28 — Batch 6 PR #284 corrections (git only; pending push)

- Auth profile refresh generation guards; identity-cleared newsletter UI (loading / ready / error).
- Separate feature entitlements from verified paid subscription (Stripe id required).
- Newsletter welcome rollback on Resend failure; resubscribe path; manage requires consent; no duplicate welcome from account path.

## 2026-11-28 — Batch 6 Account, Newsletter & Commercial Foundation (git only; pending PR)

- **Account:** display-name edit, subscription summary via `buildSubscriptionPresentation`, authenticated newsletter preferences, billing navigation.
- **Commercial:** provider-neutral `src/lib/commercial/*`; `VITE_SELF_SERVICE_BILLING_ENABLED` + `payments === null` gate (no live checkout).
- **Newsletter:** explicit consent on public forms; `newsletter-welcome` requires `consent: true`; new Edge `newsletter-manage` (JWT status/subscribe/unsubscribe).
- Runbook: `docs/release/batch6-account-newsletter-commercial-foundation-v1.md`.

## 2026-11-28 — PR #283 merged (`e4c17f26`)

- Catalyst editorial integrity, Watchlist refresh vs prior analysis, AI Analyst handoff, keyed **`AIBriefCardScoped`** brief lifecycle (no `sessionStorage`, no `briefFetchStillValid`).
- **Source on `main` only** — production Vercel/Edge identity not re-verified in this entry.

## 2026-11-27 — PR #283 brief lifecycle simplify (`d588f74c` on branch; merged as part of #283)

- `AIBriefCard`: keyed inner scoped instance per `userId:briefType`; generation-only in-flight guard; session mismatch clears cache + unauth.
- Removed `briefFetchStillValid` / owner-key abstractions; kept live-clock AM supersession + last-good within scope.

## 2026-11-27 — PR #283 brief lifecycle safeguard (`b3fa2894`)

- Component regression tests: 403, session mismatch, account switch race, AM/PM scope, early→mid schedule discard.

## 2026-11-27 — PR #283 follow-up (git only; same PR)

- Watchlist: separate `requestStatus` from `priorAnalysisAvailable` / `refreshFailedWithPriorAnalysis`; presentation stays `ready` when prior content survives failed refresh.
- Catalyst: opinion-editorial vs Reuters/Bloomberg factual reporting split; `classifyCatalystPrecedence` reconciles event types client + Edge.
- AI Analyst: explicit ticker switch in questions; `rankCurrentCatalysts` uses scored reconciliation; chat updates active symbol on explicit ticker change.
- AM/PM brief card: removed sessionStorage (auth bypass fix); user-scoped in-memory last-good + fetch-generation lifecycle (no scheduling/cron changes).
- Catalyst: opinion-editorial headlines cannot regain primary class via `detectPrimaryEventClass`; missing attribution defaults `unverified` / not ticker-specific.

## 2026-11-27 — Catalyst & AI intelligence completion (git only; pending PR)

- Catalyst: editorial publisher guard (Motley Fool / etc.) — merger/earnings keyword headlines demoted to `company_news` at classify + ingest + UI labels (AWK M&A editorial case).
- Watchlist V2: failed refresh no longer marks row failed when prior `analyzed_at` exists.
- Preserved: PR #275 provider containment, #270 attribution authority, #282 scanner, earnings ranking source (ISS-026), AI Analyst CURRENT_CATALYST / MRVL regressions.

## 2026-11-27 — PR #282 merged (`c6278fde`)

Scanner session-integrity corrections (evaluated-empty observation gate, PM workspace gate, historical enrichment guards). Production runtime acceptance open; standard-tab 5m RVOL via Radar overlay only (no Edge row writer).

## 2026-11-27 — PR #282: closed-market row preservation + evaluated-empty guards (git only)

- Session row filter applies only during live surveillance; closed/weekend/holiday snapshots preserved.
- Evaluated-empty session reference requires `tabEvidenceSupportsEvaluatedEmpty` (not publication-confirmed-only).
- PM copy: early-close callout only when unlock precedes 3 PM ET.

## 2026-11-27 — PR #282 follow-up: observation integrity + PM gate + historical guards (git only)

- Remove `synced_at` session override; evaluated-empty via current `provider_as_of_max` only; mixed-row filtering; generation row cache tied to validated `sync_run_id`/`synced_at`.
- PM workspace unlock: **3:00 PM ET** regular days, **min(3 PM, early close)** on early-close sessions; holidays/weekends not 3 PM-gated; live gate refresh on PM Inbox.
- Historical enrichment failures respect poll generation + do not clobber ready Repeat Movers state.

## 2026-11-27 — Scanner & market intelligence completion (git only; pending PR)

- NHL / session: tab-local `provider_as_of` session reference + evaluated-tab `synced_at` fallback; baseline-unavailable truth precedence over prior-session copy.
- Volume intelligence: Radar V2 intraday overlay extended to standard scanner tabs (gappers, NHL, volume_spikes, gainers_losers, unusual_volume); sort fix for acceleration/`rvol_5m` columns.
- PM Inbox: workspace unlock uses exchange early-close via `getRegularCloseMins` (not fixed 3:00 PM ET).
- Float (ISS-037): partial float-map failures no longer blank entire table; provenance prefers `providerAsOfMax` over `syncedAt`.
- Repeat Movers: explicit `service_http_error` / `enrichment_failed` terminal states on historical-context batch failures.
- Baseline `main` **`c921fae`** (PR **#281** merged). Not production-deployed until owner Vercel/Edge path.

## 2026-11-27 — Historical catch-up execution safety (PR #281; git only)

- Partial-window cursor: retry boundary before failing symbol; full-window advance only when resolution completes; partial resolved batch persisted before worker stop.
- Queue ordering: `compareEligibleSymbols` for normalize, sort, and cursor lookup (bridge eligible load aligned).
- Campaign: authoritative state reload after lock; terminal poll ignores diagnostic `catch_up_stop`; missing final summary → reconciliation exit + conservative provider reservation.
- Activation procedure: v57 `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK` vs recovery `deployment-01M5JGEZBCYDGE1KHFT8CRVS6Z`; preserved **16/20**, **7432+7500/50000**, cursor **BKH**.
- Tests: vitest queue/rollout + PowerShell orchestration (11 scenarios).

## 2026-11-27 — Historical Intelligence queue completion (git only)

- Fix v57 **BKH** starvation: exclusive queue advance past all-deferred windows, wrap-once `queue_cycle_exhausted`, empty-window bound **3**, bridge eligible normalize/sort, per-run Fly cursor secret refresh, campaign `stuck_queue_cursor` halt.
- Preserve campaign checkpoint **16/20**, provider **7432+7500/50000**, durable history totals; worker remains suspended.
- Episodes / Repeat Movers: classify remaining freshness as **activation** after catch-up (no client rebuild).
- Recurring activation procedure: `docs/historical-intelligence/historical-catchup-activation-procedure-v1.md` (not scheduled).
- Baseline `main` **`b0c6f46b`** (PR **#280**).

## 2026-11-27 — Homepage My Assets Watchlist fix + AI Trader nav shelve (git only)

- Baseline `main` **`56153eae`** (PR **#279** merged). Lovable source sync reportedly completed; calendar activation still blocked (migration execution safeguards + pending 28-table / TRUNCATE evidence).
- Homepage My Assets: reuse Watchlist V2 `added_at` symbol contract and cache; separate optional quote enrichment so saved symbols render without fabricated prices.
- AI Trader removed from customer `DashboardSidebar` menus; deferred until 2027; infrastructure and OFF safeguards preserved. AI Analyst unchanged.
- Not marked production-verified pending Vercel deploy + authenticated homepage check.

## 2026-11-26 — Catalyst Calendar V4 production activation recovery (post-merge `5d458699`)

- PR **#278** merged to `main`; Lovable activation stopped before SQL.
- Corrective migration `20261126250000_economic_calendar_service_role_grants_v1.sql`.
- Deterministic five-migration activation runbook + pgTAP privilege tests.
- Lovable 28-table RLS finding recorded; pending classification (no Fix All).

## 2026-11-26 — Catalyst Calendar V4 merged (PR #278 @ `5d458699`)

- Muse calendar V4, public catalyst RPC pagination, US government + gated Finnhub economic sync.

## 2026-11-26 — Catalyst Calendar V4 final economic ingestion (PR #278; git only)

- FOMC: Federal Reserve monthly newsevents pages; statement on announcement day (e.g. Dec 9 14:00 ET for Dec 8–9 meeting).
- BLS: `release-list` table parsing with official HTML fixtures; no cross-date name pairing.
- US government sync: `ok: false` when all sources fail; partial coverage metadata; no success stamp on total failure.
- Public catalyst RPC pagination: stable `ORDER BY … ce.id ASC`.

## 2026-11-26 — Catalyst Calendar V4 release gate (PR #278; git only)

- Economic GET: cached sync status only; entitlement via authorized POST `verify_only`.
- US government macro ingest (BLS + Fed schedules); Finnhub gated by `FINNHUB_ECONOMIC_ENABLED`.
- Paginated public catalyst RPC + evidence-based event status; sync status persist checks.

## 2026-11-26 — Catalyst Calendar V4 consolidated corrections (PR #278; git only)

- Secure public catalyst: `public_catalyst_calendar_range_v1` RPC; client `fetchPublicCatalystCalendarRange`.
- Economic: Finnhub ingest fixes, sync auth hardening, entitlement GET probe, `economic_sync_status`, `FINNHUB_ECONOMIC_ENABLED` gate, US catalog fallback metadata.
- Calendar AI: `useCalendarCachedIntelligence` (bounded); relevance guard; week-range query expansion.
- Muse: filter count badges, list-row cached AI take, chart stats/related chips, mobile sheet polish.
- Runbook: `docs/release/catalyst-calendar-v4-production-activation-v1.md`.

## 2026-11-26 — Catalyst Calendar V4 completion pass (PR #278; git only)

- Muse layout: navy day brief, toggleable legend, day view + persistent pinned ticker card, power-sources footer; customer-facing availability copy.
- **Economic:** Finnhub `calendar/economic` adapter (`sync-economic-calendar`, shared economic parsers, hardened `economic_events` migration).
- **AI:** Cached watchlist analysis in day brief; AI Analyst `symbol`+`prompt` handoff; journal `catalyst`/`researchDate` prefill.
- Homepage economic tab shares `economic_events` query when table exists.
- **Guest read:** migration `20261126220000_catalyst_events_public_calendar_read_v1.sql` — anon `provider_reported` catalyst rows (Lovable apply required for populated public grid).

## 2026-11-26 — Catalyst Calendar V4 foundation (PR #278; git only)

- Public `/calendar` shell: month/list, filters, chart preview, shared contract with homepage.
- **Merged baseline:** Homepage PR **#277** @ `a7ddec2`.

## 2026-11-26 — Homepage V21 merged to main (PR #277)

- Merge commit **`a7ddec2`** on GitHub `main` (Vercel production SHA verification separate).

## 2026-11-26 — Homepage V21 owner preview fixes (PR #277; git only)

- Header session pill (compact Muse styling), earnings Daily/Weekly views, homepage calendar outbound links, closed-session movers layout, footer width alignment.

## 2026-11-26 — Homepage Muse V21 design fidelity (PR #277; git only)

- Second pass on `cursor/homepage-v21-production-integration`: Muse layout bands, month calendar grid with `useHomepageCalendarMonth`, movers price filter, Muse six-card tools, editorial news, navy homepage footer, i18n copy bundle, removed duplicate Pro rail.
- **Still missing:** public economic calendar data feed; Earnings page does not yet consume `calDate`/`calTab` handoff params.
- **Not deployed** to production.

## 2026-11-26 — Homepage Muse V21 production integration (git only; PR pending)

- Rebuilt public homepage per approved design package `docs/design/homepage-v21/` (visual reference V21; controlling spec: owner assignment).
- Shared reuse: `useHomepagePublicMovers`, Market Pulse catalyst enrichment, `catalyst_events`, watchlist table, `ToolGrid`, IPO/news modules.
- **Gap documented:** verified macro **economic** calendar feed — Economic tab shows unavailable state until backend contract lands.
- **Not deployed** — Vercel preview from PR branch only.

## 2026-11-26 — Historical worker v57 deploy + catch-up halt (ops)

- PR **#276** merged `main` **`5c99f08a`**. Fly **`stocksist-historical-backfill-job` v57** `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK`. Preflight **PASS** (target **2026-11-25**, floor **2021-11-29**, caps **600/3/2500**, eligibility **200**).
- Writing: run 4 statement-timeout exit 1; runs 5–15 exit 0 empty windows (**0** new jobs; **~150** ambiguous / **~50** unsupported per 200-symbol scan); cursor stuck at **`BKH`**. Run 16 stopped for repeated lack of progress.
- Preserved durable totals: **599** securities, **340,797** daily rows, **32,939** episodes. Jobs: `d3e927ae-…`, `e644da93-…`, `c9f2bb21-…`, `d3abb1e8-…` (+ pilot `c35c4f06-…`). Worker **0** machines; preflight restored.

## 2026-11-26 — Historical catch-up queue starvation fix (git; PR pending)

- Symbol cursor `HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL` (no numeric offset); provider outcome taxonomy; campaign state JSON + lock; recurring catch-up driver script (not scheduled).
- Recurring catch-up operations doc + `resolve-catchup-target.ts` (not activated). Vitest: `batch33-9-queue-starvation.test.ts`.
- Operational safeguards (same PR): one atomic lock owner (nested recurring does not steal/cleanup foreign locks); persist full per-run provider reservation before machine launch; Fly cleanup verifies exit codes, zero machines, and restored preflight; HTTP 200 missing/malformed reference payloads classify as `provider_invalid_response`. PowerShell orchestration tests: `scripts/historical/__tests__/catchup-orchestration.tests.ps1`.

## 2026-11-26 — Historical consolidated catch-up campaign (ops only; partial)

- Two successful Fly executions at **600/3/2500** caps (~**340.8k** rows, **~32.9k** episodes, **3010** provider calls); **`eligibleSymbolsRemaining` ~4735** after run 2.
- Job IDs: `d3e927ae-d1bd-461d-9cf7-8c986a9af0fe`, `e644da93-58f2-4d5f-ba84-5c4776a938d7`, `c9f2bb21-536b-4838-97bb-3a78bf65d12b`, `d3abb1e8-d9ff-4f5d-b597-e17afd95cb5b` (plus pilot `c35c4f06-d2f6-4219-a678-9e21d2f0bd04`).
- Run 3 halted: `batch_skipped` / `no_resolvable_identities`; worker **0**, preflight **on**.

## 2026-11-26 — Historical catch-up entitlement + bounded pilot (ops only; no git deploy)

- Verified Polygon entitlement earliest SPY daily session **2021-11-29**; Fly `HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE` updated from failing **2021-10-25** (no subscription upgrade, no image rebuild — **v48** digest `deployment-01M5JGEZBCYDGE1KHFT8CRVS6Z`).
- Non-writing preflight **`catch_up_preflight_ok`** (target **2026-11-25**); authorized bounded pilot wrote **132** daily rows + **29** episodes (`jobId` `c35c4f06-d2f6-4219-a678-9e21d2f0bd04`); **5325** eligible symbols remain.
- Worker scaled to **0**; **`HISTORICAL_CATCHUP_PREFLIGHT_ONLY=1`** restored. Consolidated catch-up: adjust caps + scale-up loop (documented in `SESSION_HANDOFF.md`).

## 2026-11-25 — Authenticated launch defect correction (PR #275)

- **Watchlist + Brief:** surface-isolated model resolution (`resolveWatchlistAnthropicModelId` / `resolveDailyBriefAnthropicModelId`); permanent HTTP failures no longer exhaust transport retries; batch **provider-wide containment** in `run-watchlist-analysis-v2-batch` after confirmed auth/account/model signals (not ticker-scoped 400s); missing `ANTHROPIC_API_KEY` → `AI_AUTH`.
- **Screeners:** `resolveScreenerMarketDataTrust` generation-age fallback → **Delayed** (15-minute quote policy) when feed telemetry absent — Gappers/NHL parity with Radar tabs (ISS-024 freshness).
- **Repeat Movers:** Edge client sends publishable `apikey` separate from user JWT; backfill runbook only (no prod SQL).
- **Tests:** Deno `anthropic-config_test`, `normalized-failure_test`, `generation-state_test`; Vitest trust-states + historical-context client.
- **Deploy:** Vercel + Edge `analyze-watchlist-tickers-v2`, `generate-daily-brief`; owner Anthropic secret verification required.

## 2026-11-25 — Layer C + Option B reconcile (PR pending; SQL not applied)

- Forward migration `20261125203000`: `validate_screener_feed_reconcile_evidence_v1` + Option B–aware `reconcile_screener_sync_staged_publish_v1` (six-tab evaluated **or** canonical degraded Gappers with companion tabs evaluated and zero Gappers rows).
- Activation bundle `docs/release/batch191-layer-c-option-b-activation-bundle-v1.md`. Postgres integration tests `batch191-layer-c-option-b-reconcile-postgres_test.ts`. **No** production SQL from Cursor.

## 2026-11-25 — Production checkpoint (owner-verified; scanner v530)

- GitHub `main` `97c2eb03`; Edge v530 Nov 25; Option B **ON**; fingerprint `4956c836…`; recovery source `07dbdf5c`; Lovable editor `48dfe1b1`; eleven consecutive publications through **18:30 UTC** (107 rows, six evaluated tabs). PR #272 alert CHECK applied outside ledger (**18:26:38 UTC**). ISS-043 **CLOSED**. Layer C **unapplied** — activation awaits this bundle.

## 2026-11-25 — ISS-034 finalize merge/volume boundary diagnostics (#273 merged)

- **ISS-034 (diagnostic defect):** Durable `finalize_stage:merge_selections` was written at stage *enter* before CPU-heavy selection work; `load_volume_baselines` was not durable — Nov 24–25 opening-bell jobs dying in that window were ambiguous. **Runtime kill mechanism remains UNVERIFIED** (no http_546; stale abort ~30 min). Fix: persist `merge_selections` after selection completes; add durable `load_volume_baselines` after baseline load. Deno: `iss034-finalize-merge-volume-boundary_test.ts` + `batch216-finalize-stage-marker_test.ts`. **Not deployed.**
- **ISS-043:** Nov 23–25 read-only — generations within **04:00–19:55 ET**; closed-session cron classification **PASS** (no cron change).
- **Option B:** PR **#261** on `main`; compatible with pre–Layer C production DB; activation = Edge deploy (if not already at #261+) + owner secret `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH=true` + optional Vercel truth-state; **not authorized**.

## 2026-11-22 Launch Batch B — alert event-type constraint (PR pending; base `87f7fd81`)

- **ISS-034 (no source change):** Nov 20 RTH zero publications / retained generations match existing Gappers preserve with Option B **OFF** (SONN unresolved gap input at 09:15 ET). The 09:35 `merge_selections` stop has no recorded cause; not treated as a confirmed code defect. Option B stays off.
- **Alerts:** forward migration `20261122160000_scanner_intelligence_alerts_event_types_v1.sql` widens `scanner_intelligence_alerts_event_type_check` to the eight `SCANNER_EVENT_TYPES` (adds `HOD_BREAK`, `VWAP_RECLAIM`, `GAP_CONTINUATION`, `LATE_DAY_ACCELERATION`, `VWAP_LOSS`). Not applied. Deno contract test only.

## 2026-11-22 Group 4 — final development (PR #271 merged; `87f7fd81`)

- **ISS-038:** Shared `SUBSCRIPTION_MARKET_DATA_FEATURE` / `PRO_SUBSCRIPTION_FEATURE_BULLETS`; Billing, Disclaimer data-delays section, Admin Subscriptions Pro monthly plan — no unsupported real-time marketing. Vitest `batch202-public-launch-readiness` extended (9 tests).
- **ISS-027 / ISS-032:** **Preserved** — Batch 188 journal terminal loading and mobile Risk/AI Brief fixes unchanged; focused tests pass.
- **ISS-042:** **Preserved** — Admin Operations authorization + render tests pass; no production role grants from Git.
- **ISS-039 / ISS-040:** Release intent manifest `docs/release/manifests/group4-final-development-2026-11-22.v1.json` (Git `25b6c85d`, Lovable integration tip recorded); `npm run test:release-control` / `test:lovable-sync` pass.

## 2026-11-22 Group 3 — market intelligence & data quality (PR #270 merged; `25b6c85d`)

- **ISS-028 (Edge parity):** `supabase/functions/_shared/catalyst/precedence.ts` — `applyAttributionAuthority` matches client ranking demotion for `provider_associated` / sector / unverified rows; Deno test **18b**. `attribution.ts` — `reconcileAttributionWithLiveRules` + `headlineQualifiesForTickerScopedNews` for ingest/brief alignment with Batch 195.1 client rules.
- **ISS-026 / ISS-037:** **Preserved** — Batch 187 earnings ranking and PR #215 free-float provenance already on `main`; no new ranking or float logic. Edge earnings activation remains owner-gated (Lovable).
- **Vitest:** related-earnings precedence regression in `precedence.test.ts`. Focused catalyst/float/earnings suites pass locally.

## 2026-11-22 Group 2 — watchlist presentation (PR #269 merged; `e234b549`)

- **Watchlist V2:** `resolveWatchlistRowPresentation` + hook wiring so hydrating analysis shows **Loading analysis** instead of false **Data Unavailable**; `provider_unavailable` gates market-signal suppression. Vitest: `watchlist-row-presentation`, `WatchlistRowV2`, batch11/24/24-1/metrics, batch232 cache invalidation, batch233 workflow tiles, journal final verification.

## 2026-11-22 continuity closeout (completed actions Nov 18; docs-only record)

- **PR #264** merged at 47f2136b7cb35234cc85d23bccd090d202eea5e0. Worker-only checkpoint-aligned Radar V2 persistence-failure backoff shipped to **Fly v50**, Nov 18 ~18:06 UTC (image deployment-01M7QXBMQERTR1FCQZVCT4V00M); postdeploy healthy publish_candidates_v2 HTTP 200, timeout_ms=130000. Natural failure backoff and historical statement-cancel correction acceptance still ISS-049 OPEN.
- **ISS-034 Edge-only deployment** Nov 18 ~17:10 UTC completed with Option B OFF; submitted fingerprint e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd. Nov 18 17:15 UTC first natural job published 103 rows, 7/7, six tabs evaluated, Gappers unresolved 0. ISS-034 stays OPEN for Batch 191 session matrix.
- **PR #265** merged at be8659df81157a8964f709cce1d4a4caacf24243. Four Journal CI matrix jobs + new pgTAP ACL tests PASS after CI-only disposable bootstrap fix. **Production security correction applied through approved direct Lovable Cloud SQL outside migration ledger**: public.late_session_handoff_list_active_v1(date) anon EXECUTE revoked; authenticated/service_role retained; unchanged definer function hash df1282e91f6667bb2dd45c704abbfca6. No ledger entries edited; **do not label 20261118193000 ledger-applied**. AM Inbox authenticated UI ISS-025 remains OPEN.
- **Production verification, no changes:** market-data Batch 37 shared_cache=upstash, zero sample 429s; live Radar historical chunking <=20, continuation RVOL baseline and AM Inbox qualified fallback present. These are existing fixes; preserve live-acceptance gates. Lovable scanner_intelligence_alerts broad authenticated read was not proven to expose personal fields. Next isolated UX warning is transient Watchlist Data Unavailable before analysis loads.
- **Documentation snapshot:** docs/release/stocksist-session-handoff-2026-11-22.md.

## 2026-11-22 (Group 1 — ISS-024 Layer D session truth + ISS-044 acceptance prep)

- **ISS-024 Layer D:** `prior_surveillance_session_snapshot` copy when session gate withholds rows (`previous_during_live`); `screenerGenerationSessionAlignment` + `useScreenerData` wiring. Vitest `screener-truth-state`, `screener-session`.
- **ISS-044:** `docs/release/iss044-weekday-2000-et-acceptance-v1.md` — read-only 20:00 ET gates (Fly **v50** preserved).
- **ISS-024 Layer C:** `batch191-layer-c-production-activation-v1.md` Fly note → **v50**; SQL/Edge activation still owner **BLOCKED** until Lovable §1.

## 2026-11-17 (ISS-034 — full-universe replay gate; PR #260; not merged)

- Mandatory **13,240**-ticker replay **SATISFIED** on job `4ed4a4c7-…` (exit 0; counters **1302/1298/1/1/2**). Export not in git. **ISS-034 OPEN** until merge/deploy/acceptance.

## 2026-11-16 (ISS-034 — Option B release-gate reconciliation; PR #261; not merged)

- Row omission aligned with preserve companion-tab gate; retain incomplete Gappers when companions unverified (incl. session-boundary / repeat-gen paths). `iss034-option-b-release-gate_test.ts` in Critical screener CI. **No** production activation.

## 2026-11-16 (ISS-034 — Option B PR #261 review corrections; not merged/deployed)

- Strict eligibility: degraded Gappers publish only when companion tabs **evaluated** on the candidate (not merely unchanged from prior unavailability). Radar restoration blocked for `gap_input_coverage_incomplete`. Sync handler `tabs` counts reflect published payload (zero Gappers when omitted). Extended R2/R5/R7 Deno + Vitest. **No** production activation.

## 2026-11-16 (ISS-034 — Option B implementation; PR #261; not merged/deployed)

- `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH` (default off): gappers-only `gap_input_coverage_incomplete` may publish without Gappers rows when flag true. Frontend honesty + R1–R7 / RG Deno/Vitest. Stacked on PR **#260**. **No** production activation.

## 2026-11-16 (ISS-034 — full-job Gappers replay readiness; PR #260; not merged)

- `iss034-job-gappers-replay.ts` rebuilds historical coverage from frozen `nhl_baseline_snapshot`; replay CLI rejects missing job clock/baseline. Lovable export runbook `iss034-nov16-full-job-replay-export-v1.md`. **No** deploy.

## 2026-11-16 (ISS-034 — ASBPW/ASPCR + Option B design; PR #260; not merged)

- Owner-identified unresolved: **ASBPW**, **ASPCR** (`missing_prior_close`, not missing open). Subset replay matches job accum **1302/1298/1/1/2**. Option B publication-policy design doc; preserve gate unchanged. Vitest ISS-034 truth-state regression; Deno production replay + Option B contract tests. **No** policy deploy.

## 2026-11-16 (ISS-034 — PR #260 production-evidence correction; not merged)

- Owner read-only replay on job `4ed4a4c7-…`: `gapSuppressedByCloseVersusPriorWithoutOpen` matches **0** symbols; `unresolved_gap_input_count` stays **2**. Removed helper from publish accounting; added `gappers-gap-input-accounting` replay + `scripts/ops/iss034-gappers-replay.deno.ts`; `abort_evidence.candidate_gappers`; bounded staged `unresolvedGapSymbols`. Publication policy options documented — fail-closed default preserved. **No** deploy.

## 2026-11-16 (ISS-024 Layer C — production activation prep; PR #259 merged)

- **GitHub `main` `15aef76e`** — PR **#259** merged. Lovable activation runbook `docs/release/batch191-layer-c-production-activation-v1.md` (pre-flight, safe window, SQL→Edge order, rollback provenance `53a0ee4c`, forward SQL recovery). **Production BLOCKED** until owner pre-flight; **no** SQL/Edge/Fly from Cursor. Fly **v49** / ISS-044 unchanged.

## 2026-11-16 (ISS-024 Layer C — per-generation tab evaluation evidence; PR #259 review)

- Migration `20261116153000`: durable six-tab `tab_evaluation_evidence` on `screener_sync_generation_jobs` at atomic staged publish; `assert_screener_tab_evaluation_evidence_v1` requires all six tabs (rejects `{}`/partial); complete gate; reconcile alignment. Pre-migration published jobs remain Layer C **unavailable**. Layer C Deno tests in Critical screener CI. Runbook `docs/release/batch191-layer-c-tab-evidence-v1.md`. **Not applied** (Lovable SQL + Edge deploy pending).

## 2026-11-16 (Batch 196 — Radar acceleration display parity)

- Radar detail drawer aligned to `volume_acceleration_pct` (matches grid Acceleration column and Screeners). Disclosure `VOLUME_ACCELERATION_HEADER`. Vitest `batch196-2`, `trader-lens-ui`. Frontend only — **no** Fly/SQL/Edge.

## 2026-11-16 (ISS-044 — closed-session park retry-safety; PR #257; no new batch)

- Radar worker: `ClosedParkRecovery` pins stable flush/closed generation ids and synced_at; **15s** `RADAR_V2_PARK_RETRY_INTERVAL_MS` backoff so 5s eval cycles cannot spam V2/V1; two-stage checkpoint (`flush` → `closed`) with flush `shouldWrite` enforced and no AH replay after closed stage; `pendingClosedPark` retries use `published: false` / `persistEmpty: false`. Ack only via `isClosedParkFullyCommitted`. Deno: **89** focused (`iss044-closed-park-retry_test.ts`, `session_test.ts`, `persist_v2_test.ts` park regressions). Typecheck/build **PASS**. **No** SQL/Fly/deploy. Cold-start park rehydrate **not** added. Nov 12 prod root cause **not** claimed solved.

## 2026-11-16 (Earnings Top-3 test harness; no new batch)

- `EarningsHeadlinesReveal.test.tsx` mocks `useAuth` so `EarningsList` → `PreMarketSymbolActions` mounts under test (Group 3 regression). **No** production/UI behavior change.

## 2026-11-15 (ISS-041 — market-session fallback; no new batch)

- `scheduleOrFallback` in `src/lib/market-session.ts` uses `resolveSessionSchedule(etDate, null)` instead of bare `fallbackOpenSchedule`, so `resolveMarketSessionAt(ms)` without an explicit schedule mirrors the exchange-calendar weekend closure path. Affects `resolveConsumerSessionKind` and `movers-observation` callers indirectly. **No** scanner ranking, threshold, Edge, Fly, SQL, or deploy changes. **Checked:** Vitest `equities-session-calendar.test.ts` (16), `npm run typecheck`, `npm run build`.

## 2026-11-15 (Batch 202 — public launch readiness / ISS-038)

- Public marketing aligned to **15-minute delayed** quotes (hero i18n, FAQ, download, stock lists, ETF SEO, methodology); homepage **23×5** session positioning without overnight-scan claims; header/footer `auth_handoff` analytics; homepage grid `min-w-0`. Vitest `batch202-public-launch-readiness.test.ts`. **No deploy.** Runbook `docs/release/batch202-public-launch-readiness-v1.md`.

## 2026-11-14 (ISS-034 — November 13 opening-bell evidence; no new batch)

- Recorded Friday **Nov 13 09:30 ET**: 7/7 chunks, no publish RPC, **`prior_generation_retained`**, last durable **`finalize_stage:build_evidence`**, Gappers **`prerequisite_unavailable`**, NHL **`not_evaluated`**. **09:25** **88** / **09:50** **101** / **10:05** **102** rows. Batch **228** lease path advanced; fail-closed RTH gap/`day.o` and NHL day-range at the open; same-date 09:25 retained. **No** scanner behavior change. Deno: `iss034-opening-bell-evidence_test.ts`. Continuity: Batch **233** PR **#251** merged `72c1a57c`; ISS-048 acceptance-only; sync run **`43319836884`** succeeded (editor/runtime identity unverified); ISS-044 Nov **12 20:00 ET** closed-park miss. Runbook `docs/release/iss034-nov13-opening-bell-evidence-v1.md`.

## 2026-11-12 (Batch 233 — Journal & Action Center workflow, PR #251)

- `actionCenterWorkflowTileHref` keeps ticker (and session `securityId`) on Continue Workflow tiles and Catalyst header when Action Center opens with `?symbol=`.
- `JournalTradeWorkflowLinks` Screeners uses `workflowSymbolRoutes.screeners`. Journal batch **188** + handoff batch **173** regressions **pass**. Authenticated UI **NOT VERIFIED**.

## 2026-11-12 (Batch 232 — Watchlist V2 reliability, PR #250)

- Shared `invalidateWatchlistClientCaches` after watchlist inserts from `useAddToWatchlist`, `StockCtaButtons`, and `useWatchlistV2` mutations so **watchlist-v2** refetches without full page reload.
- `WatchlistRowV2` workflow actions use `workflowSymbolRoutes` / `touchWorkflowHandoff` (optional `securityId`); Action Center link added. Recorded Batch **231** scanner ledger **502** jobs Nov 10–12. Authenticated Watchlist checklist **NOT VERIFIED**.

## 2026-11-12 (Batch 230 — AM Inbox continuation, PR pending)

- Bounded `get-pre-market-workspace` fetch (**25 s**); `amInboxNavigatePath` symbol-aware Screeners/Action Center. ISS-025 **OPEN** pending authenticated AM Inbox checklist. Recorded Batch **229** Catalyst UI **821** / **791**.

## 2026-11-12 (Batch 229 — Catalyst upcoming earnings counter, PR #248 review corrections)

- `time_of_day` / explicit `event_time` reporting-window classification; ET calendar horizon; stable `event_date`+`id` pagination; Last 24h `published_at` upper bound; summary loading/unavailable UI.

## 2026-11-12 (Batch 229 — Catalyst upcoming earnings counter, PR pending)

- Dedicated summary queries for **Upcoming Earnings** and **Reported in Last 24h** (no longer derived from 500-row asc feed). ET date/time rules, `provider_reported` only. **ISS-046** opened. **Vercel** deploy required for production fix; no backend changes.

## 2026-11-12 (Batch 228 — controlled Lovable Edge deployment)

- Owner explicitly approved **one-time Git-snapshot-only rollback exception** because previous Edge revision/rollback pointer unavailable. Git source fallback: `e7a3eaeeceec1310e941d263dd5df63fd3b76998` (new deploy needed; **not exact previous binary**).
- Lovable Cloud reported **successful one-function** `sync-screener-data` deploy at 12:18:24–12:18:34 PM ET. Approved GitHub main `caefbe6b5e5d83582d0a69c8cf6f74bf3b0d0def`, editor source `09266183e352b6a21f61acbd10d23ce91b2016f8`, submitted source/settings fingerprint `07656eebf28569838df72838ea1f5c2026344167eb157b2728b25291bcbe3e29`. OPTIONS HTTP 200; platform Edge version IDs before/after unavailable. No cross-function, DB, Fly, cron, secrets, frontend publish or activation changes.
- Read-only 12:19 ET: feed available with 107 rows; last natural publish 12:15 ET **predated deployment**. **ISS-034 still OPEN**, Nov 13 09:30 ET acceptance pending. Auto-regenerated Lovable Penny DB typings/preview type mismatch tracked separately; Penny remains inactive.

## 2026-11-12 (Batch 228 — opening-bell finalize reliability, PR #246)

- Edge: release expired finalize leases before stale-job abort; resume gating; marker after CAS claim. **StagingTableClient** PostgREST filter typing (`.is`/`.not`/`.lt`). CI: `batch228-*_test.ts` (memory, supabase mock, postgres). **Nov 10 AH** ledger **48/0**. **Requires** Lovable deploy `sync-screener-data`. **ISS-034 OPEN.**

## 2026-11-12 (Batch 227 — final documentation correction, PR #245)

- Record owner-verified **Nov 11–12** read-only Lovable evidence (ledger, feed, Radar checkpoint); fix runbook Query **A** (ET date bounds, 04:00–20:00 session buckets) and Query **D** (`captured_at`, `count(*)`). Preserve Nov **10** Batch **191** attestation. **Vercel prod identity unverified.** **No scanner code.**

## 2026-11-12 (Batch 227 — P0 scanner acceptance reconciliation, PR #245 initial)

- Read-only ISS-034/024/044/045 matrix; Lovable query pack; Batch **226** merge recorded; **PR #243** superseded in docs (PR left OPEN). **No scanner code.**

## 2026-11-12 (Batch 226 — merged, PR #244)

- Penny persistence/read integration merged at **`6a969e9457909444adce6f582172e40e3f9eee0e`**. Files only — **no production activation.**

## 2026-11-12 (Batch 226 — Penny persistence review corrections, PR #244)

- Hardened pair-scoped read RPC (1–64 projections), fail-closed upsert validation, `live_market` + `next_session_carry` window parity, read-projection version gates, Postgres regressions + `deno.lock` refresh. **No production activation.**

## 2026-11-12 (Batch 226 — Penny persistence & read V1, PR pending)

- Migration `penny_continuation_workflow_handoffs` + idempotent service-role upsert with stale-generation fencing, revoke/expire RPCs, pair-scoped authenticated `list_active`. Capture + radar-bridge handlers + client read/map adapters. **No SQL apply, Edge deploy, publisher, or UI hook.**

## 2026-11-11 (Batch 225 — workflow handoff badge integrity, PR #242)

- Stale/session-conflict rejection in projection; badge symbol/date/model validation in matcher; Penny navigation without stale session-storage `securityId`. Deno 6 + Vitest 13.

## 2026-11-11 (Batch 225 — Penny Continuation workflow handoff V1)

- Versioned projection from Batch 224 integration → AM Inbox workflow handoffs (`penny_continuation_workflow_handoff_v1`); client `matchPennyContinuationBadgesToAmInbox`. **No persistence, UI wiring, or production activation.**

## 2026-11-11 (Batch 224 merged — Penny Continuation integration, PR #241)

- Merged at **`74960a51e590d2c363213cd806643783c873db4b`** on `main` **`8b7082e0a8bef24aa9ccdc5c6ca2fa70473042a2`**. Alignment + 10m velocity provenance; **not production-activated.**

## 2026-11-11 (Batch 224 — Penny Continuation integration corrections, PR #241)

- 10m velocity only via `verifiedSharesPerMinute10m`; Radar 5m diagnostic-only. Symbol/session alignment, Radar–Polygon observation sync, rejection of session-kind overrides. Deno **19** integration tests.

## 2026-11-11 (Batch 224 — Penny Continuation controlled backend integration V1)

- Bounded integration layer `penny_continuation_integration_v1`: Polygon + Radar V2.2 adapter, `evaluateBoundedPennyContinuationV1`, optional AM Inbox badges. Deno `batch224-penny-continuation-integration_test.ts`. Batch 223 PR **#240** on `main` — **no production activation, Edge, or SQL.**

## 2026-11-11 (Batch 223 — Penny Continuation safety corrections, PR #240)

- Removed qualification result cache; fresh evaluation every call; `publicationSuppressed` vs `continuationQualified`; CS1 requires verified `velocityWindows`; strict dual generation sync. Deno **26** tests.

## 2026-11-11 (Batch 223 — Penny Continuation backend engine V1, review corrections)

- Hardened lifecycle cache (expiry revalidation, session prune, bounded entries); publication cooldown separated from qualification; eligibility integrity (volume/move/dollar cross-check); freshness generation evidence + future skew; CS1 window session order + CS3 negative HOD. Deno **21** tests. **No live integration.**

## 2026-11-11 (Batch 223 — Penny Continuation backend engine V1)

- Shared evaluator `penny_continuation_v1`: eligibility, CS1–CS5 / 3-of-5, per-symbol freshness (Batch 222), volume-first ranking, cooldown/idempotency, AM Inbox badge payload type. Deno: `batch223-penny-continuation_test.ts`. **No live integration, SQL, or deploy.**

## 2026-11-11 (Batch 222 — Penny Continuation freshness contract correction, PR #239)

- §4.1: per-symbol freshness (no `max(symbol, generation)`); verified expected provider delay + 120s slack; live vs delayed policies; fixtures F16–F20.

## 2026-11-11 (Batch 222 — Penny Continuation eligibility and scoring contract V1, finalized)

- Design contract `docs/release/batch222-penny-continuation-eligibility-scoring-v1.md`: sub-$1 momentum-continuation engine (`penny_continuation_v1`) distinct from penny Radar panel and price-agnostic Continuation V1; provider-watermark freshness (120s) and honest delay labels; reconciled price band; CS1–CS5 **3-of-5** continuation counting; long-bias move gate; spread-unknown behavior; reproducible fixtures; AM Inbox badge recommendation; Five Pillars auto-inclusion disabled. All thresholds **PROPOSED — NOT APPROVED**. Documentation only — **no implementation or deploy** (PR **#239**).

## 2026-11-11 (Batch 221 — Overnight scanner backend pipeline V1)

- Backend overnight observation/volume semantics for 23×5-ready scanner (`session-volume.ts`, `session-sync-context.ts`, `resolveOvernightCycleAt`, handler observation gate). Qualification gates overnight stamps behind pipeline readiness and sync-window boundaries; `OVERNIGHT_PROVIDER_SESSION_VOLUME_VERIFIED` stays **false**. `OVERNIGHT_SCANNER_PIPELINE_READY` remains **false**. Runbook `docs/release/batch221-overnight-scanner-pipeline-v1.md`. **Not deployed.**

## 2026-11-11 (Batch 220 — Catalyst + Watchlist loading performance V1)

- Watchlist: decouple symbol-list loading from analysis and request-status queries (`isListLoading`); rows render with honest per-row pending/failure states.
- Catalyst: initial feed spinner only on first `catalyst_events` fetch (no cross-ticker `placeholderData`); symbol-scoped feed guard on `?symbol=` navigation; stable historical-enrichment cache key (sorted symbol set, 24-cap unchanged); in-flight enrichment cleared on cancel so symbols are not stuck loading; minute-bucket `sessionNowMs` for sort/session labels.
- Vitest: `watchlist-loading-state`, `batch220-loading-performance`. Frontend only — **not deployed**.

## 2026-11-11 (Batch 219.3B — NHL baseline UI truth-state, ISS-045)

- Stop mapping NHL `generation_unavailable` to **Baseline unavailable** when feed `nhl_baseline_status` is still `available` (session gate / validation failures).
- Vitest: `screener-truth-state`, `screener-session`. Frontend only — **not deployed**. ISS-045 **OPEN** until Vercel acceptance.

## 2026-11-11 (Batch 219.3A — Fly worker deploy, ISS-044)

- Owner-authorized Fly deploy: `stocksist-radar-v22-worker` **v48** from `main` **`dc9305f`** (closed-session park flush worker fix). Rollback **v47** `deployment-01M73Z9VFR2SQ97S92HS9B06XX`. Post-deploy V2 `publish_candidates_v2` advancing in sampled logs. **ISS-044 OPEN** pending weekday 20:00 ET closed-snapshot acceptance.

## 2026-11-11 (Batch 219.3A — closed-session snapshot recovery, ISS-044)

- Worker: capture last live V2 view as `preParkFlush` on `park_closed`; `publishRadarV2ClosedParkIfNeeded` flushes then empty closed with a newer generation/`synced_at` fence; skip empty `soft_rth_ah` candidate wipes (pending non-session events still flush).
- Deno regressions in `persist_v2_test.ts`. No SQL/cron/deploy. ISS-044 remains **OPEN** until production closed-session acceptance. Runbook `docs/release/batch219-radar-v2-recovery-v1.md`.

## 2026-11-10 (Batch 219.2 — Radar V2 closed-session snapshot integrity, ISS-044)

- Same pending RPC `20261110193000`: closed-session snapshot copy uses **named columns** instead of `SELECT c.*`. Production physical order diverges (candidates col 48 `promotion_reason` vs snapshot col 48 `snapshot_kind`); positional insert aborted closed/carryover copies (both tables empty). Cross-date 219.1 delete-before-insert preserved.
- Postgres tests: AH → closed park, participation field copy, `snapshot_kind`/`captured_at`, V2 timestamp/session transition, next-date carryover archive, failed-tx retention. **Not applied.**

## 2026-11-10 (Batch 219.1 — Radar V2 cross-date candidate replace, ISS-044)

- Migration `20261110193000_radar_v22_cross_date_candidate_delete_v1.sql`: delete prior `trading_date` rows **before** INSERT under global `(symbol)` PK (fixes 23505 class failures on surveillance date advance).
- Postgres regression `batch219-cross-date-replace-postgres_test.ts`; CI bootstrap `scripts/supabase/radar-v22-pg-test-setup.mjs`. **Not applied** to production.

## 2026-11-10 (Batch 219 — Radar V2 publication recovery, ISS-044)

- **Fly worker:** any RPC `applied: false` fails closed; churn **`skipped`** no longer clears persist-failure telemetry when V2 is enabled.
- **Operations:** V2 freshness uses **~120 s** publication cadence (no 15-minute provider allowance on `v2_synced_at`); session alignment checks unchanged.
- **Production (read-only Fly):** V2 attempts active; sample failures **`23505`** / 502 — **`stale_generation` not observed in logs**; worker **v46** predates PR. Runbook updated.
- Tests: Deno `persist_v2_test` / `run-health_test`; Vitest ops control center. Runbook `docs/release/batch219-radar-v2-recovery-v1.md`. **No deploy.** ISS-044 **OPEN** until Fly + Vercel acceptance.

## 2026-11-10 (Batch 191 — scanner acceptance, ledger attestation update on PR #233)

- **Documentation-only** (PR **#233** revision): owner-verified **`screener_sync_generation_jobs`** via **read-only Lovable Cloud** (not anon REST). ET session publication/abort totals Nov **6/9/10**; Nov **10** RTH-to-1:30 **43** pubs, all **7/7** + publish RPC; feed **107** rows, tabs **`evaluated`**. Distinct layers: ledger vs per-job tab evidence vs UI. **Nov 10 AH not accepted.** **ISS-034** / **ISS-024** **OPEN**. Runbook `docs/release/batch191-scanner-acceptance-v1.md`.

## 2026-11-10 (Batch 218 — ISS-034 root-cause verification & closure gate)

- **Documentation-only** reconciliation for **ISS-034** (evidence corrected on PR #232). Nov 9 **09:30 `http_546`:** resource limit confirmed; finalize **stage** / **CPU** **NOT VERIFIED**. Nov 10 **09:30:** aborted — **mechanism NOT conclusively established** (null `abort_reason` / `abort_evidence`; last `finalize_stage:claim_finalize_lease`). **09:45–09:55:** **confirmed `prior_generation_retained`**. Gappers unresolved **3→0** supports transient incomplete gap inputs without symbol-level provider proof; **09:45** Gainers/Losers prerequisite status in abort evidence **≠** verified provider failure. Nov 10 **10:00–12:35:** **32** consecutive publications, **106** rows. **ISS-034 OPEN**; **ISS-044** follow-up only. Runbook `docs/release/batch218-iss034-root-cause-closure-gate-v1.md`. **No** Edge/SQL/cron/deploy.

## 2026-11-09 (Batch 217 — AM Inbox production readiness)

- ISS-025 gate for the November 9 production load: 3,776 active late-session rows / 1,525 symbols (~4.1 MB). Synthetic fixture reproduces map+build in **~424 ms** under the existing 8 s bound. Adds missing symbol-aware **Screeners** handoff on continuation cards (Catalyst / Watchlist / AI Analyst / Journal / Action Center already present). Ranking, qualification, RPCs, and candidate limits unchanged. Runbook `docs/release/batch217-am-inbox-production-readiness-v1.md`. Authenticated UI acceptance still **NOT VERIFIED**.
- Continuity: owner-reported **Batches 215 and 216 Lovable Cloud Edge deployment completed** after PR #227 / #229 merge. Closed-session observation for ISS-043 and finalize-stage production correlation for ISS-034 remain open.

## 2026-11-09 (Batch 216.2 — operations marker compatibility)

- Operations Control Center treats standalone `finalize_stage:<stage>` as diagnostic progress, not a runtime failure. `http_546:finalize_stage:<stage>` remains an HTTP 546 Edge resource-limit failure with the stage kept in the message. Frontend classification only. Merged with Batch 216 as PR #229 → `17a31da8`; Edge deploy later owner-reported complete.

## 2026-11-09 (Batch 216.1 — finalize stage marker safety)

- Hardens PR #229: `noteFinalizeStage` is one conditional PostgREST UPDATE (`status` + null/marker `or` filter), so a concurrent real error cannot be overwritten by a stale read. Durable markers are limited to six kill-relevant stages (about six round trips, down from ~18). Successful publication still clears `continue_last_error` only via existing `complete_screener_sync_publish_v1`. Root cause of HTTP 546 remains **NOT YET VERIFIED**. Not deployed.

## 2026-11-09 (Batch 216 — scanner finalization stage marker)

- **ROOT CAUSE NOT YET VERIFIED.** 09:30 ET HTTP 546 killed the finalize isolate before a stage was retained; the parent then stored only `http_546`. Batch 216 writes a bounded `finalize_stage:<stage>` marker and keeps it on that status (`http_546:finalize_stage:<stage>`). Publishing, leases, and session control are unchanged. Not deployed. One-time Lovable source sync to `fee9ab51` succeeded with activation returned to false; automatic sync is not active.

## 2026-11-07 (Batch 215 — unified scanner session control, PR #227)

- **Landed on branch (not merged):** the staged `sync-screener-data` cron no longer starts new generations on weekends, calendar holidays, or weekday nights. Cleanup, reconcile, and in-flight resume are preserved, and `continue`/`finalize` are never gated. The new `_shared/markets/equity-session-control.ts` models the 23×5 schedule (overnight Sun–Thu 21:00–04:00 for the next trading day, the maintenance pause, the weekend) behind disabled-by-default env flags and an overnight-pipeline guard. Futures hours are not used. PR https://github.com/Holagpt-ai/hedgefun-insights/pull/227, code head `01a8d7e3`. **Deployment state checked:** none. **Open:** Lovable Cloud deploy and weekend observation (ISS-043); 23×5 activation prerequisites per the runbook `docs/release/batch215-unified-scanner-session-control-v1.md`.

## 2026-11-07 (Batch 214 — admin access states, PR #226)

- **Landed on branch (not merged):** `AdminGuard` now distinguishes four cases and fails closed in each: no session goes to `/login?next=`; a non-admin sees Access Denied (email and user id); an RPC error shows "Could not verify" with retry; only `true` grants admin. Production bundle verified to include `/admin/operations`. The owner's role is **not verified**. PR https://github.com/Holagpt-ai/hedgefun-insights/pull/226, code head `b9844bf1`. **Deployment state checked:** public production assets only. **Open:** owner role check and grant via Lovable Cloud (`docs/release/batch214-admin-access-states-v1.md`), ISS-042.

## 2026-11-06 (Batch 213 — secure scanner diagnostics RPC, PR #225)

- **Landed on branch (stacked on #224, not merged):** the admin-only, read-only RPC `get_ops_scanner_diagnostics_v1` (migration `supabase/migrations/20261106200000_ops_scanner_diagnostics_read_v1.sql`, **not applied**), wired into `/admin/operations` through `src/lib/ops/diagnostics.ts` and `readScannerDiagnostics`. A Deno Postgres integration test was added to the CI job `Screener Deno regressions`, with simulated Supabase default grants. PR https://github.com/Holagpt-ai/hedgefun-insights/pull/225, code head `ed69dae3`. **Deployment state checked:** none. **Open:** first real-database run is CI on #225; Lovable Cloud apply needs separate approval. Runbook `docs/release/batch213-secure-scanner-diagnostics-v1.md`.

## 2026-11-06 (Batch 212 — Operations Control Center V1, PR #224)

- **Landed on branch (not merged):** `/admin/operations` is a read-only, admin-guarded page. Typed source adapters live in `src/lib/ops/sources.ts` and never throw. Pure classifiers cover status roll-up, session-aware freshness, the scanner tab matrix, job outcomes, CPU vs ordinary runtime failures, the worker checkpoint, source parity vs runtime identity, and redaction. PR https://github.com/Holagpt-ai/hedgefun-insights/pull/224, code head `836bc07c`. **Deployment state checked:** none (local checks only). **Open:** job, lease, and Edge log visibility needs an approved admin read RPC (proposed Batch 213). ISS-041 recorded. Pre-existing MCP bundle drift on `main` noted. Runbook `docs/release/batch212-operations-control-center-v1.md`.

## 2026-11-06 (Batch 211 — continuity + monitoring docs, PR #223)

- **Docs only (no activation / no deploy):** `docs/PROJECT_MEMORY.md` adds **GitHub ↔ Lovable Source Synchronization** (controller, separation from Vercel/Fly/Edge/SQL, recovery, editor SHA independence, monitoring expectations). `docs/DEPLOYMENT_STATUS.md` adds Batch **211** verified-baseline table; per-run history via **GitHub Actions artifacts**. `docs/release/batch211-lovable-source-forward-sync-v1.md` adds **Acceptance criteria**. `docs/ISSUE_REGISTER.md` and `docs/SESSION_HANDOFF.md` align **ISS-040** (open until automatic source sync verified end-to-end).

## 2026-11-06 (Batch 211 — PR #223 security closeout, not activated)

- **PR #223 (branch `cursor/batch211-lovable-forward-sync-v1`):** apply authorization is enforced inside exported `synchronize()` (production pair requires `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true`; disposable `cursor/_batch211_e2e_*` pair requires `STOCKSIST_LOVABLE_SYNC_TEST_MODE=true`). `batch211-github-e2e.mjs` aborts if disposable refs already exist on `origin`, uses a second pair (`*_main_b` / `*_integration_b`) for idempotency so mid-run deletes are not required, deletes only refs this run created, and TEST_4/TEST_6 matrix lines label unit/static vs remote GitHub evidence (workflow text via `git show` from `origin/cursor/batch211-lovable-forward-sync-v1` when the checkout is a disposable main tip; override `STOCKSIST_BATCH211_WORKFLOW_REF`). No activation variable change, no merge, no deploy.

## 2026-11-06 (Batch 211 — source-sync controller PR, not activated)

- **Proposed, not merged/activated:** `.github/workflows/lovable-source-forward-sync.yml` and `scripts/lovable-sync/` add a read-only default GitHub `main` → Lovable integration-branch health check, gated ordinary fast-forward source merge after **separate owner activation**, known-overlay preservation, fail-closed conflict/drift handling, bounded races, and disposable Git fixtures. Output artifacts under `.lovable-sync-verify/`. No production backend, deployment, SQL, cron, Vercel or Fly changes. Runbook `docs/release/batch211-lovable-source-forward-sync-v1.md`; tracking **ISS-040**. Current main `88de3533` includes merged PR #222; integration `3ec5f7cd` contains it. Git sync alone does not close ISS-028/ISS-039.


## 2026-11-06 (Batch 195.1 — issuer headline attribution)

- **Catalyst cards** (PR **#222**, badge **`dad9afac`**, trust-safety **`4f699897`**, not merged): a headline is a direct issuer event only when that company or ticker is the opening subject. Later mentions, including ACAD versus Recursion/Viatris earnings and ORCL versus Arm, stay related-symbol evidence and are not ranked or labeled as that symbol's earnings. Generic tokens such as "pharmaceuticals" and "holdings" no longer match by themselves. The Polygon source badge and the event-category label now share one rule: GlobeNewswire, Business Wire, and the other verified wires display as **Press Release** only for a direct issuer row; Motley Fool, Zacks, and other editorial `company_news` stay **News**. A related or unverified association does not receive those direct-issuer labels. **Trust-safety follow-up:** for non-authoritative providers, missing attribution no longer maps a wire-style source to **Press Release** by default; `CatalystDetailPanel` omits issuer EPS and surprise Market Facts when the row is a related or unverified issuer association. Client and Deno attribution/precedence mirrors updated. The label change is the Vercel frontend bundle. Edge Functions that import the shared attribution code are listed in the runbook and are not deployed from this PR. No migration, production row edit, feed change, cron, Fly, or Vercel operation. Runbook `docs/release/batch195-1-issuer-headline-attribution-v1.md`. **ISS-028** stays **OPEN**.

## 2026-11-06 (Batch 191.1 — Gappers split-scale evidence)

- **Gappers tab evaluation:** **`split_scale_suppressed_count`** accounts for symbols whose gap is **null only** because **`impliesSplitScale(regular, reference)`** fired — no longer inflates **`unresolved_gap_input_count`** or blocks **`evaluated`** when that is the sole remaining class. Helper **`gapSuppressedOnlyBySplitScaleGuard`** in shared `selection.ts`. Staged **`gappersAccum`** + **`deserializeMergedArtifacts`** compatibility (defaults missing counter to 0). Client parser / validated-zero helper updated. Runbook `docs/release/batch191-1-gappers-split-scale-evidence-v1.md`. **Deploy:** **`sync-screener-data`** Edge after merge (**Lovable Cloud**). **ISS-024** / **ISS-034** remain **OPEN**.

## 2026-11-06 (Batch 210 — PR #220 CI dependency fix)

- **`.github/workflows/unified-release-control-verify.yml`:** `actions/setup-node@v4` (Node **24**, npm cache) and **`npm ci --ignore-scripts`** before `ci-verify.mjs` so locked `ajv` deps resolve on a clean checkout.

## 2026-11-06 (Batch 210 — Unified Release Control V1, git-only)

- **Unified Release Control V1** (Batch **210**): JSON Schemas for **release_intent** and append-only **deployment_attestation** (validated with **Ajv** in `scripts/release-control/validate-release-manifest.mjs`); example historical manifest for **Batch 190.16** — **Nov 6 reported** owner checkpoint (**`sync-screener-data`** Edge **v516**, six consecutive natural premarket runs) under `historical_evidence.production_checkpoint_2026_11_06` (`batch210.example.190.16.historical.v1.json`); deterministic Edge import-closure SHA-256 from **git objects only**; `workflow_dispatch` workflow passes **`URC_MANIFEST_PATH`** via `env` with **`permissions: contents: read`** (no shell interpolation of workflow inputs); `ci-verify.mjs` path allowlist; runtime verification stays **UNKNOWN** for manual attestations; append-only integrity check (`git rev-list --count` per file). Node tests `npm run test:release-control`. Runbook `docs/release/batch210-unified-release-control-v1.md`. **ISS-039** tracks gap between git provenance and live platform digests. **ISS-034 OPEN** / **Batch 191** unchanged. **Does not** merge or deploy production.

- **Session recovery note:** uncommitted `src/lib/screeners/screener-radar-intraday-overlay.ts` changes were **reverted** to match `main` — **unrelated** to Batch 210; do not restore without separate review.

## 2026-11-05 (Batch 190.15 documentation closeout)

- **Docs-only continuity** (PR **#218**): records reported **Batch 190.15** production activation (PR **#217** → **`3c810c4b`**), dual migration-ledger facts (Git `supabase/migrations/`, Lovable Drizzle **idx 68**, no `schema_migrations` row), Nov **5** screenshot observations, **ISS-034 OPEN**, PR **#212** / **#215** merged with verification outstanding. No application or deploy changes.

## 2026-11-04 (Batch 190.15 — merged and reported activated)

- **Batch 190.15 / slim staging RPC payloads** (PR **#217** → **`3c810c4b`**, base **`1b7d86d6`**): advance, atomic publish, and publish-record return `control` instead of the full job JSON (~2.35 MB `all_tickers` in staging; ~**8.60 MB** full RPC response reported in production). Claim stays full. Finalize baseline drift reads state identity only. **Reported activation:** Lovable Cloud **`sync-screener-data`** Edge **2026-11-04**; canonical SQL `supabase/migrations/20261104230000_screener_sync_slim_control_json_v1.sql` applied via Lovable Drizzle **ledger idx 68**; **`supabase_migrations.schema_migrations`** has **no** matching version row (record only — do not backfill ledgers). Compact **`control`** ~**407 bytes**. First natural post-migration generation **85** rows, six tabs, **7/7** chunks. Runbook `docs/release/batch190-15-slim-staging-payload-v1.md`. **ISS-034 remains OPEN** pending **Batch 191** RTH/AH acceptance — one successful generation is not permanent CPU proof.

- **Batch 195** Catalyst / Watchlist / Radar issuer-trust acceptance (PR **#212** → **`5d6399de`** merged): Radar recent-news headline gate tightening; runbook `docs/release/batch195-issuer-trust-acceptance-v1.md`. **ISS-028** not closed — authenticated prod **NOT VERIFIED**.

- **ISS-037 / screener free float** (PR **#215** → **`3bd3ee68`** merged): verified free-float display path; runbook `docs/release/batch-iss037-screener-float-enrich-v1.md`. **Production verification NOT VERIFIED** — do not assume Vercel or Edge deploy.

## 2026-11-04 (Batch 190.14 — release-safety revision, in review)

- **Batch 190.14 / CPU-safe staged finalize** (PR **#216**, base **`3bd3ee68`**): Nov **4** production **HTTP 546** on finalize before publish (`sync-screener-data` v506). Release-safety pass: G/L qualify fast-path + chunk `volumeActive` for extended evidence; `build_evidence` stage; finalize stage **enter/exit** logs; **await** day-trade qualification capture after `completePublish`. Final corrections: session fixtures 07:35 / 12:45 / 16:20 ET asserted with `resolveSyncSessionKind`; RPC timing serializes representative rows and evidence; rollback source is git **`3bd3ee68`** (not a promised Edge revision id). Lovable Edge CPU constraint and post-launch Fly contingency recorded in `docs/PROJECT_MEMORY.md`. **190.12 SQL and 190.13 cron normalization already deployed — do not reapply.** Runbook `docs/release/batch190-14-cpu-safe-finalize-v1.md`. Merged as **`1b7d86d6`**. Edge deploy of that revision is separate from Batch 190.15.

Application history below is a map of `main`, not a claim that each merge was deployed. Deploy facts belong in `docs/DEPLOYMENT_STATUS.md`.

## Documentation-only continuity reconciliation (2026-10-27)

- PR **#185** merged at **`4757b9de`**: Master Reset V3 + continuity (`master-reset-2026-10-27.md`). PR **#184** docs at **`e65746ab`**; PR **#174** closed without merge. October 27 observations in issue register; no production deploy implied.

## Unreleased

- **Batch 190.13** Cron `{}` body normalization (PR **#214** → **`2edaabfc`** merged): production pg_cron `{}` normalized to `{ action: "cron" }`. Runbook `docs/release/batch190-13-cron-body-normalize-v1.md`. **Reported deployed** with Batch **190.12** — do not reapply.

- **Batch 190.12** Stale finalizing recovery (PR **#213** → **`fce9b95b`** merged): migration `20261104120000` + `reconcile_screener_sync_staged_publish_v1`. Runbook `docs/release/batch190-12-stale-finalizing-recovery-v1.md`. **Reported deployed** Lovable Cloud — do not reapply.

- **Batch 196.2** Day Trade / scanner presentation parity (PR **#211** → **`0db6063f`** merged): status rail reports distinct momentum-qualified vs full Five Pillars (freshness-inclusive) counts; Unusual Volume row evidence names prior-session ≥4× vs time-adjusted RVOL ≥2× without mislabeling; focused Vitest regressions; **ISS-037** (screener free-float **NOT VERIFIED**).

- **Batch 196.1** Scanner numerical integrity & volume provenance (PR **#209** → **`797cc615`** merged). Fly `stocksist-radar-v22-worker` **v46** deployed 2026-11-04 (`deployment-01M6K5GH34NZCA1C5Y45AWPVHZ`, digest `sha256:9f29e7cd2c13b6acb306b153e3468f86edf348794e492c5e4d7dad17abfbee47`). Rollback image remains v45 `deployment-01M5CRQST4MR22JBA8AJK972H2`. Runbook `docs/release/batch196-1-scanner-numerical-integrity-v1.md`. Live acceleration-value acceptance **NOT VERIFIED**. **ISS-034** unchanged.

- **Batch 192** AM Inbox metadata + AI Brief evidence cutoff (PR **#208** → **`f1f0121b`** merged): strip internal `__RVOL_*` labels from continuation UI; bound AM headline/direct-catalyst evidence to `source_checked_at` (missing or invalid `published_at` fail closed for direct catalysts; before-open earnings unchanged); tighten initial late-session loading gate. Cached AM brief rows are served unchanged until material regeneration — no production data reset. Runbook `docs/release/batch192-am-inbox-ai-brief-integrity-v1.md`. **Vercel production and Lovable Cloud `generate-daily-brief` Edge deploy reported complete** for Batch 192 scope. **ISS-025** visual acceptance still **NOT VERIFIED**.

- **Batch 191** Scanner release acceptance + continuity synchronization (docs-only, PR **#207** → **`a5df10d8`**): continuity docs and master backlog synchronized to GitHub `main` `7e456ace`, reported Nov 1 deployment/integration source `ccb4055b3f8b84c46fa38529844150c140638705`, and Nov 2 naturally scheduled premarket PASS evidence (seven consecutive successful publications; latest row counts 60/62/63; no new recorded `http_409` in that window). **ISS-034 remains OPEN** pending regular-session and after-hours acceptance.

- **Batch 190.11** Staged publish RPC diagnostics (PR **#206**, branch `cursor/iss-034-publish-error-surface-19c6`): Edge `formatStagedPublishRpcTransportFailure` sanitizes PostgREST `code` / `message` / `details` into bounded `failJob` reasons; **no SQL migration** (preserves publish RPC transaction rollback). Stacks on Batch **190.10**. **Merged on `main`; November 1 `sync-screener-data` deployment is reported complete** (deployment source `ccb4055b3f8b84c46fa38529844150c140638705`). **ISS-034 P0 OPEN.**

- **Batch 190.10** Scanner publication integrity + HTTP 409 root-cause preservation (PR **#204** → **`ed4fbd8d`**): Day Trade Radar publish-eligible volume/ratio filter before volume-first top-20; continuation error overwrite fix. Runbook `docs/release/batch190-10-scanner-publish-integrity-v1.md`. **Merged to `main`; included in the reported November 1 `sync-screener-data` deployment source** (`ccb4055b3f8b84c46fa38529844150c140638705`). **ISS-034 P0 OPEN.**

- **Batch 190.7** Staged finalization exception recovery (PR **#200**): allowlisted finalize diagnostics, atomic CAS lease release RPC **`20261030220000`**, uncertain `http_*` dispatch preserves leases, reconciliation for recorded publish rows. Documents 2026-10-30 ~20:15 UTC incident; root throw not reproduced. **190.6** applied/deployed Lovable; **190.7** migration/Edge deployed, Gate 4 FAILED at `build_rows`. **ISS-034** OPEN.
- **Batch 190.6** Staged finalization abort diagnostics (PR pending): migration `20261030210000_screener_sync_abort_diagnostics_v1.sql`; persist `prior_generation_retained` / `newer_generation_live` on staged abort without changing scanner or publish decisions. Gate C observations documented; historical aborts remain NULL. **ISS-034** unchanged.
- **Batch 190.5** Staging RPC ACL hardening (PR pending): migration `20261030193000_screener_sync_staging_rpc_acl_hardening_v1.sql` revokes anon/authenticated EXECUTE on five remaining staging RPCs; disposable PG bootstrap simulates Lovable direct grants. **ISS-034** unchanged.
- **Batch 190.4** Staging advance RPC ACL correction (PR pending): migration `20261030183000_screener_sync_staging_advance_acl_v1.sql` revokes PUBLIC/anon/authenticated EXECUTE on six-arg `advance_screener_sync_chunk_v1`; **service_role** only. Lovable apply required before Gate B; **ISS-034** unchanged.
- **Batch 190 release gate** CPU-safe staged screener sync (PR **#196**, branch `cursor/batch190-cpu-safe-screener-sync`): Architecture A — chunked Edge + CAS staging RPCs; atomic `publish_screener_sync_staged_generation_v1` with **fail-closed** staged handler (no replace+record fallback); **Postgres 16 mandatory CI** (`screener-deno-regressions.yml` + `screener-sync-pg-test-setup.mjs` + 11 integration tests). Migrations **not applied**; **ISS-034** remains open until production publish verified.
- **Master Continuity Sync V4** (PR **#195** → **`4eaa8504`** / doc head **`b98e2724`**): master backlog `docs/release/STOCKSIST_MASTER_PENDING_BACKLOG_2026-10-28.md`.

## 2026-10-31

- **Batch 190.9** Weekend session classification (PR **#203** → **`f74b7c83c332fad8e1109c69fe3f877b7a533ee1`**): `resolveSessionSchedule(null)` closes Saturday and Sunday before the weekday open fallback; invalid matching weekend exception rows stay closed. Valid exceptions still win; invalid weekdays keep the historical open fallback. Not a 23×5 open. **Merged to `main`; Lovable Edge NOT deployed.** CAS and freshness checks unchanged. **ISS-034 P0 OPEN.**

- **Batch 190.8** observation-session guard (PR **#201** → **`b720106771950b7ed90c81d53f3ce2f196e35c49`**): Day Trade Radar rejects unresolved observation sessions before volume-first top-N. **Deployed Lovable `sync-screener-data` 2026-10-30 23:54:35–23:54:46 UTC** (source SHA-256 `7bf8c45d…c32d6`). **Gate 4 passed 2026-10-31 01:08 UTC** (three consecutive six-tab publications). Last success **03:20:02 UTC**, 110 rows.

- **Batch 190.8 Gate 4 pass and Saturday regression (continuity docs):** PR **#202** → **`56816bd54778541fff3ec5fb076f03cf5e73dd75`**. Records Gate 4 pass, last success **03:20:02 UTC**, and subsequent **`http_409`** / **`prior_generation_retained`** regression through ~**21:35 UTC**. Pre-pass **23:55 UTC** snapshot preserved in `docs/DEPLOYMENT_STATUS.md`. No application or Edge deploy.

## 2026-10-28

- **P0 CPU mitigation** merged (PR **#194** → **`1398d16a`**; implementation core **`268ffabc`**, PR branch head **`f3a2d23e`**): bound session-volume cache, `selectMainUniverseTabs`, staged benchmark, parity tests. Runbook `docs/release/p0-screener-cpu-publication-v1.md`. **Deployed Lovable `sync-screener-data` 17:29:52 UTC** — submitted source SHA-256 `cfd9032b…cc3af`, 37-file closure SHA-256 `c3a70628…8a167`. **Publication failed** — **17:30 / 17:35 UTC** **CPU Time exceeded**; **ISS-034** **open**.
- **P0 D1** Extended-hours screener volume integrity merged (PR **#193** → **`4f7c10db`**). **Lovable Edge deployed** (fingerprint SHA-256 `23980c312052a4cb5de5be12e3a32b178e1d1fa8104c39f384e02f13845e6f03`). **Premarket live acceptance pending.**
- Batch **189** Homepage final cleanup merged (PR **#192** → **`68092518`**): AI Trader off homepage, market clocks, live session countdown, Market Pulse disclosures.

## 2026-10-27 (Batch 188)

- Batch **188** Mobile dashboard & Journal reliability merged (PR **#191** → **`dc965d2d`**): Journal loading/error/stale recovery (incl. 188.1 hydration fix), AI Brief mobile preview, Risk skeleton guard, Carryover progressive disclosure. Runbook `docs/release/batch188-mobile-dashboard-journal-reliability-v1.md`. Authenticated Android acceptance **NOT VERIFIED**.

## 2026-10-27 (continued)

- Batch **187** Earnings intelligence merged (PR **#190** → **`d86e0c69`**): dedicated calendar fetch, market-impact ranking, truncation disclosure, timing ingestion; Vercel deploy **SUCCESS**. Edge activation sequence in `docs/release/batch187-earnings-intelligence-v1.md` — **NOT APPLIED** in Cursor; revision ids **UNKNOWN**.
- Batch **186** AM Inbox continuation merged (PR **#189** → **`d3cec11f`**): parallel handoff RPC, refresh-failure UX, workspace decouple; 3,131-row tests. Authenticated UI **NOT VERIFIED**.

## 2026-10-27 (integration)

- Lovable preview Edge type parity merged (PR **#188** → **`b69d7444`**). Integration branch forward-sync **`a03407c2`**.

## 2026-10-27 (continued)

- Batch **185 / 185.1** Scanner evidence & input reliability merged (PR **#187** → **`e662c928`**): honest `publication_confirmed` reconcile, partial evidence parse, guarded legacy evidence PATCH + persistence telemetry. Runbooks `batch185-scanner-evidence-v1.md`, `batch185-lovable-production-verification-checklist.md`. Lovable read-only Oct 27: **115 rows**, six tabs evaluated, 5-arg RPC + evidence **PASS**; migration ledger / Edge revision **UNKNOWN**.
- Batch **184 / 184.1** Mobile navigation stability merged (PR **#186** → **`0fa177dd`**): late-session sessionStorage batch/skip; bounded RPC/Radar timeouts; deferred handoffs + same-destination nav guard; `buildLateSessionPriorityEvaluation` (850-pool regression); expanded handoff pagination. Runbook `docs/release/batch184-mobile-navigation-stability-v1.md`. Authenticated mobile acceptance **NOT VERIFIED**.
- Batch 174/175 Monday scanner + Inbox continuation merged (PR **#183** → **`13a018a9`**): acceptance matrix, Batch **175** criteria, Penny Continuation classification.
- Batch 175 Tuesday production acceptance (docs): production RPC verified Monday **2026-10-26** handoffs for AM **2026-10-27** — `batch175-tuesday-production-acceptance-2026-10-27.md`; read-only probe `scripts/ops/batch175-readonly-handoff-probe.mjs`.
- Batch 183 Desktop Day Trade Radar workspace tabs V1 merged (PR **#182** → **`3ef97ee1`**): desktop tabbed workspace (Live Radar, Momentum, Historical, Signals, Settings); mobile behavior unchanged.
- Batch 182 Five Pillars Qualification Transparency V1 merged (PR **#181** → **`0542ee10`**): per-pillar evidence in Radar detail, lifecycle from persisted qualification state, `five-pillars-transparency.test.ts`. No migrations or Edge deploy.
- Batch 181 Catalyst + Watchlist Source Integrity V1 merged (PR **#180** → **`aae43f98`**): live attribution reconciliation on hydrate, shared tier/source presentation, Radar recent-news headline gate, watchlist company_event mismatch labeling, regression suite `batch181-catalyst-watchlist-source-integrity.test.ts`. No ISS-006 activation, no Edge deploy.
- Batch 178 Scanner session integrity V1 merged (PR **#179** → **`7c2bf094`**): premarket and after-hours mover rows require a timestamp inside that session; extended volume uses minute accumulation and stays blank when missing; regular `day.v = 0` remains missing. Runbook `docs/release/batch178-scanner-session-integrity-v1.md`.
- Batch 180 Public navigation & UX integrity V1 merged (PR **#178** → **`d4095c86`**): trending, heatmap, IPO screener, and symbol lookup canonical nav, watchlist auth handoffs, delayed-data copy, heatmap export/timeframe honesty; trending volume-only ranking (no fabricated views/SEED), heatmap universe label; tests in `batch180-public-nav-ux.test.ts`.
- Batch 179 Public website & conversion V1 merged (PR **#177** → **`dc42cfe5`**): canonical stock detail links, auth-gated historical Radar and watchlist handoffs, delayed-data copy on homepage/stock SEO; Vercel deploy SUCCESS.
- Batch 177 Lovable forward-sync & continuity alignment: integration branch forward-merge to `e4801e81`; PR **#176** merged at **`1002c682`**; no Lovable publish from Cursor.

## 2026-10-25

- Batch 176 Catalyst intelligence distribution bridge V1 merged (PR **#175** → **`788b1b93`**): eligibility, projection, collision-safe dedupe, disabled-by-default dry-run writer. **ISS-006** production activation still pending.
- Batch 173 Watchlist & Historical Handoff Integrity V1 merged (PR #173 → `28cbcc9e`): symbol/securityId handoff guards; regression tests. Supersedes the earlier Batch 177 watchlist-only plan.
- Batch 172 Catalyst Source Coverage V1 merged (PR #172 → `93a3c35d`): IR/events metadata, source-evidence contract, intel-layer metadata persistence/projection; public `catalyst_events` upsert still deferred. No Edge deploy or source activation in git.
- Batch 171 continuity correction: original ten Lovable scanner warnings restored in `docs/release/lovable-scanner-reliability-warnings.md`. npm and deploy findings stay on ISS-015 through ISS-019. npm override `tinypool@2.2.0` (0 critical advisories), vite/vitest/@vercel/functions pins, additional public-route code splitting, Lovable October 24 warning register, next-batch register 172–175.
- Security, performance & Monday readiness V1 (PR #170, merged `dd490ae5`): npm audit 42→21 without `--force`, `react-router-dom@6.30.6`, route lazy loading (~2,656 kB entry vs ~3,461 kB baseline), Browserslist DB refresh, middleware investigation deferred (ISS-018), Monday scanner runbook + read-only ops script. **ISS-015** open.
- Scanner live-market acceptance V1 (PR #169, `58aed1b1`): reconcile Polygon `day.v=0` as missing volume (`polygonSnapshotVolume`); acceptance report `docs/release/scanner-live-market-acceptance-v1.md`; ISS-020. Live RTH sign-off deferred.
- Momentum Radar + Catalyst Discovery V2 (PR #168, `b735073b`): market-moving Catalyst filters and priority sort, Radar catalyst association labels, momentum workflow routes. Vercel production js **`index-Drz78K0e.js`** observed 2026-10-24. **ISS-015** open.
- Scanner + catalyst intelligence integration V1: SEC taxonomy labels on Screeners and Radar, Catalyst tab **SEC EDGAR** filter and `matchesCatalystFeedCategoryFilter`, verified zero volume preserved in market-mover ordering, Radar/Action Center symbol handoffs, and documented worker/client catalyst boundary. Vercel SPA deploy pending; Fly worker image unchanged. **ISS-015** remains open.
- Edge Function release and rollback procedure for Lovable Cloud (`docs/release/edge-function-release-lovable.md`); git SHA on `main` is distinguished from live Supabase Edge revision. **ISS-015** remains open.
- Recover AI Analyst Catalyst Evidence Depth V2, bounded chat catalyst delivery, and financial-fact extraction from `68c88114`, `2f22387b`, and `ed75aa71`. Official attribution now requires the asked symbol, events older than 45 days stay historical context, and priority facts need a source URL. Closes ISS-001 in git. `chat` is not deployed (ISS-015).
- Record October 24 Vercel findings as reported investigation items: 42 npm vulnerabilities (3 critical, 25 high, 13 moderate, 1 low), a production JS bundle of about 3.45 MB, a deprecated Vercel Edge middleware runtime, and outdated Browserslist data (ISS-016 through ISS-019). These are not confirmed production exploits.

## main through 9e1a9538 (2026-10-24)

| SHA | What landed |
| --- | --- |
| `9e1a9538` | PR #165. Lovable Cloud as managed Supabase operator; platform ownership in project memory and agent instructions. |
| `10723434` | PR #164. AI Analyst catalyst evidence depth V2 and bounded chat delivery. |
| `03449198` | PR #163. Project memory, architecture docs, issue register, session handoff, integrity checks, Lovable branch roles, and the historical Gate I.3 activation record. |
| `63957b31` | PR #162. Lovable-generated MCP artifacts aligned with the reviewed integration tip. |
| `ed3a3728` | PR #161. `main` reconciled with Catalyst V2.1 and Gate I.3 integration, including SEC circuit-breaker migration `20261024153000`. |
| `d835f704` | PR #156. Gate I SEC EDGAR recurring ingestion lease, telemetry, and dedupe. |
| `8d9232fd` | PR #155. Gate H.1 SEC remediation RPC privilege hotfix. |
| `56f6a057` | PR #154. Gate H SEC V1C historical misattribution remediation. |
| `9243c603` | SEC filing attribution integrity V1. |
| `d8d68231` | PR #152. Batch 37.1 cache-before-quota ordering. |
| `e22a8361` | PR #151. Batch 37 shared live market-data cache. |
| `3e730139` | PR #150. Batch 36 SEC activation readiness and verification tooling. |
