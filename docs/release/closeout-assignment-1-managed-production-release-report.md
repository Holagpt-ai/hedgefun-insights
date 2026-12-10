# Closeout Assignment 1 — managed production release (Lovable Cloud)

**Date:** 2026-12-10 (17:56–18:02 UTC) · **Verdict: PARTIAL PASS**

All authorized operations completed. The verdict is partial only because two of the four deployed functions (`sync-catalyst-news`, `sync-catalyst-company-events`) have no schedule and therefore produced no natural execution to accept at runtime, and Penny next-AM carry is pending a natural late session.

## 0. Source identity

- Canonical main `d976c7ca4c2921625f7655fadb509b65b2352246` (PR #321) and integration commit `e86f380a066d4cac2622b44d09d55c70dc6dc976` are both ancestors of the editor HEAD `58a718d6` at execution.
- HEAD differs from `e86f380a` only in `src/integrations/supabase/previewAuthStorage.ts` (platform-managed). Working tree clean.
- Under `supabase/functions/`, HEAD differs from main in one file outside every deployed closure: `sync-screener-data/handler_test.ts`.

## 1–2. Deployment result and fingerprints

Fingerprints computed with the repository tool (`scripts/release-control/closure-hash.mjs`, `repo_edge_import_closure_v1`) at both `d976c7ca` and HEAD; working tree equals HEAD.

| Function | Closure files | Approved SHA-256 | Computed @ main | Computed @ HEAD | Deploy | Submitted source SHA-256 (platform) |
| --- | --- | --- | --- | --- | --- | --- |
| `sync-catalyst-news` | 84 | `fa83a603…5703c063` | match | match | success | `93593d201646246de34dcb89d7402190d1ce57ba349bb63c1294d2d75c7c17c4` |
| `sync-catalyst-ir` | 84 | `050d3ebb…82dfa280` | match | match | success | `94d3f9648bc626d2b9caf7698c153fb757bcc6578cdff687dab175e79c03d6e6` |
| `sync-catalyst-company-events` | 84 | `41bc6f2a…58ca0c4` | match | match | success | `e074617c4d061282697f8fdb065c2d0c5c5285d4eb4d201fe34b38e2f1958334` |
| `radar-worker-bridge` | 115 | `7c27f512…fe71aad0` | match | match | success | `cbcf7f62544e879751eb95d0813dda1f227802bb5e0e84ba2f89c20acaeb2982` |

Order: three Catalyst publishers in one call (~17:57:30 UTC), then `radar-worker-bridge` (~17:58:00 UTC). No other function deployed.

The platform's "submitted source SHA-256" uses a different recipe (files and settings) from the closure fingerprint; the two columns are not comparable. Deployed bundles and runtime version numbers cannot be read back from Lovable Cloud tooling; "observed deployment identity" is therefore the submitted source, proven identical to `d976c7ca`.

## 3. Previous revision and rollback reference

| Function | Previous deployment source | Previous closure fingerprint (same algorithm) | Previous submitted source SHA-256 |
| --- | --- | --- | --- |
| `sync-catalyst-news` | main `23ab00da789b7339645c6b0c3465665208fa7ee3` (PR #319) | 82 files · `ade84497ef95f2376f7b16443474539a39a7e9369815fe4a99708dd4029517b8` | `6063eaf8775b3ae00b98bff0b500101adb4ffed6fa09c9c6506f9972924a4f26` |
| `sync-catalyst-ir` | `23ab00da` | 82 files · `4db236bc489bc8d4efe3b39441df82786020f3ce5ab4dd9567a527da5541a321` | `6906a5f03bcff67b3116a2a3b093d779fc03795681685ccf7cfedbe8925c15a7` |
| `sync-catalyst-company-events` | `23ab00da` | 82 files · `303e7ee2ad7d02829ef07b7816a870584f0ea33dbff4e56ec64d00a32c7d6345` | `f3a9c257d213bc53d298f72368137975095b78d154c6a62e68328fa9b02ca849` |
| `radar-worker-bridge` | main `f4d3c4e1ab4b33b657f16d096237c8a0f05db6be` (Batch 3.2) | 113 files · `c1c913f50c1bf5690daf0bc7ade889e4f2033426190ba3713038e55a1a07401c` | `1c12372d7c4e2d2d3cb44f26e0543a42af1dd504a9855de37f782a7f7bb86dd0` |

Rollback = redeploy the function from the listed git commit. The Catalyst closures are unchanged between `23ab00da` and `3c9b99d0`. Platform version numbers are not available, so rollback is by source, not by version.

## 4. INTU remediation (Option A) — exactly one row removed

Preconditions, all read at 17:57–17:58 UTC before the write:

| # | Check | Result |
| --- | --- | --- |
| 1 | `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb` exists exactly once | 1 row, row md5 `e233276538b4aee5af88e63c62d26a8e`; `dedupe_key` has a unique index |
| 2 | Complete before-state exported | all columns + `facts`; operator record `closeout1-evidence/public-rows-before-state-2026-12-10T175712Z.txt` (SHA-256 `75420cba…278acc064`) |
| 3 | Source evidence is a scheduling announcement | Tier-1 primary Intuit IR release titled "Intuit to Announce Fourth-Quarter and Full-Year Fiscal 2026 Results on Aug. 25; Investor Day Set for Sep. 17", published 2026-07-30; intel `scheduled_date` 2026-08-25 |
| 4 | `earnings:INTU:2026-08-25` exists exactly once | 1 row, `earnings_calendar`, row md5 `16ff73a5c301de885633bde2efa872d8` |
| — | Dependents | no rows reference the public row (`catalyst_user_state` is empty) |

Before-state of the removed row: id `37db00d1-5914-4a84-946c-04a80597159f`, symbol INTU, `event_type` earnings, `event_date` 2026-07-30, `event_time`/`published_at` 2026-07-30T20:00:00Z, provider `catalyst_intelligence`, `provider_article_id` `701edd3e-…`, `source_name` intuit, `verification_state` provider_reported, created/updated 2026-12-09T17:58:27.335131Z, facts `{attribution_class: direct, intel_canonical_key: ci:INTU:PRODUCT_STRATEGY_EVENT:0990fffbc7b5, intel_distribution_event_id: 701edd3e-…, intel_ingested_at: 2026-10-01T22:11:14.159Z, intel_lifecycle: announced, intel_materiality: 80, intel_verification: VERIFIED_PRIMARY, ticker_specific: true, v2_fetched_at: 2026-12-09T17:58:27.238Z, v2_freshness_class: stale_for_display, v2_taxonomy: EARNINGS}`.

Write (~17:58:40 UTC): one `DELETE … WHERE dedupe_key = 'intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb'` inside a guarded block that raises (and rolls back) unless the affected-row count is exactly 1. It completed without raising.

| After | Result |
| --- | --- |
| Affected rows | **1** (guard passed; `catalyst_events` 94,681 → 94,680; `intel:v1:` rows 13 → 12) |
| Incorrect key | absent (0) |
| INTU `earnings` intel row on 2026-07-30 | 0 |
| Other 12 trial rows | present; NAMM and MKZR row md5 unchanged |

## 5. Preservation

- `earnings:INTU:2026-08-25`: 1 row, md5 `16ff73a5c301de885633bde2efa872d8` before and after.
- Canonical intel event `701edd3e-…`: 1 row, md5 `819a68e9de36b8985d56f8a9fafa2b59` before and after (`distribution_status` still `ready`).
- Evidence row, primary-ticker row and raw IR item `605f8c47-…`: present; content identical to the pre-write read.
- Corrected logic (deployed source, run locally on the event fields, no production access): disposition `schedule_announced`; public `earnings` type not permitted; eligibility rejects as `schedule_only_calendar / earnings_schedule_announced`. Assignment 3 regression files: 18 passed, 0 failed.
- No republication was run. The intel event remains `ready`; because the public key is now free, a future authorized distribution page would re-evaluate it and, under the deployed rules, reject it.

## 6. NAMM and MKZR (read-only)

| Key | Classification | Basis |
| --- | --- | --- |
| NAMM `intel:v1:7fbc9a44-…` | **VERIFIED CORRECT** | GlobeNewswire release "Namib Minerals Reports First-Half 2026 Financial Results and Provides Business Update"; body "today announced its financial results for the six months ended June 30, 2026"; public date 2026-10-01 = publication date; no `scheduled_date`; no calendar earnings row for NAMM; corrected classifier → `results_reported` |
| MKZR `intel:v1:8326a0d9-…` | **VERIFIED CORRECT** | GlobeNewswire release "MacKenzie Realty Capital Reports FY 2026 Financial Results…"; body "today announced its financial results for the year ended June 30, 2026"; public date 2026-09-30 = publication date; no `scheduled_date`; no calendar earnings row for MKZR; corrected classifier → `results_reported` |

Limits: neither event carries a persisted `earnings_disposition` (the news adapter does not store one), so the classification rests on title and summary text. Evidence is Tier-2 secondary (wire release), attribution from the provider's exchange-qualified ticker at 0.90. Reported figures were not checked against filings. No row was changed.

## 7. Penny Continuation

- `PENNY_CONTINUATION_PUBLISH_ENABLED` remains set.
- Before deployment the bridge logged only RPC start/complete lines. After deployment, natural publications emit the structured line:

| Time (UTC) | candidates | upsert_rows | applied | already_current | rejected | transport_failures | limitation | stop_reason | delivery_policy |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 17:58:36 | 14 | 3 | 3 | 0 | 0 | 0 | none | persisted | documented_delayed |
| 18:01:35 | 14 | 5 | 5 | 0 | 0 | 0 | none | persisted | documented_delayed |
| 18:01:48 | 14 | 5 | 5 | 0 | 0 | 0 | none | persisted | documented_delayed |

- No error-level bridge log lines after deployment. Radar feed kept publishing (generation synced 18:01:24, session `market`, not stale, 176 candidates).
- Stored handoffs: 14, all for session 2026-12-10, all same-day validity, none revoked. Yesterday's JEM/RKTO are no longer stored (expired by the existing safeguard; not extended).
- **Pending natural acceptance:** late-session next-AM carry (no multi-day handoff has occurred yet), revocation in practice (`revocations_applied` 0 so far), and AM Inbox display. Nothing was manufactured or replayed.

## 8. Catalyst collectors — runtime evidence

| Function | Natural execution after deploy | Result |
| --- | --- | --- |
| `sync-catalyst-ir` | 18:00:03 UTC (job 51) | completed, 1/1 source, 10 seen, 10 duplicates, 0 errors, `intel_distribution_dry_run: null` (distribution off) |
| `sync-catalyst-news` | none — no scheduled job calls it | deploy success only; **runtime not accepted** |
| `sync-catalyst-company-events` | none — no scheduled job calls it | deploy success only; **runtime not accepted** |

No extra ingestion was triggered for testing.

## 9. Protected state (read 18:01:43 UTC)

| Item | State |
| --- | --- |
| SQL migration ledger | 92, last hash `a8698952…84f33318` — unchanged |
| Scheduled jobs | 35, fingerprint `15e19a7f4f542eac4dea335d2bddd042` — identical to 2026-12-09 |
| Secrets | 19 names, identical to post-Assignment-2 set; four Catalyst distribution gates, newsletter gates and historical gates absent |
| Penny publisher | enabled |
| Catalyst campaign | no page run; cursor `2026-10-02T22:25:07.483108+00:00` / `994f8c1c-67cf-40ce-93cb-bdb9d4761de7` preserved; intel events 2,468, ready 15 — unchanged |
| Newsletter containment | visitor and signed-in INSERT denied; 7 subscribers |
| SEC recovery | 1/39 (`2026-10-26`), revision 15, last updated 2026-12-04 — unchanged |
| Radar Fly v52 / rollback v51, historical worker v102, DTCX halt, run #20 | not inspectable from Lovable Cloud; not touched |
| Vercel, frontend publishing, migrations, cron, secrets, MCP | not touched |

## 10. Defects, blockers and pending items

- No new material runtime defect observed.
- `sync-catalyst-news` and `sync-catalyst-company-events` cannot be runtime-accepted without an authorized invocation; they have no schedule.
- Runtime version numbers remain unreadable; rollback is by source commit.
- Penny next-AM carry, revocation behaviour and AM Inbox display: pending a natural late session / next morning.
- Intel event `701edd3e-…` stays `ready` with a free public key; safe only because the deployed rules reject it. Recorded for the next distribution campaign.
- Not re-run: Operations audit, account path, newsletter delivery, SEO.

Evidence copies: `closeout1-evidence/` in project Files.
