# Batch 3.3 — final controlled feature activation (disposition)

**Date:** 2026-12-08 (22:05–22:15 UTC) · **Executed by:** Lovable Cloud · **Canonical main:** `07244f4d`
**Verdict:** Nothing activated. No feature is ready to switch on today. No migration, deployment, secret change, publish, email or provider request.

## 1. Catalyst Intelligence — dry run

**Method.** Read-only snapshot of stored events, tickers and evidence. The deployed-source functions `runPostCollectorIntelDistribution`, `assessIntelDistributionReadiness`, `projectIntelDistributionBundleReadiness` and `evaluateIntelDistributionBundle` were run locally through the real `createSupabaseIntelStore` over a snapshot-backed client whose insert/update/upsert/delete/rpc throw. The process had file-read permission only (no network, no environment access). The only switch supplied, process-locally, was `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED`. Write attempts: **0**.

**Inventory.** 2,468 intel events: 2,158 typed `SEC_FILING`; 310 typed otherwise. Of those 310, **278 have SEC-filing evidence** (financing / M&A read from filings) and **32 have no SEC source** (21 company IR, 11 press-release news).

### A. Strict non-SEC set (32 events — all that exist)

| | Count |
|---|---|
| Evaluated | 32 |
| Readiness: would promote (in memory only) | 26 |
| Readiness: rejected | 6 — 4 `blocked_verification: INVALIDATED`, 2 `missing_primary_ticker` |
| Supported path result | eligible 26, projected 26, rejected 6, upserted 0, mode `dry_run` |
| With existing public rows applied | **projected 23**, skipped 3 (`earnings_calendar_row_present`), rejected 6 |

- Projected public types: 14 company news, 4 earnings, 4 product/contract, 1 M&A. 23 distinct `intel:v1:` keys, none already public.
- Authority: 19 company IR (Tier 1 primary, `VERIFIED_PRIMARY`, attribution 0.97, direct primary ticker) — **all one issuer (Intuit)**; 4 press-release news (Tier 2, `REPORTED`, attribution 0.90).
- Public rows would carry `verification_state = provider_reported`.

### B. By event type only (250 most recently updated of the 310)

Supported path: eligible 250, projected 250, rejected 0. With existing public rows applied: projected 249, skipped 1 earnings duplicate. **243 of these rest on SEC-filing evidence** (180 financing, 60 M&A). Reported for completeness; these are SEC-derived and are not counted as eligible.

### Observations (source behaviour, not changed)

1. **SEC freeze is by event type / collector, not by evidence.** The SEC collector passes no source type to the post-collector step, so an SEC-sourced event typed `FINANCING` or `M_AND_A` is not frozen by the readiness rule. The SEC collector has no public write client, so it cannot publish; but with readiness-persist on it could mark such events `ready`. The SEC collector was not part of the Batch 3.2 redeploy.
2. **The dry-run path does not check duplicates.** Existing public keys are loaded only in write mode, so the in-function dry run over-reports (26 vs 23 here).
3. **Live runs only consider events created or updated in that run.** Enabling the gates does not distribute the existing backlog.

### No persistent change

Before and after: 2,468 events, 0 `ready`, identical fingerprint `ce293868…`; public rows with `intel:v1:` keys 0.

### Exact remaining activation operation

1. Decide observation 1 (accept, or correct before readiness-persist is enabled).
2. Set `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED=true`; review one natural `sync-catalyst-ir` / `sync-catalyst-news` run summary.
3. Then set `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED=true`, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED=true`, `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED=true`.

## 2. Penny Continuation — acceptance pending

- Retained observations at 22:07 UTC: candidates hold only today's after-hours generation (102 rows, 34 under $1, 0 with verified evidence); the closed snapshot is empty; carryover snapshots (Dec 3, 4, 7) are after-hours, 0 with evidence. Handoffs: 0.
- Today's regular-session rows are no longer retained, so no v52 regular-session evidence exists to assess.
- **Pending for the next natural regular session (2026-12-09).** Check during market hours: sub-$1 candidates with `penny_publisher_verified_evidence`.
- `PENNY_CONTINUATION_PUBLISH_ENABLED` not set. Fly v52 was not inspected from here.

## 3. Account functionality — not run

**Blocker:** no disposable test account has been designated. The only signed-in identity available here is the owner's own session, which must not be exported or deleted. Creating or confirming an account directly in the auth store is not a supported test mechanism.

**Requirement:** one throwaway account created through the normal signup (owner-controlled mailbox, email confirmed), named explicitly as authorized for export and deletion, plus either its sign-in or the owner running the four steps while signed in as it: export → export as another user is refused → newsletter preferences → delete with confirmation.

## 4. Newsletter — remains disabled (owner actions)

1. Replace `RESEND_API_KEY` with a valid key.
2. Verify the sender domain in Resend.
3. Add `NEWSLETTER_DELIVERY_OPERATOR_SECRET` (new random value).
4. Obtain real consent: 7 subscribers, 0 with recorded consent — a send reaches nobody until subscribers confirm through the signup flow. No backfill.
5. Only then `NEWSLETTER_DELIVERY_ENABLED=1` and `NEWSLETTER_DELIVERY_EXECUTE=1` for a supervised send.

Editions 0, delivery records 0.

## 5. SEO and conversion (owner actions)

1. Submit `https://stocksist.com/sitemap.xml` in Google Search Console (re-submit so the 5,772 removed stock/ETF duplicates drop out).
2. Confirm in Tag Manager that `signup_initiated`, `signup_complete` and `newsletter_subscribe` are forwarded to GA4 (container is present; forwarding is not visible from here).

## 6. Disposition

| Feature | State | Ready to activate |
|---|---|---|
| Catalyst distribution | Dry run passes on 23 genuinely non-SEC events | Dry-run gate only; writes after decision on observation 1 |
| Penny Continuation | Evidence pending next regular session | No |
| Account export / deletion | Signed-in path unverified | No — needs disposable account |
| Newsletter delivery | Four owner blockers | No |
| SEO / conversion | Deployed; owner follow-ups | Already live |

**Must remain disabled:** Penny publish gate, newsletter delivery gates, Catalyst write / operator / readiness-persist gates.

## 7. Protected scope (read-only checks)

Ledger 92 (last 92); 35 scheduled jobs, fingerprint `15e19a7f…` identical; forward outcomes 437,328; profiles 1,147; episodes 109,332; episode-event links 894; SEC recovery revision 15, one partition; subscribers 7; editions, deliveries, deletion requests, Penny handoffs 0; 18 secret names, no activation gate present. Fly (Radar v52, historical v102) not inspected from here.

Evidence: `/mnt/documents/batch3.3-evidence/`.
