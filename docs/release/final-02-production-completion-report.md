# STOCKSIST — FINAL-02 Production Completion Report

**Executed:** December 4, 2026, 18:18–18:35 UTC (1:18–1:35 PM ET, regular session) — Lovable Cloud
**Recommendation: CONDITIONAL GO** (conditions in section 8)

## 1. Editor SHA and source parity
- Editor HEAD `31f35844` = approved integration `7053fd86f23576e85494660eb02a3cd4c94f30f2` + one platform-generated commit (`src/integrations/supabase/previewAuthStorage.ts` only). Main `91277a4b` is an ancestor.
- `supabase/` is byte-identical to the integration. The three changed runtime files match main `91277a4b` by SHA-256:
  - `sync-screener-data/handler.ts` `7d22d57d44ae…`
  - `_shared/screeners/screener-publish-session-guard.ts` `1a0b451e508e…`
  - `_shared/screeners/generation-abort-diagnostics.ts` `f6a25e7e33de…`
- Platform drift not reverted: `bun.lock` (saved as its own commit).

## 2. Scanner Edge deployment
- Deployed ONLY `sync-screener-data` at ~18:19:30 UTC: **v547 → v549**.
- Submitted source SHA-256: `d0a9b76164c5f1e16ce37bf33b999c25d37456c3a02845950022ab22037fc9cd`.
- **Safeguard present in deployed source:** `assessScreenerPublishSessionKind` is called on both publish paths (staged finalize, `handler.ts` ~L1075, and legacy publish, ~L1780) and returns `preserved: true, reason: "session_kind_drift"` while keeping the prior generation.
- **Safeguard behaviour in production: NOT VERIFIED.** It only fires at a session transition; none occurred (0 jobs with `session_kind_drift`). First natural exercise: today 4:00 PM ET, then Monday Dec 7 9:30 AM ET. No execution was forced.
- First ordinary run on v549 (18:20 UTC): 8 requests HTTP 200, generation `f65e5115…` published at 18:20:24 UTC, 111 rows, feed `available`.
- Platform side effect (as in H.3.1/H.3.2): `market-data` 812 → 813, `radar-worker-bridge` 322 → 323, `analyze-watchlist-tickers-v2` 367 → 368 changed version number at the same moment. Not deployed by me; source unchanged.
- No SQL, secrets, cron, Fly, SEC or frontend action.

## 3. Vercel production deployment identity
- **Deployment git SHA: NOT VERIFIED.** No Vercel access exists in this environment, and the site publishes no SHA (`asset-manifest.json` lists only file names).
- **Content evidence that production is built from FINAL-01 (`91277a4b`) or later:**
  - Live `index-B8A5VoOT.js` contains `react-router v7.18.7`. Main before FINAL-01 (`a019ffdc`) pinned `6.30.6`.
  - Live `Catalyst-C0gTZWWy.js` contains the SEC pause notice text, a file that does not exist in `a019ffdc`.
  - `server: Vercel`.
- The differing bundle name (`index-DumD-V-B.js` locally vs `index-B8A5VoOT.js` live) is consistent with a different build environment and does not indicate a wrong deployment.
- **Owner action to close:** Vercel → project → Deployments → the row marked "Production / Current" must show commit `91277a4`. If it shows another commit, promote the `91277a4` deployment.
- No Lovable-hosted frontend was published.

## 4. Consolidated acceptance
Visitor checks ran against `https://stocksist.com`. Signed-in checks ran as the owner account (admin) in the editor build, which is the approved source on the same production backend — not the Vercel bundle.

| Area | Result | Evidence |
|---|---|---|
| Scanner publication | PASS | 49 of 50 generations published since 14:00 UTC; every 5 min; latest 18:20 UTC on v549 |
| Session-transition correctness (ISS-034) | NOT VERIFIED | Guard deployed; no transition since deploy. Today's open failed before the fix (H.3.1 record) |
| Six scanner tabs | PASS | Stored: Day Trade Radar 11, Gappers 20, Volume Spikes 20, Gainers/Losers 20, New Highs/Lows 20, Unusual Volume 20. Five standard tabs render rows signed-in; Radar tab renders |
| Option B | PASS (presence) | `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH` present; Gappers publishing 20 rows. Value not readable |
| Verified float persistence | PASS | 50 rows carry a float, all 50 match stored observations; 42 observations; float shown with "as of" date |
| Momentum Radar persistence | PASS | Feed `available`, delayed, subscribed, 10 symbols, board updated 18:20 UTC; Dec 3 8:00 PM ET snapshot retained and shown |
| AM Inbox | PASS | Loads; brief shows "expired" after 9:30 AM with evidence time. Display issues, see 7.5 |
| PM Inbox | NOT VERIFIED | Correctly gated until 3:00 PM ET; "PM brief has not been released" |
| Action Center | PASS | Loads with 111 scanner events and handoff buttons; delayed label present |
| Watchlist | PASS | 12 symbols with prices, volume and context; one honest "Data Unavailable" (LESL); most show "Analysis pending" |
| My Assets | NOT VERIFIED | Not inspected individually |
| AI Analyst accuracy | PASS (one question) | NVDA $138.37, −8.15% vs scanner $138.18, −8.23% a few minutes earlier |
| AI Analyst streaming | PASS | Answer grew progressively over ~10 s |
| Catalyst | PASS | Loads; SEC pause notice visible |
| Earnings calendar | PASS | Dec 4: 21 earnings |
| Catalyst calendar | PASS with defect | December grid and events correct; no crash. Month label wrong outside US time zones, see 7.3 |
| Economic calendar | PASS | 19 events through Jan 15, 2027; source US government; job 53 unchanged; today's Employment Situation shown |
| Journal | PASS (loads) | Demo data clearly labelled illustrative. Trade entry not exercised |
| Ticker handoffs | PARTIAL | Buttons present on every surface; destinations not clicked through |
| Historical Intelligence | PASS | Prior-session record for Dec 3 loads, labelled "not current" |
| Repeat Movers | NOT VERIFIED | Showed "pending board data" |
| Authentication | PASS (gating) | Visitor is redirected to login from all dashboard and admin pages. Sign-up, password reset and Google sign-in not exercised |
| Account management | PASS (loads) | Profile, plan, language, theme. Newsletter status could not load in the editor build; NOT VERIFIED on production. Deletion is "coming soon" |
| Admin authorization | PASS | Visitor redirected to login; owner (admin role in roles table) reaches Admin and Operations. Signed-in non-admin NOT VERIFIED (only one account exists) |
| Newsletter | PARTIAL | Page and form render; 7 subscribers, last June 8. No test subscription sent |
| Free entitlements | PARTIAL | Owner account shows Free; pricing page correct |
| Pro entitlements | NOT VERIFIED | No active subscription exists; billing not connected (deferred) |
| Homepage | PASS | Desktop and phone, no errors, no sideways scroll |
| Mobile navigation | PASS | Menu opens with all sections on a 390 px phone |
| Delayed-data disclosures | PASS | "15-minute delayed market data" on homepage, screener, stock pages, movers, Pre-Market, Watchlist, Screeners, Action Center |
| SEC ingestion pause disclosure | PASS | "SEC filing refresh paused — coverage may be stale vs. the latest EDGAR window." Present in the live bundle; seen rendered signed-in in the editor build |

Protected state re-read: ledger 85 (max 85); 1,147 profiles (last update Dec 2); 42 float observations; SEC ingestion paused, revision 15, recovery at 1 of 39 (next Oct 27); 35 cron jobs, jobs 36/37/52/53 unchanged; 18 secrets; backfill jobs unchanged; campaign not restarted; run #20 not started.

## 5. Historical freshness — available execution path
**Yes, the existing Lovable environment can run it without exposing credentials.**
- The bridge connection used for Batch C on Dec 2 (`RADAR_BRIDGE_URL`, `RADAR_WORKER_SECRET`) is present here. Values are never printed and cannot be exported to Cursor.
- The read-only preflight was run with the wrapper caps: `final_01_preflight_ok`, transport `bridge`, batch 50, max batches 5, max securities 50. Nothing was written.
- The wrapper is a PowerShell file and PowerShell is not installed here. Its six steps are plain `npx vite-node` commands and can be run here in the same order with the same caps.
- Proven on this path: profile recompute (Dec 2: 1,122 processed, 0 failed).
- NOT VERIFIED on this path: forward-outcome recompute and episode linkage (bridge support exists in source; never run here). The stale-profile inventory reads the database directly with a restricted read role.
- **Required to proceed:** explicit owner authorization for the bounded writes. Nothing was executed.

## 6. Security — ISS-051
- **Advisory:** GHSA-mrhx-c7xc-m3w5, Zod memory exhaustion when validating oversized constrained collections. Installed `zod 3.25.76`; fix is `4.6.6` (major version).
- **Exposure evidence:**
  - Browser: Zod validates the visitor's own input in their own browser; worst case is that visitor's tab.
  - Vercel middleware imports only `next()` and does not call Zod.
  - Backend functions: only the generated `mcp` function references Zod; no other deployed function uses it. An oversized request to that one function could exhaust a single invocation.
- **Existing mitigations:** each function invocation is isolated and capped on memory and CPU by the platform, so the effect is a failed request, not data exposure.
- **Not established:** whether the `mcp` function accepts an unbounded array or string under a Zod length constraint, or how it is reached publicly. No exploitation attempt was made.
- **Scanner discrepancy the owner should know:** the Lovable dependency scan reads `bun.lock`, not the `package-lock.json` Vercel builds from, and lists more than four findings, including three rated critical (`cross-spawn`, `proxy-addr`) and others (`fast-uri`, `ip-address`, `hono`, `body-parser`, `qs`), all reached through `@lovable.dev/mcp-js` and `@vercel/functions`. These are server and build tooling packages, not code that ships to the browser; whether they run in production was not established here.
- **Disposition required from owner (not accepted on your behalf):** (a) schedule a Zod 4 migration, or (b) record a written risk acceptance with a review date; and (c) decide whether the `bun.lock` findings need the same treatment as the npm ones. No dependency was changed.

## 7. Confirmed remaining launch blockers
No confirmed defect that stops a public launch. Open items, most important first:
1. **ISS-034 opening-bell scanner stall — fix deployed, unproven.** Failed at today's open before the fix. The underlying CPU cause is still unidentified; the guard prevents wrong-session publication, it does not prevent the stall.
2. **Vercel deployment SHA — owner confirmation needed** (section 3).
3. **Catalyst Calendar month label (new, confirmed).** Visitors in time zones ahead of New York (for example Spain) see "November 2026" above the December grid. Cause: `monthTitle` in `CatalystCalendarPage.tsx` builds the date in local time and formats it in New York time. US visitors see the right month.
4. **Stock page under rate limiting (new, observed twice).** When market-data answered 429, `/stocks/AAPL` showed "$0.00 · IPO Filed — Not Yet Trading". A clean reload showed $346.55. This is a wrong statement shown instead of "unavailable". The 429s were triggered by this inspection's rapid page loads.
5. **AM Inbox display (new).** Raw labels (`DAY_TWO_WATCH`) and raw timestamps (`2026-12-04T01:00:20.563+00:00`) on cards; very large RVOL figures on sub-dollar names (INV 777, AUID 11,550) not validated here.
6. **Admin overview (new, admin-only).** "+12% vs last month" style figures and the plan distribution (68/24/8%) are fixed text, not data. Recent sign-ups list the owner as "pro" while Account shows Free (plan `pro`, subscription inactive).
7. **Calendar footer copy** says macro releases come from Finnhub; Finnhub economic is OFF and the source is US government.
8. **market-data returned 502 seven times** between 18:20 and 18:30 UTC, visible as one failed request on `/screener` (page still rendered). Coincides with the version change; cause not established.
9. **ISS-051** (section 6), **ISS-052 / SEC recovery** (frozen at 1 of 39 by instruction), **ISS-044** and **ISS-049** remain as previously recorded.

## 8. Recommendation: CONDITIONAL GO
Conditions:
1. Owner confirms the Vercel production deployment is commit `91277a4`.
2. Owner records a disposition for ISS-051.
3. The scanner is watched at today's 4:00 PM ET close and Monday's 9:30 AM ET open; a wrong-session publication or a stall longer than one cycle is a stop.
4. Items 3 and 4 in section 7 are accepted as known issues or corrected in source before promotion to a wider audience.
