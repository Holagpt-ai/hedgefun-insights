## 2026-12-29 — SEC-01 Calendar recovery and QT-03 genuine replay closeout

- **SEC-01 Calendar filing visibility: CLOSED for the reported Dec 28 defect.** Existing #410 Vercel production release `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` recovered without further changes. Signed-in live Calendar shows 27,465 displayed month catalysts, 1,265 deduplicated Dec 28 events, ADTN Form 8-K with SEC EDGAR source and linked accession `0001193125-26-508891`, and “Show more events (20 of 1265).” The public HTTP RPC separately returned 200, 500 rows, total 1,274 in 3.65 seconds. The prior transient retrieval error was not reproduced; its precise transport cause is unverified. No new patch, release, or SEC ingestion/checkpoint/scheduler changes.
- **QT-03 genuine filled offline replay: PASS / CLOSED.** Earliest retained qualifying SGOV VWAP_RECLAIM event `13412070-b1cc-4581-9d53-5aae0cc7ecfd`, event 18:42:00 UTC, detection 18:57:04.428 UTC, price/HOD 100.39, VWAP 100.38675013729059, LOD 100.38; production capture telemetry Polygon/delayed/non-stale with complete geometry. Canonical adjusted minute tape HTTP 200 at 19:15:29 UTC; 270 regular-session bars from 14:30 UTC through completed 19:00 UTC, preselected replay horizon, every bar at least 15 minutes old. Provider delay response header was `unknown`; not treated as an entitlement claim. December 11 account dashboard previously reported Stocks Starter; Massive's published plan independently lists delayed minute aggregates (https://massive.com/pricing). Current account subscription and redistribution license were not freshly reverified; no licensing/real-time activation. Provider reference returned XNYS, confirmed by issuer (https://www.ishares.com/us/literature/press-release/blackrock-exchange-transition-pr-stamped.pdf); ordinary NYSE session hours from https://www.nyse.com/trade/hours-calendars.
- Native worker from current main, Nautilus 1.231.0, run `a30d2eea-351b-4734-ae73-17f99b06fa78`: BUY 124 @ 100.39 at 18:58 UTC, SELL 124 @ 100.38 at 19:00 UTC (replay_end, not market close); fee 0.62 per fill; gross -1.24, fees 1.24, net -2.48, ending cash/equity 24,997.52, no remaining position, zero rejected signals, eight lifecycle events and reconciliation true. Independent arithmetic matched. Capture/export/result SHA-256 respectively `43a9ddd3398e778cb010783d7eec33b8d4e83c926aab92bb88d4e6dc7133c6e0`, `5bf2cd6d0f75699409fd556b3341a036e87392507e11788a512b3aab3d0430c0`, `ecbc6b8e39c0db5e91f792851c5cd389c9969978a9791802f745bd537bf5c9ba`. Tape SHA-256 `f85711b954b4ff8410d4440ac7f7ec7686ca670eb3ae70b798e4feef29f7e7c9`; raw licensed input not added to repo. Existing migration is already live; do not reapply; managed ledger registration remains separately unverified. No hosted worker, AI Trader activation, broker, or actual money movement.

## 2026-12-29 — SEC-01 and QT-03 release status

- PR #410 squash merge `73e64fe7d02ddd0bcbaf288603c46504fbeeb9fe`; Vercel production `dpl_8XxB9SewZdNjC4vu3v7pPTZgJJae` READY. Live Dec 28 Calendar now shows loading then “Events for this date are temporarily unavailable or incomplete”; filing visibility remains OPEN, not an ingestion failure. Native Lovable Cloud SQL returns all 1,274 events in 500/500/274 rows, authenticated EXECUTE true, ADTN 8-K present in offset 500, and 301 public SEC filings on Dec 28. Prior readback confirmed revision 16 active, generation 39 through Dec 28, no failures, 844 private issuer rows. Next development: isolate browser RPC/transport failure and restore display; do not replay SEC dates or mutate ingestion.
- PR #360 squash merge `d02528e0b2d89c8ad50f42a5494e54edad655139`. Migration `20261229185000_qt03_radar_replay_capture_v1.sql` passed isolated PostgreSQL RPC, retention, idempotency, ACL and cascade checks. Owner-authorized exact SQL applied transactionally via native Lovable Cloud SQL editor. Production readback: private capture table exists, RLS on, anon/authenticated SELECT false, service SELECT true, two triggers enabled, one cascade FK and **3 genuine capture rows**. Live Radar generation `24964d31-8d3a-4bc2-94f5-e17696a8ed22`, 176 candidates, delayed mode, synced 18:58:11.708 UTC. No Edge/Fly deployment or SEC change. Supabase migration ledger has no entry for this version after direct SQL; managed ledger bookkeeping remains unverified, **do not reapply this SQL**. QT-03 capture implementation/release complete; only genuine filled offline replay with independently validated bars and reconciliation remains. No AI Trader activation.

﻿## 2026-12-27 — SEC-01 Massive cutover production closeout

The managed December 24 cutover already succeeded. A read-only Lovable Cloud check on December 27 confirmed ingestion enabled at revision 16 with zero consecutive failures, recovery reconciled through December 22, and a completed bridge with 276 public and 553 private overlap records. The recorded independent December 23 official EDGAR comparison passed with 1,187 eligible accession/CIK pairs. The cutover response recorded provider `massive`, generation 1 through December 23, 307 public inserts and 536 private issuer inserts. The live database still contains those counts. The December 24 17:30 UTC scheduler record succeeded (job 52, run 611181), and the contemporaneous managed readback recorded generation 2 through December 23 after that run.

The live Massive cursor is now generation 5 through December 23, last updated December 24 at 19:00 UTC. This confirms activation and the first scheduled sync. Current filing coverage beyond December 23 is unverified. Scheduler success alone does not establish a completed provider write. No migration, deploy, replay, checkpoint mutation or scheduler change was performed in this readback. QT-03 continues; QC and SEO are deferred.

> **2026-12-13 ISS-076 (engineering, not applied):** Pending PR. **Do not reapply** `20261213170000_r12_issuer_filing_evidence_v1.sql` (already applied at ledger **97**). Apply only `20261213180000_r12_issuer_security_attribution_conflict_v1.sql` when authorized (ledger **97 → 98**), then deploy `recover-sec-edgar-gap` and `sync-sec-edgar-filings` together. Fresh **November 2** dry run required after deploy. **Baseline:** recovery **7/39**, SEC Catalyst rows **3,070**, private issuer evidence **2,165**, insertion ledger **1,924**, cumulative recovery insertions **2,616**, next **2026-11-02**, revision **15**, **82** anchors, paused, job **52** unchanged, R08 unapplied. No production ops from Cursor.
>
> **2026-12-13 ISS-075 applied (managed):** `20261213170000` at ledger **97**. `main` **`e96f8df527201af12d82d3381652b0c8b3f0364a`** (PR **#334**). November 2 dry run blocked on one false `NO_ELIGIBLE_TICKER` — ISS-076. Evidence `docs/release/r12-group2-nov02-blocked/` @ **`09ea5c53c13d2eb6689b01d78232dc52a3fa6351`** (integration).
>
> **2026-12-13 R12 operational closeout (deployed as PR #333):** Production `main` **`3659115014411a000bd896bfbdb6d610090651c0`**. Ledger **96**. `20261212220000` and `20261213140000` applied. SEC functions deployed. Recovery **2/39**, **692** insertions, **1,146** filing rows, next **2026-10-28**, revision **15**, paused. Evidence `634a423fd5eae89e99b60b508dd5b34d0cc6b129` and `5a6e083ef77710bf6d877062b0266bdbed49bd25`. October 27 snapshots `docs/release/r12-oct27-before-snapshot/` and `docs/release/r12-oct27-after-snapshot/` stay integration evidence.
>
> **2026-12-12 R12 closeout (engineering, not activated):** PR **#332**. `main` **`2375d2a1`**. Ledger **94**. Migration `20261212220000_r12_sec_gap_recovery_integrity_v1.sql` **unapplied**. SEC checkpoint **not** advanced. Edge `recover-sec-edgar-gap` remains pre-ISS-052 **v5** until owner deploy.
>
> **2026-12-12 ISS-071 (activated):** Lovable evidence **`6c8a0f68`**, **`fdf91066`**. Migration `20261212210000_iss071_revoke_anon_user_price_alert_table_grants_v1.sql` applied **2026-12-12 21:48:55 UTC** (SHA-256 `769d30d2f6789e5c875207aec349a0014e9899820f10a3efdc70d3538f2bc561`). SQL ledger **94**. Anon table grants revoked on `user_price_alerts` / `user_price_alert_triggers`; R10 function ACLs intact. R08 payment migration **unapplied**.
>
> **2026-12-12 R10 community/alerts/media (activated):** Lovable **`30098cf2`**; migration `20261212153000` @ 20:55:23 UTC (ledger **93**). Edge 20:56 UTC (four functions). GitHub `main` **`bcbd8302`** (PR **#330** merged).
>
> **2026-12-12 R09 broker foundation (merged #327 @ `f40099dc`):**** Read-only broker contracts + Journal import + execution safety — **no deploy**, **no broker credentials**, ledger **92** unchanged. R08 merged @ **`716f666c`**; payment migration still unapplied.
>
> **2026-12-12 R08 commercial platform (merged #326 @ `716f666c`):** Provider-neutral billing Edge + migration file on `main`; **no payment activation**, ledger **92** unchanged. R07 Fly Radar **v53**; Edge evidence `841ebe77`.
>
> **2026-12-11 R07 real-time & 23×5 (merged @ `0acd2d17`):** PR **#325**; Edge `841ebe77`; Fly Radar **v53** (`deployment-01M9KPR3C2KCPEKZX4FV7KM4PK`); rollback v52 `deployment-01M9BT6RYNTHGG83QNRR859TT5`. Production delayed feed unchanged. See `docs/release/r07-managed-production-activation.md`.
>
> **2026-12-11 R06 AI reliability (merged @ `6d9ae3d4`, Lovable `9a0f9088`):** Four AI Edge functions deployed; repository closures matched. Anthropic funding + R02 acceptance pending. **No Lovable frontend publish** (MCP).
>
> **2026-12-11 R03 GTM bootstrap (merged @ `d3ad841`, Vercel):** Restores standard GTM head snippet for container `GTM-MZP5DFWF` on `index.html`. Production SPA update requires **Vercel** deploy from GitHub `main` after merge — not Lovable publish.
>
> **2026-12-11 R01 managed ops (Lovable):** MCP function **undeployed** (~14:11–14:12 UTC); ISS-058 closed. Editor `dfc37f84`, evidence commit `9cd2f863`. Integration Git `20f3d19cb42a94efa1a8b760eabc950dfeda0a4b` (sync workflow `48675925102` SUCCESS). Ledger **92** / jobs **35** unchanged.
>
> **2026-12-10 Closeout Assignment 3 (launch readiness, Cursor):** Final acceptance report + authenticated checklist; **CONDITIONAL GO**; GitHub `main` `8f002d1f` (PR **#322**). See `closeout-assignment-3-final-production-acceptance-report.md`.
>
> **2026-12-10 Closeout Assignment 2 (executed @ Lovable `0cf6c5fb`):** Catalyst campaign **PASS** — 250 evaluations, 0 public writes, cursor `2026-10-06T17:45:03.831217+00:00` / `d0a51705-c118-4824-968a-b8c383bdf669`. Evidence `closeout-assignment-2-catalyst-activation-report.md` + `closeout-assignment-2-evidence/`.
>
> **2026-12-10 Closeout Assignment 1 (Lovable executed, evidence `516c354c`):** Four Edge functions @ main `d976c7ca` deployed; repo closures matched; INTU `intel:v1:701edd3e…` **deleted** (1 row); **12** public `intel:v1:` rows remain; IR runtime accepted; news/events unscheduled. Report `closeout-assignment-1-managed-production-release-report.md`. Runtime version ids unavailable (rollback by git source). **Vercel** @ `d976c7ca` (`index-uhCp0-U8.js`).
>
> **2026-12-09 Assignment 1 (merged @ `3c9b99d0`, Vercel deployed):** Operations provenance, scanner freshness classification, and Radar publication diagnosis. SQL ledger **92**, Radar Fly **v52** (rollback **v51**). Penny publisher **enabled** (Assignment 2); other nine optional gates remain off.
>
> **2026-12-06 FINAL-07.5 Fly scanner worker:** **`stocksist-radar-v22-worker` v51** — image `deployment-01M9652AQDPDSKT69HHYQWN4A7`, digest `sha256:5ee8f961e27de43f205e038eebb425fbc9cec2dda19329121b5142e241f09f17`. Source **`db14c713`**. Rollback **v50** `deployment-01M7QXBMQERTR1FCQZVCT4V00M`. Closed-session health OK; RTH acceptance pending. Report: `final-07-5-fly-scanner-worker-deployment-report.md`.
>
> **2026-12-06 FINAL-07.3/07.4:** SQL ledger **91**; bridge **v327**; scanner **v553**; `main` **`db14c713`** (PR **#313** merged). MCP undeployed.
>
> **2026-12-05 FINAL-07 Lovable activation (PARTIAL, superseded):** ledger **85→89**; bridge blocked at execution time; see later v327 deploy.
>
> **2026-12-05 FINAL-07 (Git sync):** `main` **`e60ef2ca`**; integration tip advanced through **`86b9130f`** lineage. Vercel Production **`8314318720`** @ `e60ef2ca`.
>
> **2026-12-05 FINAL-06 (merged @ `e60ef2ca`):** Penny Continuation publisher + AM Inbox; catalyst intel distribution dry-run path; Fly penny producer source. **`PENNY_CONTINUATION_PUBLISH_ENABLED` off**; penny SQL **not applied**. Campaign **halted**; run **#20** unauthorized.

> **2026-12-05 FINAL-05 (merged @ `73498b03`):** account-delete/export, newsletter dispatch (disabled by default), SEO/Account UI. **Production activation pending** per `final-05-account-newsletter-public-platform-v1.md`.

> **2026-12-05 FINAL-04 (merged @ `9be215e1`; activation pending):** Historical derived continuation, bridge stale-profile RPC source, post-market lifecycle (disabled by default). **SQL `20261205140000_*` + bridge deploy NOT applied** unless owner record says otherwise.

> **2026-12-05 FINAL-03 (merged @ `6705bd4e`):** zod **4.6.7**, stock quote-state, calendar TZ, economic attribution, admin analytics, AM Inbox formatting — **Vercel production** per owner record only (FINAL-02 **`91277a4b`** unless superseded). **npm audit:** **0** highs on repo lockfile.

> **2026-12-04 FINAL-02 activation (owner record):** Vercel production **`91277a4b`**; bundle **`index-B8A5VoOT.js`**; Scanner Edge **v551**; fingerprint **`d0a9b76164c5f1e16ce37bf33b999c25d37456c3a02845950022ab22037fc9cd`**; SQL ledger **85**; float **42**; profiles **1,147**; forward outcomes **35,516**; episode links **11**; historical campaign **halted**; SEC **1/39** frozen; PR **#306** SEC correction **undeployed**; PR **#297** merged.

> **2026-12-04 FINAL-01 (PR #307 merged @ `91277a4b`):** Scanner session guard, historical **`PROFILE_*`** wrapper, Catalyst SEC notice, React Router **7** / Vite **6**. SEC **frozen** post-launch.

> **2026-12-03 Batch H.2 (PR pending):** Git `main` **`e252d096`** / app **`dd5ee761`**. Lovable editor **`7923412e`**; Watchlist Edge **v362**. H.2: `chat` + SEC resume SQL file + economic runbooks — **no production cron/ingest from Cursor**. **ISS-051 OPEN.**

> **2026-12-03 Batch H.1 activated:** `dd5ee761`; Vercel prod; integration `e9ed800d`; live **`index-DfItirpV.js`**.

> **2026-12-03 FINAL CLOSEOUT (development COMPLETE; acceptance CONDITIONAL GO):** GitHub `main` **`b7cd3f3cc5741399aeecd93cfd5fcc654a0a3b05`**. PR **#299** + **#300** merged and activated. Vercel production **`success`** on `b7cd3f3c`; **`stocksist.com`** **`/assets/index-DsU7J0iH.js`**. Lovable integration **`5ee78f57`** (Drizzle `drizzle.config.ts` syntax deviation only). SQL ledger **76**, **77**, **78** applied; TRUNCATE v2 **43** tables → **86/86** unauthorized TRUNCATE denials. Edge **`sync-screener-data`** `05fd9acc…c0d0`; **`analyze-watchlist-tickers-v2`** `d090607e…2a97`. **Option B ON**; delayed-data config preserved; **1,147** profiles; campaign halted; run **#20** unauthorized. Maintenance backlog: natural-session + authenticated acceptance (`ISSUE_REGISTER.md`); **no** further dev without owner reopen.
>
> **2026-12-03 Batch G.1 (PR pending):** — **superseded** by closeout above.
>
> **2026-12-03 Batch G production activation (PR #299 merged):** GitHub `main` **`d2d84dd3`**. Lovable integration **`69b963ab`** (**SYNCED**, run **`47153508417`**). Vercel Production **`success`** @ **`2026-12-03T15:10:34Z`** (deployment **`8260046930`**); **`stocksist.com`** live manifest **`index-BY-4D7ff.js`**. **Owner still required:** Lovable SQL **`20261203153000`** + Edge **`sync-screener-data`** / **`analyze-watchlist-tickers-v2`** only. **No** Fly / historical run **#20** / Layer C / `rvol_5m` / bootstrap reapply.
>
> **2026-12-03 Batch G closeout (PR #299, not merged) — superseded:** see above.
>
> **2026-12-02 Batch G:** `main` **`80092c89`**; Lovable integration **`e73a09c`** (guarded sync **SYNCED**); manifest `batch-g-final-production-release-manifest.md`. Vercel prod bundle **≠** local build (**ISS-039**). Deploy pendings: Vercel + `sync-screener-data` only (no Fly/SQL/bootstrap).
>
> **2026-12-02 Final source closeout:** `main` **`53871c51`**; PR **#298** (local migration bootstrap + store seed fix). Behavior-profile activation **complete** (**1,147** profiles). Campaign: run **#19** retired Option B; **19/20** / **18** reconciled; **9071**/**10014**; **`DTCX`**; halt active; run **#20** unauthorized. **Layer C** and **`rvol_5m`** column migration **already applied** in production — **do not reapply**. Remaining: final inspection (Scanner/Radar, publication acceptance, Vercel/Edge where needed). Bootstrap `20260611190000_*` is **local CI only**, not production rollout.
>
> **2026-12-01 Historical Batch 2D (prod writes; no redeploy):** `main` **`8858e090`** (PR **#292**). Run **#19** failed reconciliation (worker exit **1**, DB statement timeout); halt **`incomplete_terminal_evidence`**; **19** slots / **18** reconciled; **9071** measured / **10014** uncertain; run **#20** not started. **0** machines; preflight **on**. Report: `final-closeout-batch2d-report-v1.md`.
>
> **2026-12-01 Historical 2C gate-only (complete):** **9068**/**7514** at entitlement acceptance; `final-closeout-batch2c-report-v1.md`.
>
> **2026-12-01 Historical Final Closeout Batch 1 (partial):** Run **#18** reconciled (**9065** measured); run **#19** write **not** completed (`provider_entitlement_failure`). Rollback ref **v57** preserved. Report: `docs/historical-intelligence/final-closeout-batch1-report-v1.md`.

> **2026-11-29 post-#288 gov ingest (owner-reported):** `sync-economic-calendar` deployed after PR **#288** (`main` **`a02b0133`**). BLS `sched_list` Nov/Dec HTTP **200**; **0 BLS events** persisted; Fed **FOMC Dec 9** OK; sync metadata **over-reported BLS success** until parser fix lands. Redeploy **`sync-economic-calendar`** after corrective merge.
>
> **2026-11-29 production activation closeout (owner-reported 18:13–18:20 UTC):** Migrations applied as Lovable history **0067–0073** (TRUNCATE remediation, Calendar V4 five-file bundle, `screener_results.rvol_5m`). Ledger **68 → 75**; editor commit **`e5f0a011`** (do not blindly import generated types). TRUNCATE grants **53/56 allowed → 0/56** at execution; historical **56**-combination finding preserved in docs. Economic calendar RPC HTTP **200**; anon `catalyst_events` direct reads denied. Edge deploys (reported partial fingerprints): **`sync-economic-calendar`** `c30be3f0…`, **`sync-screener-data`** `af758645…` (+ eight other authorized functions). Initial gov calendar ingest: HTTP **200** partial — Fed persisted; **BLS HTTP 404** on retired `current_year.htm` (source fix pending PR + `sync-economic-calendar` redeploy). Finnhub economic **off**; recurring ingest **disabled**. Natural scanner **`rvol_5m`** publication acceptance **pending**. **Do not** describe scanner **v530** as verified current runtime after this deploy.
>
> **2026-11-29 GitHub `main`:** **`994e3c64f9ba0a22193db5a761724e9ed66f7db8`** — PR **#287** merged (standard-tab **`rvol_5m`**). Prior **#286** Calendar V4 + TRUNCATE source on `main`.
>
> **2026-11-28 GitHub `main`:** **`547da36923e4e7b4b05f2678351e427da11e8b4c`** — PR **#285** merged (Historical execution safeguards). **Calendar V4:** source recovery in git; **production SQL/Edge still unactivated**; isolated apply per `catalyst-calendar-v4-production-activation-v1.md`. **TRUNCATE remediation** migration prepared — **not** production-authorized in this batch.
>
> **2026-11-28 GitHub `main` (prior):** **`1959c6490fee611241524023e8ee1f03fc69312e`** — PR **#284** merged (Batch 6). Newsletter Edge deploy pending Lovable; billing not activated.
> **2026-11-28 Historical safeguards (git only):** PR #281 execution-safeguard completion in flight — persistent campaign halt + terminal reconciliation; **no** Fly worker resume from Cursor.
>
> **2026-11-28 Batch 6 (git only; open PR):** Account/billing/newsletter UI + `newsletter-manage` Edge source. **No** payment activation. Deploy: Vercel frontend + Lovable Edge `newsletter-manage` / `newsletter-welcome` after owner merge.
>
> **2026-11-29 scanner 5m RVOL (git only; PR pending):** Edge finalize persists `rvol_5m` on standard-tab `screener_results` from Radar V2 (read-only DB overlay). Requires migration + `sync-screener-data` deploy before production.
>
> **2026-11-27 PR #282 + #283 scanner/brief notes:** Brief: keyed **`AIBriefCardScoped`**; no `sessionStorage`. Watchlist AI provider failures **UNVERIFIED**.

> **2026-11-27 PR #282 scanner client corrections (git only; production deploy pending):** Tab session alignment, intraday RVOL overlay on standard scanner tabs, PM Inbox early-close/3 PM gate, float partial batches, Repeat Movers terminal errors, trust-state precedence. **Source complete on branch** `cursor/scanner-market-intelligence-completion`; **Vercel production not updated** until owner merge. **5m RVOL on standard tabs:** client Radar V2 overlay in `useScreenerData` (no separate Edge `screener_results` row writer in publish path for those columns — provider coverage limits remain). Scanner Edge **v530**, Radar Fly **v50**, Option B ON, Layer C, historical worker **suspended @ BKH** unchanged.

> **2026-11-28 Historical execution safety (git only; PR #285):** Strict terminal/worker-exit reconciliation, persistent halts, restart-safe pending execution blocking (exit **5**). **No Fly deploy/scale.** Checkpoint unchanged: v57 image, machines **0**, preflight **on**, campaign **16/20**, provider **7432+7500/50000**, cursor **`BKH`**. Activation: `docs/historical-intelligence/historical-catchup-activation-procedure-v1.md`.
> **2026-11-27 Historical Intelligence completion (git only; worker suspended):** Queue starvation fix for v57 **BKH** empty-window cycling; campaign stuck-cursor halt; recurring activation procedure documented. **No Fly deploy/scale** from this batch. Checkpoint preserved: v57 image, machines **0**, preflight **on**, campaign **16/20**, provider **7432+7500/50000**, cursor **`BKH`**, durable **599 / 340,797 / 32,939**, eligible ~**4735**. Activation: `docs/historical-intelligence/historical-catchup-activation-procedure-v1.md`.
>
> **2026-11-27 GitHub `main`:** PR **#280** merged **`b0c6f46b0853e08a858c08eee8d02f359c24d1ea`** (Homepage My Assets + AI Trader nav). Homepage runtime acceptance deferred to final inspection. AI Trader shelved until 2027. Calendar remains blocked (Lovable report / safeguards). Scanner v530 / Radar v50 / Option B ON / Layer C preserved.
>
> **2026-11-27 Homepage Watchlist + AI Trader shelve (merged PR #280):** My Assets `added_at`/shared V2 cache + quote isolation; AI Trader removed from customer nav until 2027. **Requires Vercel frontend** for customer visibility of My Assets fix.
>
> **2026-11-26 Catalyst Calendar V4 merged (PR #278 @ `5d458699`); production activation BLOCKED:** Lovable stopped before SQL (ledger ambiguity + economic table `service_role` grants). Recovery migration `20261126250000` prepared; five-file runbook. Edge **not deployed**. Lovable 28-table RLS finding **pending classification**. Scanner v530 / Radar v50 / Option B ON / Layer C / historical suspension unchanged.
>
> **2026-11-26 Homepage Muse V21:** Merged **`a7ddec2`** on GitHub `main`; Vercel production deploy not re-verified here. Scanner v530 / Radar v50 / historical worker state unchanged.

> **2026-11-26 Historical Intelligence (v57 deployed; catch-up halted on repeated empty windows):** Fly app **`stocksist-historical-backfill-job`** release **v57**, image **`registry.fly.io/stocksist-historical-backfill-job:deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK`** (digest `sha256:0b8afda622271501dc71809b88ada73228f303cddb803a658874a18a8d0254ac`), source GitHub `main` **`5c99f08a`** (PR **#276** squash of `9ebb5260`). Recovery image remains **`deployment-01M5JGEZBCYDGE1KHFT8CRVS6Z`**. **Zero machines**; **`HISTORICAL_CATCHUP_PREFLIGHT_ONLY` present**. Campaign executions **16/20**; measured provider **7432** + reserved uncertain **7500** / **50000**. Eligible remaining **~4735** (unchanged after v57). Durable jobs still the pre-v57 set. Cursor stuck at **`BKH`** (runs 6–15 identical empty windows). In-flight run 16 stopped. Scanner v530 / Radar v50 / Option B ON / Layer C unchanged.

> **2026-11-25 evening (owner-verified; preserve):** Edge v530; Option B **ON**; Fly v50; ISS-043 **CLOSED**. Layer C `20261116153000` + reconcile `20261125203000` applied **direct Lovable SQL outside migration ledger** @ **19:34:12 UTC**; verification complete; publications **19:35** / **19:40** UTC (**107** / **108** rows, six tab evidence). **Ledger not marked applied.** PR pending: authenticated launch defects (Watchlist/Brief AI, screener delayed trust, Repeat Movers client) — **Vercel + Edge deploy after merge**, not executed here.

> **2026-11-25 scanner v530 + Option B ON (18:30 UTC; partial):** Eleven publications through **18:30 UTC**; Layer C activation completed later @ **19:34 UTC** (see above).

> **2026-11-25 ISS-034 finalize diagnostics (#273 on v530):** Pending PR adjusts durable `finalize_stage:*` markers between merge selection and volume baselines (Nov 24–25 opening-bell stall evidence). Production **`sync-screener-data`** remains Nov 18 deploy fingerprint `e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd`; Option B **OFF**. **ISS-034 P0 OPEN.** Deploy requires owner Lovable **`sync-screener-data`** only per `docs/SESSION_HANDOFF.md`.

> **2026-11-22 documented live state (docs only; not a new release):** GitHub main be8659df81157a8964f709cce1d4a4caacf24243. **Fly v50** deployed Nov 18 ~18:06 UTC from PR #264 / 47f2136b. Live image deployment-01M7QXBMQERTR1FCQZVCT4V00M (digest sha256:25c905c9491b1281849689dec9c211b5f67c9d3bb5f9fa786749745363d88448); healthy Radar V2 HTTP 200 writes, bridge timeout 130s; previous v49 image deployment-01M7JK8SMFV0RP648PH6VBDN4G retained as rollback reference. **ISS-049 OPEN** pending natural failure-backoff + persistence acceptance. **ISS-034 Edge-only** sync-screener-data deployed Nov 18 17:10 UTC with Option B OFF, fingerprint e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd; 17:15 UTC natural job 7/7, 103 rows, six tabs evaluated / Gappers unresolved 0; full session matrix OPEN and Edge running revision ID UNKNOWN. **AM Inbox RPC anonymous ACL fixed directly** in Lovable Cloud via the two owner-authorized statements from merged PR #265: anon EXECUTE=false; authenticated/service_role true; definer body unchanged. **Do not assert 20261118193000 migration ledger applied**: platform inspector could not safely resolve prior history; no ledger edits/replay. **ISS-044 OPEN**; Nov 22 read-only closed-snapshot count=0. More detail: docs/release/stocksist-session-handoff-2026-11-22.md.

> **ISS-034 post-deploy acceptance (2026-11-18 ~17:10 UTC; owner-reported — read-only):** Lovable deployed **`sync-screener-data`** only. Submitted-source fingerprint **`e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd`**. Option B attestation **OFF**. First natural generation **17:15 UTC**: **7/7** chunks, **103** rows published, **six** tabs evaluated, Gappers unresolved inputs **0**, no recorded continuation error/abort. **ISS-034 remains OPEN** for remaining Batch **191** matrix / multi-session acceptance. **ISS-049 OPEN** (Radar V2 replace RPC persistence — separate from screener publication). Runbook: `docs/release/iss049-radar-persistence-statement-cancel-v1.md`.

> **ISS-034 rollback exception closeout (2026-11-17 ET; Git/document only — no deploy):** Owner approved a **one-time Git-snapshot-only rollback exception** for production **`sync-screener-data`** (same class as Batch **228**). **Verified live Edge revision / platform version ID:** **UNKNOWN** — Cursor has **no** attested running-revision id; **direct binary rollback is unavailable**. **Authoritative forward Git source:** GitHub `main` **`5f00210f2d8dca9143158f17d003cb5bab0e6031`** (PR **#262** merged; includes **#260** + **#261** Option B source). **Lovable integration + editor tip:** **`b181f6089ece0aa836e34d1eb7f222cba5716062`** (`chore(sync): forward approved main into Lovable integration`). **Validated fallback Git objects (exist on `main`; neither equals live binary):** **`e7a3eaeeceec1310e941d263dd5df63fd3b76998`** (Batch **227** PR **#245** — **approved ISS-034 / scanner Edge recovery source** if a post-deploy rollback redeploy is required; Lovable must build from this commit, not “revert platform”). **`53a0ee4c5775f5f69c41164fffb74441cb8c9bf5`** (Batch **196** PR **#258** — **valid SHA**, documented **only** as pre–**ISS-024 Layer C** Git provenance; **not** the default scanner rollback for this exception). **Option B:** `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH` must be **definitively OFF** in Lovable Edge secrets (absent or not exactly `"true"`) **before** release — **UNKNOWN is insufficient**. **ISS-034 remains OPEN** until deploy + production acceptance. **ISS-024 Layer C** (migration `20261116153000`) is **separate** and **not** authorized by this exception. Exact owner steps: `docs/SESSION_HANDOFF.md` § ISS-034 Nov 17 rollback closeout.

> **Continuity checkpoint (2026-11-14, git only — not a production deploy):** GitHub `main` **`72c1a57ca9e6aa77fea5b15cc6a0ed8606f481db`** (Batch **233** PR **#251** merged November **12**). GitHub → Lovable guarded source-sync run **`43319836884`** **succeeded** (check + apply). Lovable **editor SHA** and **running Edge/Vercel/Fly identity** remain **independently unverified**. Source sync is **not** an Edge, SQL, Fly, or Vercel deploy. Friday **Nov 13 09:30 ET** scanner check **failed closed** (`prior_generation_retained` at `build_evidence`; Gappers `prerequisite_unavailable`; NHL `not_evaluated`) after **09:25** published **88** rows; **09:50/10:05** recovered. **ISS-034 OPEN**. Nov **12 20:00 ET** Radar closed park: **119** candidates, **0** closed-snapshot rows, feed **`after-hours`** — **ISS-044 OPEN**. No production writes from this checkpoint.

> **Latest production release — Batch 228, November 12, 2026, 12:18:24–12:18:34 PM ET:** Lovable Cloud reported **successful** single-function Edge deployment of `sync-screener-data` (PR #246; GitHub source `caefbe6b5e5d83582d0a69c8cf6f74bf3b0d0def`; Lovable editor `09266183e352b6a21f61acbd10d23ce91b2016f8`). Platform submitted-source/settings fingerprint: `07656eebf28569838df72838ea1f5c2026344167eb157b2728b25291bcbe3e29`. Edge version ID **unavailable** before and after; OPTIONS returned HTTP 200, but no running-revision attestation was provided. **Owner-approved one-time Git-snapshot-only rollback exception:** fallback `e7a3eaeeceec1310e941d263dd5df63fd3b76998` requires a separate redeploy and is **not** an exact prior Edge binary. No SQL/Fly/cron/secrets/frontend publish or Penny/overnight activation. Read-only 12:19 ET ledger showed 12:15 ET (predeploy) latest generation, 107 rows; **not postdeploy acceptance**. **ISS-034 remains OPEN** pending November 13 natural 09:30 ET verification. Unrelated auto-regenerated `src/integrations/supabase/types.ts` (Penny types absent until deferred migration) remains a source/UI preview typing discrepancy, not an Edge import.

> **Verified read-only live checkpoint (2026-11-09 ~09:38 ET):** GitHub `main` `c7cf47eea30a70b86a6edae03b572268d2202b15` (Batch 215 PR #227 merged Nov 7). Lovable integration Git tip **and** active project SHA `a751f7d5854114fab651f0fbd29214c3da5bff0d`. Integration is **5 commits behind main** and retains **86 Lovable-side commits**. GitHub Actions run `42378183167` read-only check passed, apply job **SKIPPED**; **ISS-040 OPEN**. Live Lovable Cloud `get_ops_scanner_diagnostics_v1(integer)` RPC **exists**, with authenticated EXECUTE, no anon/service_role EXECUTE and empty search_path. Migration ledger/application path was not inspected: no reapply authorized. Scanner 09:20 and 09:25 published 94 rows; 09:05 job was later aborted, and 09:30 7/7 finalize recorded `http_546` without publish at inspection. Latest published snapshot 09:25 ET; **ISS-034 OPEN**. Friday Nov 6 RTH 47 published / 26 aborted, AH 48 published. Saturday/Sunday each 288 aborted closed-session jobs. Batch 215 Git session gate is merged but **Edge activation UNKNOWN**. No production writes or deploys in this audit. Earlier “current” baselines are historical and must not be used as live state.

**09:42 ET log/source follow-up:** Lovable's diagnostic read found Edge runtime **version 518**, a **09:35 ET HTTP 409** for `sync-screener-data`, but no matching 09:30 HTTP 546 request record, stage-enter/exit evidence, or explicit `CPU Time exceeded` message in its sampled 14:25–14:40 UTC log window. The **database** `continue_last_error=http_546` on the 09:30 job remains confirmed. Exact runtime failure stage and CPU-vs-other-resource cause remain **UNVERIFIED**; prioritize correlating logs and bounded stage tracing, not speculative infrastructure changes. During this Lovable **plan-mode** log review, Lovable created **two Git commits altering only `.lovable/plan.md`**; the new integration **and editor** tip is `a751f7d5854114fab651f0fbd29214c3da5bff0d`, **86 commits ahead** of main and still **5 behind**. GitHub compare verified no other path changed between the previous and new integration tips. The plan artifact is a Lovable-only overlay, not a backend deployment.

> **Source-only checkpoint (Nov 6, 2026; Batch 211 PR in review, NOT activated):** GitHub `main` **`88de3533da1a8fad64e0664cb810b322ee424719`**; Lovable integration/editor **`3ec5f7cd193ff49d03782781421fcbae3bd4678e`** includes main. Automatic forward-sync is proposed with **write gate disabled** until owner approval. PR #222 is merged, but Catalyst backend Edge changes are NOT implied to be deployed; **ISS-028 OPEN**. Batch 191.1 Gappers Edge was deployed Nov 6 in a separate approved action; RTH/AH scanner acceptance (**ISS-034/ISS-024**) remains OPEN. The historical production snapshots below preserve their original evidence. No deploy/migration by Batch 211.

> **Current production snapshot (2026-11-06, Batch 190.16 reported checkpoint atop 190.15):** GitHub `main` **`3c810c4bafa36bf547d2235451a7643d9e1f7cbe`** (Batch **190.15** PR **#217** merged). **Reported Lovable Cloud (Nov 6 owner checkpoint):** **`sync-screener-data`** Edge **version 516**; six consecutive natural premarket generations (narrow window — **not** Batch 191 RTH/AH). Underlying **190.15** facts unchanged: SQL **`supabase/migrations/20261104230000_screener_sync_slim_control_json_v1.sql`** via Lovable Drizzle **ledger idx 68**; **`supabase_migrations.schema_migrations`** has **no** row for `20261104230000` (record only — do not backfill). **ISS-034 OPEN**. Batch **195** (**#212**) and **ISS-037** (**#215**) merged on `main`; production UI/deploy verification **NOT VERIFIED**. Fly **v46** unchanged. Prior snapshots follow.

> **Prior snapshot (2026-11-04, Batch 196.1 Fly worker):** GitHub `main` **`797cc6157328c3561bcd2d2db2d3037d467393ab`** (PR **#209** merged). Fly `stocksist-radar-v22-worker` release **v46** complete. Image `registry.fly.io/stocksist-radar-v22-worker:deployment-01M6K5GH34NZCA1C5Y45AWPVHZ`, digest `sha256:9f29e7cd2c13b6acb306b153e3468f86edf348794e492c5e4d7dad17abfbee47`. Machine **`8e4192a73d09e8`**, `iad`, started. Post-deploy `/health` reached **`running`**; Polygon **subscribed**, `stale: false`. **ISS-036** live acceleration-value acceptance **NOT VERIFIED**. **ISS-034 OPEN**. Prior Batch 192 snapshot follows.

> **Prior snapshot (2026-11-03, post Batch 192):** GitHub `main` **`f1f0121b6a4316aaecf62bdd425cb36c33deed24`** (Batch **192** PR **#208** merged). **Reported activation:** Vercel production (AM Inbox UI); Lovable Cloud **`generate-daily-brief`** Edge (brief evidence cutoff). Batch **191** premarket acceptance and Nov 1 scanner deploy evidence preserved below. **ISS-034 OPEN**; **ISS-025** visual acceptance **NOT VERIFIED**.

> **Prior snapshot (2026-11-03, Batch 191 acceptance sync):** GitHub `main` **`7e456ace0929238807b8d6186151b2094ca93284`** (Batches **190.9–190.11** merged). November 1 Lovable Cloud deployment/integration source for `sync-screener-data` is reported as **`ccb4055b3f8b84c46fa38529844150c140638705`**. November 2 naturally scheduled premarket acceptance is reported **PASS** with seven consecutive successful publications between **04:00–04:30 ET**, latest publication row counts **60 / 62 / 63**, and no new recorded `http_409` publication failures. **ISS-034 remains OPEN** until regular-session and after-hours acceptance criteria are verified.

> **Historical production snapshot (2026-10-31, Batch 190.8 Gate 4 then regression):** GitHub `main` **`56816bd54778541fff3ec5fb076f03cf5e73dd75`** (PR **#202** continuity docs only; scanner application code remains **`b720106771950b7ed90c81d53f3ce2f196e35c49`** from PR **#201**). Lovable integration reported at **`f8e2fda698c473519d4ddb40f06f04ad6f13c4d6`**. `sync-screener-data` Edge deploy **2026-10-30 23:54:35–23:54:46 UTC**, submitted source SHA-256 `7bf8c45d9c26ff021693624f21f878e90c3193d4f16dbb92fd59123ae39c32d6`, revision ID unreported. Approved Git-snapshot rollback source `2691424bbfa89b4da9a3ca9a832c007606b5a582`. Gate 4 **passed 01:08 UTC** (three consecutive six-tab publications; that acceptance stands). Last successful publication **03:20:02 UTC**, 110 rows, six tabs. From **03:25 UTC** to about **21:35 UTC**: **164** `http_409` failed generations (7/7 chunks, no publication markers) and **54** `prior_generation_retained` aborts. Cron job 25 remains active. Batch **190.9** weekend classification (PR **#203**) is git-only and **not merged or deployed**. ISS-034 P0 OPEN. The 23:55 UTC paragraph below is the pre-acceptance snapshot.

> **Pre-acceptance snapshot (2026-10-30 23:55:40 UTC, Batch 190.8):** Batch 190.8 PR #201 merged into GitHub main b720106771950b7ed90c81d53f3ce2f196e35c49; Lovable forward-sync f8e2fda698c473519d4ddb40f06f04ad6f13c4d6. Owner authorized Git-snapshot-only rollback exception (exact previous Edge revision unavailable). Lovable Cloud reported one successful sync-screener-data-only Edge deployment 2026-10-30 23:54:35–23:54:46 UTC, submitted source SHA-256 7bf8c45d9c26ff021693624f21f878e90c3193d4f16dbb92fd59123ae39c32d6; deployed revision ID unavailable. Rollback source: last approved Batch 190.7 Lovable integration commit 2691424bbfa89b4da9a3ca9a832c007606b5a582, requiring a new source deploy to restore (not exact binary). Read-only 23:55:40 UTC: cron 25 still active */5; old 23:45 job still finalizing with build_rows:internal_error, 23:55 cron DO not a new publish; current six-tab feed unchanged at 20:10:02 UTC / 108 rows / one run / zero duplicate symbols or missing provider timestamps. Gate 4 = PENDING 0/3 new naturally scheduled publications. ISS-034 remains P0 OPEN; no migrations/cron/secrets/frontend/other Edge touched.

> **Previous production snapshot (2026-10-30, Batch 190.7 Gate 4):** GitHub `main` **`07172bd65c385398f38cb736935c9c65896ce7d0`**. Lovable integration **`cursor/lovable-sync-from-main-20261024`** @ **`2691424bbfa89b4da9a3ca9a832c007606b5a582`**. Batch 190.7 CAS migration 67 applied; `sync-screener-data` deployed once before 21:00:50 UTC, submitted source SHA-256 `f96a2b79cf4d375766dfbed005f2adede394c0e1d41c00a819260b772950122e`, running revision unreported. **Gate 4 FAILED**: postdeploy generations 21:15, 21:45, 22:15, 22:45 UTC all completed 7/7 chunks then `finalize_failed:build_rows:internal_error`. Last good publish 20:10:02 UTC, 108 rows. Cron 25 active every five minutes. Draft PR #201 / Batch 190.8 is Git-only and NOT merged, forward-synced or deployed. ISS-034 P0 OPEN. Existing historical sections below remain historical; Vercel/Fly status not rechecked.

 > **Historical production snapshot (2026-10-28, Master Continuity Sync V4):** GitHub `main` **`1398d16ad0041c34661e4bc76487c5a3757c207e`**. Lovable integration **`cursor/lovable-sync-from-main-20261024`** @ **`04da6d7f87994c93a0c5fc64492654df2424fe0b`**. **`sync-screener-data`** PR **#194** deployed **2026-10-28 17:29:52 UTC**; publication **failed** at **17:30** and **17:35 UTC** (**CPU Time exceeded**). Latest confirmed DB generation **16:15:04.456 UTC** (`sync_run_id` **`d3b3cd1b-42de-4c93-8170-9fd036c41f4e`**, **108** rows). Vercel/Fly/live Edge revision matrix for every function **not fully re-queried** this cycle. Sections below marked **historical** are preserved records, not current state.

# Deployment status

**Supabase production is managed in Lovable Cloud** (project `zcjptaolpumhtlwhlemq`). Edge deploy safety: `docs/release/edge-function-release-lovable.md`. **Git SHA on `main` is not the live Supabase Edge revision** until Lovable Cloud records a deploy.

## ISS-034 — `sync-screener-data` (Nov 17, 2026 rollback exception)

| Field | Value |
| --- | --- |
| Approved **forward** Git source | **`5f00210f2d8dca9143158f17d003cb5bab0e6031`** |
| Lovable integration / editor | **`b181f6089ece0aa836e34d1eb7f222cba5716062`** |
| Live Edge revision / binary rollback | **UNKNOWN** / **unavailable** |
| Approved **recovery** Git source (ISS-034) | **`e7a3eaeeceec1310e941d263dd5df63fd3b76998`** (redeploy only; not prior binary) |
| Layer C parent (not ISS-034 default) | **`53a0ee4c5775f5f69c41164fffb74441cb8c9bf5`** |
| `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH` | **Must be OFF** before deploy (**definitive**; UNKNOWN blocks) |
| Deploy instructions | `docs/SESSION_HANDOFF.md` § Nov 17 rollback closeout |
| **ISS-034** | **OPEN** |
| **ISS-024 Layer C** | **Separate** — migration `20261116153000` **out of scope** |

**Batch 210:** Immutable **release intent** JSON + append-only **attestations** (`docs/release/manifests/`) record approved git Shas and optional owner-reported platform versions; **read-only** verification is `scripts/release-control/verify-release.mjs` + workflow `.github/workflows/unified-release-control-verify.yml`. **MATCH** on source hashes **does not** prove live Edge/Vercel/Fly binaries — **ISS-039**.

## Batch 211 — GitHub ↔ Lovable source sync (verified baseline)

Controller: `.github/workflows/lovable-source-forward-sync.yml` + `scripts/lovable-sync/`. **Read-only** by default; apply requires `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true` (owner-controlled). **Per-run** SHAs and status live in GitHub Actions artifacts (`lovable-source-sync-check`), not in this file every sync.

| Field | Value |
| --- | --- |
| GitHub `main` HEAD (batch baseline) | **`88de3533da1a8fad64e0664cb810b322ee424719`** |
| Git integration branch | **`cursor/lovable-sync-from-main-20261024`** |
| Remote integration tip (batch baseline) | **`3ec5f7cd193ff49d03782781421fcbae3bd4678e`** |
| At baseline, `main` ancestor of integration | **Yes** (integration contained `main`; see runbook) |
| Lovable editor / project active SHA | **Verify independently** when available — not recorded here |
| Automatic forward-sync to integration | **NOT VERIFIED end-to-end** until owner activation and observed apply — **ISS-040 OPEN** |

## Current — GitHub and Lovable integration (2026-11-05)

| Field | Value |
| --- | --- |
| GitHub `main` HEAD | **`3c810c4bafa36bf547d2235451a7643d9e1f7cbe`** (Batch **190.15** PR **#217**) |
| Batch **190.15** Edge (`sync-screener-data`) | **Reported deployed 2026-11-04** (revision id not stored in repo) |
| Batch **190.15** migration (Git canonical) | **`supabase/migrations/20261104230000_screener_sync_slim_control_json_v1.sql`** |
| Batch **190.15** migration (Lovable apply) | **Drizzle ledger idx 68** — reported applied **2026-11-04** |
| `supabase_migrations.schema_migrations` | **No** row for `20261104230000` — record only; do not backfill |
| Batch **195** / **ISS-037** on `main` | PR **#212** **`5d6399de`**, PR **#215** **`3bd3ee68`** merged; prod verification **NOT VERIFIED** |
| Reported RPC payload sizes (owner) | Full job ~**8.60 MB**; **`control`** **407 bytes** |
| First post-migration natural generation | **85** rows; six tabs evaluated; **7/7** chunks — **single-run evidence only** |
| Reported Nov 1 deployment/integration source (`sync-screener-data`) | **`ccb4055b3f8b84c46fa38529844150c140638705`** (prior baseline; superseded by 190.15 deploy) |
| November 2 premarket acceptance | **PASS** (reported, 04:00-04:30 ET) |
| Batch 191 full-session status | **PARTIAL** — **ISS-034 OPEN**; RTH and AH windows still required |

## Historical — GitHub and Lovable integration (2026-10-28)

| Field | Value |
| --- | --- |
| GitHub `main` HEAD | **`1398d16ad0041c34661e4bc76487c5a3757c207e`** — PR **#194** merged |
| Lovable integration branch | `cursor/lovable-sync-from-main-20261024` |
| Lovable integration tip | **`04da6d7f87994c93a0c5fc64492654df2424fe0b`** |
| PR **#174** | **CLOSED** — not merged (superseded) |

## Current — `sync-screener-data` (Nov 1/Nov 2 reported evidence)

| Field | Value |
| --- | --- |
| Function | `sync-screener-data` |
| Reported Nov 1 deployment/integration source | **`ccb4055b3f8b84c46fa38529844150c140638705`** |
| November 2 naturally scheduled premarket acceptance | **PASS** |
| Reported consecutive successful publications | **7** (04:00-04:30 ET) |
| Last three reported publication row counts | **60, 62, 63** |
| New recorded `http_409` publication failures in that window | **None reported** |
| Full Batch 191 acceptance | **PARTIAL** (regular-session and after-hours windows still required) |

## Historical — `sync-screener-data` (Lovable Cloud, owner-reported)

| Field | Value |
| --- | --- |
| Function | `sync-screener-data` |
| Cron job **25** | Active (`*/5 * * * *`) — invoke ≠ successful publish |
| **PR #193** D1 deploy | Source fingerprint SHA-256 **`23980c312052a4cb5de5be12e3a32b178e1d1fa8104c39f384e02f13845e6f03`** |
| **PR #194** deploy time | **2026-10-28 17:29:52 UTC** (only this function redeployed in this step) |
| PR **#194** submitted source SHA-256 | **`cfd9032b5d8c724bea5889a0e9888395219e0815626c2895bf1cdc705a2cc3af`** |
| PR **#194** 37-file runtime closure SHA-256 | **`c3a70628e6af107d10c73026b79e21850bf21f2b03427e700c859cdfcdb8a167`** |
| Edge function revision id (post-#194) | **Not reported** — do not invent |
| Post-deploy failures | **17:30 UTC** — 13,262 evaluated, 10 qualified, **CPU Time exceeded** ~17:30:07; **17:35 UTC** — 13,262 / 9 qualified, **CPU Time exceeded** ~17:35:05 |
| Last **confirmed** DB publication | `synced_at` **2026-10-28T16:15:04.456Z**; `sync_run_id` **`d3b3cd1b-42de-4c93-8170-9fd036c41f4e`**; **108** rows; six tab counts consistent with persisted generation |
| D1 premarket live acceptance | **Pending** — deploy ≠ timed ET window sign-off |
| Emergency rollback candidate (pre-D1 git) | `680925181d1f7ea768ccc5f5b3201fde10c7b411` — **not** exact deployed-version restore; reintroduces ISS-033; not default for Batch **190** rollout |

**Do not conflate** the two PR #194 SHA-256 values (submitted source vs 37-file closure) with each other or with git merge commit `1398d16a`.

## Current — other surfaces (partially unknown)

| Surface | Status |
| --- | --- |
| Vercel SPA @ Batch **189** merge `68092518` | Deploy **SUCCESS** reported; manifest **no git SHA** — not re-probed for `1398d16a` |
| Batch **187** earnings Edge functions | Activation **NOT APPLIED** — revision ids **UNKNOWN** (master batch **194**) |
| **`chat` Edge (ISS-015)** | **BLOCKED** — rollback revision **UNKNOWN** (master batch **204**) |
| Fly `stocksist-radar-v22-worker` **v46** | **Deployed 2026-11-04** from git `797cc615`. Image `deployment-01M6K5GH34NZCA1C5Y45AWPVHZ`, digest `sha256:9f29e7cd2c13b6acb306b153e3468f86edf348794e492c5e4d7dad17abfbee47`. Machine `8e4192a73d09e8` started. Rollback image remains v45 `deployment-01M5CRQST4MR22JBA8AJK972H2` / `sha256:47ff670c6cbefc43ff01cc87c2e1387f20f4c21a734b45558e7b4a35b901979e`. |

---

## Historical — GitHub `main` (2026-10-26)

| Field | Value |
| --- | --- |
| HEAD | **`13a018a9eab70d0a8f75d51bce790b94ebd8e98f`** |
| Last merge | PR **#183** — Batch 174/175 Monday acceptance docs |

## Historical — Open PR snapshot (2026-10-26)

| PR | Branch | State | Notes |
| --- | --- | --- | --- |
| **#174** | `cursor/batch174-monday-scanner-acceptance` | Was **OPEN**, **CONFLICTING** | **Superseded — closed without merge** as of Master Reset V3 |

## Historical — Vercel SPA (2026-10-26 ~17:00 ET)

| Field | Value |
| --- | --- |
| Production manifest js | **`/assets/index-BD3GjFFl.js`** |
| Git SHA on manifest | **None** — parity by hash only |

## Historical — Fly `stocksist-radar-v22-worker` (read-only parity, 2026-10-24)

| Field | Value |
| --- | --- |
| Release | **v45** (complete, 2026-10-20T13:42:08Z) |
| Image tag | `registry.fly.io/stocksist-radar-v22-worker:deployment-01M5CRQST4MR22JBA8AJK972H2` |
| Digest | `sha256:47ff670c6cbefc43ff01cc87c2e1387f20f4c21a734b45558e7b4a35b901979e` |
| Git SHA in image | **Unverified** (Fly deployment tag only) |
| Parity vs `main` `b735073b` worker logic | **PASS** — no ranking / qualification behavior delta in the worker Docker COPY set; redeploy **not required** for scanner logic |

## Historical — Vercel SPA (2026-10-24)

| Field | Value |
| --- | --- |
| GitHub `main` | **`88de0ae8`** — PR **#171** (security V2 + continuity) **merged**; Vercel production deploy **succeeded** |
| Production manifest | `{"js":"/assets/index-Drz78K0e.js","css":"/assets/index-lw4f8LSH.css"}` (read from `https://stocksist.com/asset-manifest.json`) |
| Git SHA on manifest | **None** — hash change indicates deploy; does not prove commit alone |

## Historical — Scanner live-market acceptance V1

Contract report: `docs/release/scanner-live-market-acceptance-v1.md`. Polygon volume fix on **`main`** (`58aed1b1`, ISS-020). **Full RTH acceptance pending** Monday 2026-10-26 ET per `docs/release/monday-scanner-acceptance-2026-10-26.md`.

## Historical — Scanner + catalyst integration V1

Merged to `main` as **`ce68e0d8`** (PR #167).

## Historical — AI Analyst V2 — `chat` Edge activation (2026-10-24)

Authorized scope: deploy **`chat` only** from **`1072343455023afc1cb1fbd9007258e80308dd75`** (PR #164) to project **`zcjptaolpumhtlwhlemq`**.

| Field | Value |
| --- | --- |
| Result | **BLOCKED** — deploy not executed |
| Source SHA (approved) | `1072343455023afc1cb1fbd9007258e80308dd75` |
| Source parity | **Confirmed** — `origin/main` matches approved SHA; `supabase/functions/chat` and required `supabase/functions/_shared/ai-analyst/*` present at that commit (includes `analyst-intelligence-delivery.ts` and recovery shared modules). Workspace chat paths match `origin/main`. Archived branch `cursor/chat-single-pass-v1` was not used. |
| Previous `chat` version / deploy id | **UNKNOWN** — not read from Lovable Cloud / managed Supabase; no rollback id captured |
| New `chat` version / deploy id | **N/A** — no deploy |
| Deployment timestamp | **N/A** |
| Secrets check | **Not verified in Lovable Cloud this session.** Required names for this function (no values read): `ANTHROPIC_API_KEY`, `BRAVE_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`. |
| Auth / entitlements | **Unchanged in git** — `[functions.chat] verify_jwt = false`; handler auth and plan limits unchanged at `10723434`. |
| Pre-deploy tests (local, merge tree) | `deno check supabase/functions/chat/index.ts` at `10723434` — **pass** |
| Production smoke (pre-deploy) | `OPTIONS` `/functions/v1/chat` → **200**, CORS `Access-Control-Allow-Origin: *`, expected allow-headers |
| Post-deploy tests | **Not run** — no new revision deployed |
| Error logs | **Not queried** — use Lovable Cloud managed Supabase logs for production |
| Tracker | **ISS-015** remains open until Lovable Cloud deploy and verification pass |

**Unblock (Lovable Cloud):** follow `docs/release/edge-function-release-lovable.md`. Record the current production `chat` **version id** (not git SHA alone) for rollback, confirm required secrets exist, then deploy **`chat` only** from approved source **`10723434`** with no source edits. Roll back by redeploying the saved previous revision through Lovable Cloud.

## Historical — Lovable integration branch sync (2026-10-25)

| Field | Value |
| --- | --- |
| Branch | `cursor/lovable-sync-from-main-20261024` |
| Tip (after Batch 177 forward-merge) | **`e4801e81cd963ec89a9d5dabd5d3058e01ef7f8d`** — merges `main` **`788b1b93`** into prior **`0ec161bd`** |
| Parity vs `main` | **PASS** — only `bun.lock` differs (Lovable-generated) |
| Publish | **Not performed** from Cursor |

## Historical — Confirmed session (2026-10-24)

| Surface | Observation |
| --- | --- |
| GitHub `main` | `9e1a95388557456f4ca33404bb53eced0cd6d9ae` — PR #165 Lovable Cloud Supabase ownership (merged 2026-10-24). Includes PR #164 AI Analyst catalyst recovery at `10723434`. |
| Repo | `https://github.com/Holagpt-ai/hedgefun-insights` |
| Vercel config in git | `vercel.json` installs with `npm ci`, redirects the legacy host and `www.stocksist.com` to `https://stocksist.com`, rewrites `/sitemap.xml` to the Supabase `sitemap` function, and SPA-falls back every other path |
| Production asset manifest | `{"js":"/assets/index-CpDXxxyv.js"}` style response; observed js `/assets/index-CpDXxxyv.js`. The manifest has no git SHA |
| Supabase project id in git | `zcjptaolpumhtlwhlemq` |
| Lovable project id | Not stored in the repo |

`docs/release/production-reconciliation-checklist.md` told operators to expect the production js hash to move off `index-uwAfxBgI.js` after the recovery merge. The live hash on 2026-10-24 is `index-CpDXxxyv.js`, so the frontend asset has changed since that note. Which commit produced `index-CpDXxxyv.js` was not verified.

A local `npm run build` of this tree also wrote `index-ACjVgNSC.js`. That hash differs from production `index-CpDXxxyv.js`. The difference does not identify the deployed git SHA: the manifest has no SHA, and Vercel can inline environment values that a local build does not have.

## Lovable branches

| Branch | Role |
| --- | --- |
| `cursor/lovable-sync-from-main-20261024` | Active integration branch. Forward-merge `main` after each ownership or continuity doc merge; carries Lovable-generated files (e.g. `bun.lock`) plus `main` application source. **Current tip:** **`04da6d7f`** (2026-10-28). |
| `cursor/chat-single-pass-v1` | Archived recovery source for the analyst commits. Those commits are cherry-picked onto the catalyst evidence recovery. The branch itself was not merged. Its older divergence from `main` is not a current production or Lovable synchronization problem. |

Lovable was not opened in the Oct 28 docs sync session. Preview hosts remain preview.

## Gate I.3 — historical production activation

Previously completed, and recorded here without a new live query:

- Circuit-breaker migration applied.
- `sync-sec-edgar-filings` Edge Function deployed.
- SEC scheduled ingestion activated as cron job 52.
- A subsequent scheduled run inserted 22 records and advanced the checkpoint.

That record is historical verification. PR #163 did not re-read the live database, the Edge deployment, cron job 52, or the current checkpoint. Current pause flags and the latest run are therefore not re-verified here. Do not reapply the migration, redeploy the function, or change the schedule from this document.

`docs/sec-edgar/gate-i3-activation-readiness.md` still reads as a pre-activation procedure. `docs/sec-edgar/unapplied-cron.sql` remains a commented draft. Neither file is the live-state record.

## Reported, not rechecked

| Item | Where it was stated | This session |
| --- | --- | --- |
| Batch 34 migration and Edge deploy map unknown | `docs/release/batch34-production-release-manifest.md` | Not refreshed |
| Historical backfill image deployed, then scaled to 0 machines after checkpoint C3.5 | same manifest | Fly was not queried |
| Radar worker image versus `main` unknown | same manifest | Fly was not queried |

Treat those rows as operations memory, not as a fresh production audit.

## Other git branches

| Branch | Versus `origin/main` on 2026-10-24 |
| --- | --- |
| `origin/cursor/catalyst-evidence-depth-v2` | Two analyst/chat commits (`115329bb`, `c3bb034a`). Not contained in `main`. Smaller than the archived recovery branch's copies of the same feature. |

## Fly app names in git

`stocksist-radar-v22-worker`, `stocksist-historical-backfill-job`, `stocksist-sec-egress-gateway`, `stocksist-ai-trader-shadow-worker`. Image digests were not read.
