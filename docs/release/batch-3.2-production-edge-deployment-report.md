# Batch 3.2 — consolidated production Edge deployment report

**Executed:** December 8, 2026, 20:45–21:02 UTC, Lovable Cloud. **Verdict: PASS** (eight of eight deployed and verified; function version numbers not readable — see §4).

## 1. Source identity

| Item | Value |
| --- | --- |
| Approved GitHub main | `f4d3c4e1ab4b33b657f16d096237c8a0f05db6be` (PR #316) |
| Lovable integration tip | `dba4efe960c5e8a6e4db2a7a9a0fb108ae85bd00` — merge of `8d0f8472` and `f4d3c4e1` by the guarded forward-sync |
| Editor HEAD at deploy | `1f79f58c2436571e801d4d737c66a7ac242ff380` — one platform commit on top, touching only `src/integrations/supabase/previewAuthStorage.ts` (platform-managed, outside every function closure) |
| Approved PR head `565d702c` | not present as an object in the editor repository (squash merge); not needed for parity |

Forward-sync had already been applied; no sync action was run in this batch. No reverse merge, force-push, reset or publish.

## 2. Source parity

The import closure of each function was walked from `index.ts` (relative imports only; all resolve under `supabase/functions/`, none into `src/`). Every closure file is byte-identical to `f4d3c4e1` and clean in the worktree. The only `supabase/functions` difference between editor and main is `sync-screener-data/handler_test.ts` (a test file; not deployed, not in scope).

| Function | Closure files | Closure fingerprint (SHA-256 over path + Git blob id) | Files changed by PR #316 |
| --- | --- | --- | --- |
| `radar-worker-bridge` | 113 | `1af0570dc7302d7ab716b6313fa5c9e7f7dd9d4643f280978843097c9324e2e1` | `_shared/am-inbox/capture-penny-continuation-from-v22.ts`, `penny-continuation-publish-session.ts` |
| `sync-catalyst-news` | 82 | `b5211bfab0e82e4a6c9d950baff1bbd4ba15f6ad50666b7b72a4aef26c967e44` | post-collector, readiness, pipeline, run-bot |
| `sync-catalyst-ir` | 82 | `3878500c44f5d6682c0ee2e8c4fe2573e8839f6599d5f0575d88a6f7c143b1ef` | same four |
| `sync-catalyst-company-events` | 82 | `17e5c35f3bd9c10f29dca53a4a937eea7cb7388473388ab3b41bf6f4a76d54c6` | same four |
| `account-export` | 3 | `97cc5e0e0746381843da6392fea508a490d44482a2892465c8548ffa093ece15` | `index.ts`, `_shared/supabase/user-auth-config.ts` |
| `account-delete` | 4 | `619fd22ea93a5a97b9be647e8a579c08265dac6f1194c87e2522e081571505f0` | same |
| `newsletter-manage` | 4 | `cfab90668c83ae07864e04fd0345f0f5694189f8bcd7f204d48d3a5b0e88905b` | same |
| `sitemap` | 2 | `93f5c0292eeb5b2fc8d0ae7cc7f5817c7d18442eb8dc983ce95df5d5907e06ce` | `index.ts` |

This confirms the manifest correction in the assignment: the bridge closure did change.

## 3. Deployment results

One deployment call, eight functions, all successful. Fingerprints below are of the **submitted source** as computed by the platform (files and settings). They are not a digest of the running code.

| Function | Result | Submitted source SHA-256 |
| --- | --- | --- |
| `radar-worker-bridge` | success | `1c12372d7c4e2d2d3cb44f26e0543a42af1dd504a9855de37f782a7f7bb86dd0` |
| `sync-catalyst-news` | success | `21f9328ad0d153109d7a6b7dada0434a3e27ca64e79a9380932b9ae06da78874` |
| `sync-catalyst-ir` | success | `ca7b829e2d764c696f776083442819b86c48ced4bd7f74b9256ad24a9c5bbbb6` |
| `sync-catalyst-company-events` | success | `b02fcd22edcda076d072b9a152c955a40de509eeba057a49264e9997c779a68b` |
| `account-export` | success | `f9083a23c3f4d82cade197a092219e4dd57d15da26cdfc491326939c12a87eef` |
| `account-delete` | success | `b7a22786b6a670ba2645527c6045b3a1bc14a5b66fa069fa71ae98669e4da7f3` |
| `newsletter-manage` | success | `2e5c1d15db46f4130f583bd8ca3f9d1927ae687ac417d6080f7b368e3c0b27fd` |
| `sitemap` | success | `08a88b4606eac670860803349511bdc01228deeb9cf7f45b494d88463afadb1b` |

Not deployed: `sync-screener-data`, `chat`, `mcp`, `sync-catalyst-sec`, `recover-sec-edgar-gap`, `newsletter-dispatch`, Stripe functions, anything else. PR #316 also changed `stripe-checkout` and `stripe-portal` source; those remain on their previous deployment by instruction.

## 4. Versions and observed runtime

**Function version numbers were not readable in this session.** The request-log query that returned them in earlier batches returned no rows for every form tried. Last recorded bridge version is v327 (FINAL-07.2); the new numbers are unknown. Runtime identity therefore rests on observed behavior:

| Function | Observed after deploy |
| --- | --- |
| `radar-worker-bridge` | authenticated reads HTTP 200; scanner feed written through it at 20:50:18 UTC (176 candidates); no error log lines |
| `sync-catalyst-ir` | fresh boot at 21:00:06 on its normal schedule; run completed, 0 errors; log line carries the new field `intel_distribution_dry_run: null` |
| `sync-catalyst-news`, `sync-catalyst-company-events` | boot logged / deploy success; not invoked (no forced run); unauthenticated request refused 403 |
| `account-export` | bad token now returns 401 (Batch 3: any bearer produced a server error) |
| `sitemap` | changed output, §6 |

## 5. Radar bridge

| Check | Result |
| --- | --- |
| `behavior_profile_list_stale` (3 rows) | HTTP 200 |
| `get_calendar` | HTTP 200 |
| `forward_outcome_list_for_security` | HTTP 200 |
| `historical_list_securities` | HTTP 200 |
| No credential | HTTP 401 |
| Penny handoffs stored | 0 before, 0 after; publish flag not configured |

Not exercised: the Penny read action (needs symbol pairs; none exist) and any write action.

## 6. Sitemap

| | Before | After |
| --- | --- | --- |
| Index / main / stocks / ETFs | 200 each | 200 each |
| Stock URLs | 13,996 | **8,224** |
| ETF URLs | 5,903 | 5,903 (identical set) |
| Symbols in both | 5,772 | **0** |
| Stock URLs removed / added | — | 5,772 / 0 |

Main sitemap byte-identical. AAPL, MSFT, NVDA remain in stocks; SPY, QQQ only in ETFs. Upcoming-IPO symbols in the sitemap: 0 of 3 (stock) and 0 (ETF). Public `https://stocksist.com/sitemap.xml?type=stocks` already serves the 8,224-URL version with 0 overlap.

Observation, not changed: if the ETF lookup fails, the stock sitemap falls back to listing every stock symbol (the old behavior) rather than failing.

## 7. Account functions

| Request | `account-export` | `account-delete` | `newsletter-manage` |
| --- | --- | --- | --- |
| No credential | 401 | 401 | 401 |
| Invalid token | 401 | 400 `Invalid confirmation` (empty body) | 401 |
| Wrong method | 405 | 405 | — |

User-context clients are built from `resolveSupabaseUserAuthConfig` (`SUPABASE_ANON_KEY`, then `SUPABASE_PUBLISHABLE_KEY`); the service key is used only for the separate admin client, as before. No signed-in export and no deletion were performed, so a successful signed-in request is **not verified**. 0 deletion requests before and after.

## 8. Newsletter preview

`scripts/newsletter/run-newsletter-preview-prod.ts`, run as written, session 2026-12-08:

| Field | Result |
| --- | --- |
| `preview_only` / `delivery_executed` | true / false |
| Assembled | yes, 3 sections |
| Movers | `stale: true`, `no_movers_for_session` — the August rows are excluded and replaced by an "unavailable" section |
| Calendar | 8 items; filter `provider_reported` matches the 560 events dated today |
| Editions / delivery recipients | 0 / 0 before and after |
| Subscriber data | none read or printed |

Limits: the script prints a summary only, so section text was not reviewed. The calendar section is titled "Economic calendar (verified schedule)" while its rows are provider-reported catalyst events. Movers source is still last updated August 22. Passing `am`/`pm` as the edition kind does not match `market-bullets-pm`, so the PM brief is only included by the default kind.

## 9. Activation gates

18 secrets before and after, same names. None of the ten gates exists: `PENNY_CONTINUATION_PUBLISH_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED`, `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE`, `HISTORICAL_POST_MARKET_DERIVED_ENABLED`, `HISTORICAL_POST_MARKET_DERIVED_EXECUTE`, `HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED`. `RESEND_API_KEY` untouched.

After the 21:00 scheduled collector run: 2,468 intelligence events, all `observation`, last update unchanged (13:00:05 UTC); distribution rows 2,468; public catalyst events 93,096 — all unchanged.

## 10. Protected state

| Item | Before | After |
| --- | --- | --- |
| SQL ledger | 91, last hash `2a9519dd…d0d488` | identical |
| Scheduled jobs | 35, fingerprint `15e19a7f4f542eac4dea335d2bddd042` | identical |
| Forward outcomes / profiles / episodes / links | 437,328 / 1,147 / 109,332 / 894 | identical |
| SEC recovery | revision 15, 1 partition, next 2026-10-27, updated Dec 4 | identical |
| Ledger 89–91 RPCs (20 functions) | visitor 0; signed-in 1 (`penny_continuation_handoff_list_active_v1`); service 20 | as designed |
| Subscribers / editions / deliveries / deletion requests / Penny handoffs | 7 / 0 / 0 / 0 / 0 | identical |

No SQL, cron, secret, Fly, email, deletion, recomputation, provider ingestion or frontend publish. Fly state (radar v51, historical v102) was not inspected from here.

## 11. Unresolved

No deployment blocker. Open items:

1. Function version numbers unavailable (§4).
2. Signed-in success path of the three account functions unverified — needs one disposable test account.
3. ISS-060 and the worker side of ISS-061 are in the Fly radar worker, which is still v51; Penny cannot produce evidence until that separate rollout.
4. Newsletter remains blocked by the rejected email key, absent operator secret and zero recorded consent (ISS-064).
