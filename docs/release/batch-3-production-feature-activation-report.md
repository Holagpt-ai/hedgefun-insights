# Batch 3 — consolidated production feature activation (Lovable Cloud readiness execution)

**Date:** 2026-12-08, 18:58–19:10 UTC. **Verdict: BLOCKED for all five activations — nothing was activated.**
**Editor:** `009e2238` (source identical to main `94d25b69` for the inspected paths). Read-only execution: no migrations, deploys, publish, secret or flag changes, emails, deletions, ingestion.

## Summary table

| Feature | Already operational | Ready to activate | Actual blocker | Exact remaining owner action |
| --- | --- | --- | --- | --- |
| Penny Continuation | Read path only (signed-in read RPC present; 0 handoffs stored) | No | ISS-060: producer can never complete its evidence windows. ISS-061: publisher refuses the production session label | Approve one fix PR + Fly worker and bridge deploy; then observe one regular session; then set the flag |
| Catalyst distribution | Collectors running; distribution switched off | No | ISS-062: no code path marks an event `ready`; real dry run = 0 eligible of 250 | Approve the promotion rule (fix PR + collector deploy); then enable dry run, then writes |
| Newsletter | Dispatch gate (returns `disabled`), unsubscribe token check | No | ISS-064: email key rejected by Resend; movers source last updated 2026-08-22; calendar filter matches 0 rows; 0 subscribers with consent | Replace the email key; approve content fixes; add operator secret; collect consent |
| Account deletion/export | Fail-closed checks only | No | ISS-063: `account-export` crashes for any bearer token (`supabaseKey is required`); `account-delete` and `newsletter-manage` share the same line | Approve fix + deploy of three functions; then one disposable test account |
| SEO/conversion | Sitemap, canonical tags, robots, tag manager container | Mostly | ISS-065: unknown tickers return HTTP 200 and indexable; 5,772 ETF symbols also listed as stock pages; signup event missing on four of five signup forms | Search Console: confirm property and submit sitemap; confirm tag manager forwards the three events |

## 1. Penny Continuation

- Production rows at 18:59 UTC (regular session 2026-12-08): 176 Radar candidates, 10 priced under $1, **0 with `penny_publisher_verified_evidence`**. All 10 carry `penny_publisher_evidence_limitation = deferred_incomplete_five_minute_windows`. The carryover snapshots for Dec 3, 4 and 7 (after-hours) carry none either. No history of earlier regular sessions is stored, so earlier days could not be examined.
- Cause, from the producer source (ISS-060): evidence needs three completed five-minute windows ending at now−10 min, now−5 min and now, so the earliest window starts at now−15 min. The worker's default bar retention is 12 minutes (`services/scanner-stream-worker/src/radar/config.ts`). The earliest window therefore always starts with about three minutes of missing bars and fails the 60-second leading-silence rule. The running worker's settings were not inspected; the observed 10 of 10 result matches the default.
- Second defect (ISS-061): the bridge publisher stops with `session_kind_unsupported` unless the session label equals `regular`. The worker sends, and production stores, `market`. With the flag on, nothing would publish.
- Safeguards read in source and intact: no synthesis of evidence from other fields; session date must match; 120 s observation age; 900 s documented delay; regular session only. Flag accepted values: `1` or `true`.
- AM Inbox read path: `penny_continuation_handoff_list_active_v1` — visitor denied, signed-in allowed, service allowed. `penny_continuation_workflow_handoffs` holds 0 rows. Not exercised in a browser.
- **State preserved: disabled.** `PENNY_CONTINUATION_PUBLISH_ENABLED` is not set.

## 2. Catalyst Intelligence distribution

- Inventory: 2,468 intel events, **all `distribution_status = observation`**. Public `catalyst_events`: 92,989 rows (92,902 `provider_reported`, 87 `attribution_invalidated`).
- Dry run: the existing `runIntelDistributionBatch` was run locally in dry-run mode on a read-only snapshot of the 250 most recently updated events (2026-10-22 → 2026-12-08), with the full set of public dedupe keys. Result: **eligible 0, projected 0, rejected 250 (`distribution_observation_only`), upserted 0.**
- Cause (ISS-062): the pipeline creates every event as `observation`, reconciliation preserves it, and no function, migration or script sets `ready`.
- Labelled counterfactual (status forced to `ready`, same snapshot, not production state): 37 would project (23 financing, 7 M&A, 3 conference, 3 other material, 1 earnings), each with a distinct `intel:v1:` key; 212 SEC filings rejected as ambiguous collisions with existing SEC rows; 1 earnings event skipped because the calendar row already exists. Attribution, provenance and dedupe rules ran as written.
- Consumers of `catalyst_events` that would be affected by writes: catalyst calendar and symbol enrichment, AI Analyst inputs, pre-market workspace, daily brief generation, scanner alert enrichment, newsletter calendar section.
- The supported in-function dry run needs `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` set and a collector run; neither was done. Flags not set. SEC collectors and SEC recovery untouched; no redeploy.

## 3. Newsletter

- Secrets: `RESEND_API_KEY` present. `NEWSLETTER_DELIVERY_OPERATOR_SECRET`, `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE` absent. Both flags must equal exactly `1`.
- Email provider: a read-only domain listing with the stored key returned `400 validation_error: API key is invalid`. Sender-domain status could therefore not be read. Code default sender domain is `send.hedgefun.fun`; `send.stocksist.com` is used only if `NEWSLETTER_SEND_DOMAIN` is set (it is not). Whether the functions hold the same key value was not verifiable; 0 of 7 welcome emails are recorded as sent.
- Edition preview (not stored, not sent), built with the existing assembly code from today's rows: key `market-bullets-am:2026-12-08`, sections `headline` + `movers`. AM brief present (1,810 chars, generated 14:30 UTC); PM brief not yet generated.
- Content defects (ISS-064): `market_movers` was last updated **2026-08-22** and the loader has no freshness filter, so the preview lists August movers as current (first item `OPI +8400.00%`). The calendar loader filters `verification_state in ('verified','official')`; production holds neither value, so the calendar section is always empty (453 events dated today are excluded).
- Subscribers (counts only): 7 total, 4 active, **0 with recorded consent**, 3 unsubscribed. A send today would reach nobody; legacy rows stay ineligible.
- Ledger: `newsletter_editions` 0, `newsletter_delivery_recipients` 0. Claim RPC and delivery keys present; not exercised.
- Deployed behaviour probed as an outside visitor: `newsletter-dispatch` → 200 `stop_reason: disabled`; `newsletter-unsubscribe` → 403 bad token, 400 empty body; `newsletter-manage` → 401 without a token, **500** with a non-user token (ISS-063).
- The operator runner assembles and sends in one step and has no preview-only mode. Welcome retry: status moves `pending` → `sent`/`failed`; not exercised. No recurring schedule added.

## 4. Account deletion and export

- `account-export`: 401 without a token; 405 on POST; **500 with any bearer token**. Function log: `Error: supabaseKey is required` at the line reading `SUPABASE_PUBLISHABLE_KEY`, which is not present in the function environment. Signed-in users cannot export.
- `account-delete`: 401 without a token; 405 on GET; 400 `Invalid confirmation` (probe deliberately sent an invalid confirmation so it could not proceed). The next line is the same key read, so a real request would fail before any deletion. `account_deletion_requests` holds 0 rows.
- Same pattern exists in `stripe-checkout` and `stripe-portal` (billing is deferred; not probed).
- No account was deleted and no personal data was exported. Full acceptance needs one disposable test account after the fix.

## 5. Public SEO and conversion

- Sitemap: `https://stocksist.com/sitemap.xml` → 200, index of three sections. Main 36 URLs; stocks 13,998 (2 duplicates: BCPC, TPC); ETFs 5,903. `robots.txt` → 200, private areas disallowed, sitemap referenced.
- Canonical: `/stocks/AAPL` and `/stocks/aapl` → canonical `/stocks/AAPL`; `/etf/SPY` self-canonical; `www` → 308 to apex.
- Pre-IPO: 156 upcoming IPO symbols, 0 present in the stocks table, so 0 in the sitemap.
- Defects (ISS-065): an unknown ticker (`/stocks/ZZZZQQ`) returns 200 with a self-canonical and no noindex at server level (the in-browser page has noindex logic; not checked in a browser). 5,772 ETF symbols are also listed under `/stocks/` with their own canonical (example `/stocks/SPY` and `/etf/SPY`).
- Conversion: `signup_initiated` and `signup_complete` fire from the signup dialog; `newsletter_subscribe` fires only from the newsletter page — not from the footer (source of all 7 subscribers), news sidebar, all-stocks sidebar or waitlist forms.
- Analytics destination: tag manager container and a Google site verification tag are present in the live page. Whether the container forwards the three events to GA4 is not visible from here.

## 6. Consolidated authorization package

1. **One fix PR (GitHub main):** (a) Penny: bar retention ≥ 16 min or equivalent window change; publisher accepts the `market` label. (b) Catalyst: owner-approved rule that marks events `ready`. (c) Account/newsletter-manage: read `SUPABASE_ANON_KEY` as fallback. (d) Newsletter: movers freshness guard; calendar filter matching real verification values. (e) Optional: 404/noindex for unknown tickers, ETF exclusion from the stock sitemap, signup event on the other four forms.
2. **Deploys after merge (Lovable Cloud unless noted):** `radar-worker-bridge`; `account-export`, `account-delete`, `newsletter-manage`; `sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`; Fly radar worker (owner).
3. **Secrets, in order:** replace `RESEND_API_KEY` with a valid key → `NEWSLETTER_DELIVERY_OPERATOR_SECRET` (new random value) → `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED=true` → after a reviewed dry run, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED=true` + `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED=true` → after one regular session shows completed evidence, `PENNY_CONTINUATION_PUBLISH_ENABLED=1` → `NEWSLETTER_DELIVERY_ENABLED=1` + `NEWSLETTER_DELIVERY_EXECUTE=1` only for a supervised send.
4. **Owner-only:** one disposable test account; confirm sender domain in Resend; Search Console property + sitemap submission; confirm tag manager → GA4 event forwarding.

## 7. Protected scope

Before and after identical: SQL ledger **91**; 35 scheduled jobs, fingerprint `15e19a7f…`; `newsletter_editions` 0; delivery recipients 0; penny handoffs 0; deletion requests 0. Not touched: bridge v327, Fly v51, historical Fly v102, scanner, delayed-data policy, security containment, campaign halt at DTCX, run #20, SEC recovery 1/39 rev 15, secrets, flags, publish. Observed, not changed: the existing `sync-catalyst-sec` schedule ran at 19:00 UTC (HTTP 200).

Evidence: `/mnt/documents/batch3-evidence/` (newsletter preview, not sent).
