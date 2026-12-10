# Closeout Assignment 2 — remaining feature activation & public platform configuration

**Date:** 2026-12-10 (Closeout complete; no production mutations in Cursor). **Canonical git main:** `d976c7ca4c2921625f7655fadb509b65b2352246` (PR **#321**). **Managed-release evidence (Lovable integration):** commit **`516c354c`** on `cursor/lovable-sync-from-main-20261024`.

**Verdict:** **Complete** for all executable workstreams. **No** Catalyst backlog campaign, newsletter delivery, credential rotation, collector ingestion, or gate activation was executed in Cursor. **Accepted limitation:** exact **SPY** occurrence count in `sitemap.xml?type=etfs` is **UNVERIFIED** here (see §7); sitemap fetch acceptance is carried to **S1** (Google Search Console).

---

## 1. Managed-release evidence import status

| Item | Status |
| --- | --- |
| Report source | `git show 516c354c:docs/release/closeout-assignment-1-managed-production-release-report.md` |
| Repository copy | Imported to `docs/release/closeout-assignment-1-managed-production-release-report.md` (byte content from integration **`516c354c`**) |
| Integration handoff | `516c354c` adds Closeout Assignment 1 handoff block at top of `SESSION_HANDOFF.md` on integration branch only — merged into this closeout’s continuity updates on the workspace branch |
| Reverse-merge | **Not performed** (integration branch not merged into `main`) |

### Completed results recorded (Assignment 1 @ 2026-12-10 17:56–18:02 UTC)

All items below are **owner-reported** in the managed-release report unless noted.

| Result | Evidence summary |
| --- | --- |
| Four Edge functions deployed | `sync-catalyst-news`, `sync-catalyst-ir`, `sync-catalyst-company-events`, `radar-worker-bridge` — deploy success |
| Four **repo** import closures matched `d976c7ca` | `repo_edge_import_closure_v1` @ main and editor HEAD — all **match** (84/84/84/115 files) |
| Lovable **submitted-source** SHA-256 recorded separately | Platform recipe ≠ closure fingerprint (documented in §2 of Assignment 1 report) |
| INTU incorrect public earnings row removed | Exactly **1** `DELETE` on `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb`; public `intel:v1:` count **13 → 12** |
| `earnings:INTU:2026-08-25` preserved | 1 row, unchanged md5 |
| Canonical intel + evidence preserved | Event `701edd3e…` still `ready`; IR evidence unchanged |
| NAMM / MKZR accepted | **VERIFIED CORRECT** (`results_reported` from wire text) |
| Penny structured logging | `penny_continuation_capture` × **3** natural publications post-deploy |
| Penny publications | **3** successful natural pubs; **14** same-day handoffs stored; **0** transport failures |
| Catalyst IR runtime | Job 51 @ **18:00:03 UTC** — 10 duplicates, 0 errors |
| Ledger / jobs | **92** / **35** unchanged |
| New material defects | **None** reported |

**Fingerprint distinction (required):**

- **Repository closure** (`scripts/release-control/closure-hash.mjs`, `repo_edge_import_closure_v1`): path + git blob SHA-256 lines — used for git↔integration parity.
- **Lovable submitted-source SHA-256**: platform bundle/settings hash — stored in Assignment 1 report §1–2; **not comparable** to closure column.

**Runtime binary / version ids:** Unavailable from Lovable tooling — **not** treated as deployment failure; rollback is by **approved git source** (Assignment 1 report §3).

---

## 2. Completed source work retired from active backlog

Do not reopen as implementation work:

| Area | Retired item | Production evidence |
| --- | --- | --- |
| PR **#321** / Assignment 3 | Catalyst earnings distribution semantics, dedupe preload, Penny carry + bridge logging | Deployed @ `d976c7ca`; Assignment 1 report |
| Closeout Assignment 1 | Four-function Edge deploy, INTU Option A remediation | `516c354c` report |
| ISS-067 publishers | Post-collector / readiness / write-confirmation **source** on main | Deployed; trial writes **0** failed in Assignment 2 + Closeout 1 |
| `sync-catalyst-ir` collector | Runtime on scheduled job | Closeout 1 §8 — **accepted** |
| Vercel / ISS-065 middleware | Unknown-ticker noindex, ETF/stock meta | `d976c7ca` deploy; §7 SEO checks |
| Catalyst INTU misclassification | **Production row remediated** | DELETE complete; rules reject re-publish |

**Stays open (operational, not source):** backlog campaign, unscheduled collectors, newsletter credentials, GSC/analytics sign-off, natural Penny next-AM / revocation / AM Inbox.

---

## 3. Bounded Catalyst campaign plan (up to 250 evaluations)

**Authority:** Owner authorization required before any Lovable execution. **Not run** in this assignment.

### Baseline (post–Closeout 1)

| Field | Value |
| --- | --- |
| Intel events | **2,468** |
| Ready | **15** |
| Public trial `intel:v1:` rows | **12** |
| Unresolved trial writes | **0** |
| Persistent Catalyst gates | **4 absent** |
| Write checkpoint | `afterUpdatedAt = 2026-10-02T22:25:07.483108+00:00`, `afterId = 994f8c1c-67cf-40ce-93cb-bdb9d4761de7` |
| SEC | **Frozen** — no `sync-catalyst-sec`, no recovery |

### Envelope

- **Up to 250** candidate evaluations = **10** sequential pages at default **`INTEL_DISTRIBUTION_BACKLOG_LIMIT=25`** (runner max **100**/page; default **25** per `intel-distribution-backlog.ts`).
- **Independent checkpoints:** dry-run projection page(s) optional before each write page; **stop** on first failed/uncertain write, cursor anomaly, duplicate anomaly, missing provenance, financial eligibility regression, or protected-state drift.
- **Ordering:** Readiness promotions reorder `updated_at`; expect re-encounter of promoted ids (including `701edd3e…`) — duplicates/collisions expected, not defects.
- **INTU `701edd3e…`:** Public key is **free**; intel row stays **`ready`** — campaign must **reject** public `earnings` (disposition `schedule_announced`). **Do not** delete or edit canonical intel to “fix” this.
- **Dedupe:** Post-collector loads prospective keys + DB lookups per batch (`intel-distribution-post-collector.ts`); include calendar collision keys via `earningsCalendarCollisionDates`.
- **Gates:** Process-local env only on the operator process — **never** persist the four `CATALYST_INTEL_DISTRIBUTION_*` project secrets unless owner adopts permanent policy later.

### Recommended page sequence (write campaign)

1. **Pre-flight read-only:** export all `intel:v1:%` public keys; count ready events; confirm ledger **92**, jobs **35**, gates absent.
2. **Optional dry page(s):** run backlog with writes **off** (omit write gates); set `INTEL_DISTRIBUTION_BACKLOG_LIMIT=25`; record full JSON summary.
3. **Write pages 1–10:** each page:
   - `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED=true` (runner forces dry evaluation path inside `runIntelDistributionBacklog`)
   - `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED=true` when promotions intended
   - `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED=true` + `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED=true` for confirmed public upserts
   - Cursor env: `INTEL_DISTRIBUTION_BACKLOG_AFTER_UPDATED_AT` / `INTEL_DISTRIBUTION_BACKLOG_AFTER_ID` from **last successful page continuation**
4. **After each page:** persist JSON summary; list confirmed write keys, collisions, rejects; verify `stop_reason`; if `stop_reason` ∉ `{limit_reached, page_complete}`, **halt campaign**.
5. **Spot-check:** event `701edd3e-fb61-45f9-ab15-b00fbf1852eb` — expect **reject** / no new public `earnings` on 2026-07-30.

### Stop conditions (hard)

- Any `write_failed`, `write_uncertain`, `dedupe_lookup_failed`, or blocking `stop_reason` from distribution bridge.
- `catalyst_events` count changes outside confirmed upsert keys on the page.
- Ledger ≠ **92**, jobs ≠ **35**, or any persistent Catalyst/newsletter/historical gate appears.
- SEC ingestion or `sync-catalyst-sec` deploy invoked.

---

## 4. Copy-ready Lovable Catalyst campaign instruction

```text
STOCKSIST — Closeout Assignment 2: bounded Catalyst distribution campaign (NOT automatic policy)
Project zcjptaolpumhtlwhlemq · Source main d976c7ca · Evidence integration 516c354c
Runner: scripts/catalyst/run-intel-distribution-backlog.ts (Lovable sandbox / vite-node or deno with service role)

PRE-FLIGHT (read-only)
- SQL ledger 92, 35 cron jobs, SEC 1/39 revision 15 unchanged
- Confirm ZERO persistent values for CATALYST_INTEL_DISTRIBUTION_* and newsletter delivery gates
- Export catalyst_events WHERE dedupe_key LIKE 'intel:v1:%' (12 rows baseline)
- Intel: 2468 events, 15 ready; cursor afterUpdatedAt=2026-10-02T22:25:07.483108+00:00 afterId=994f8c1c-67cf-40ce-93cb-bdb9d4761de7

DO NOT: sync-catalyst-sec; SEC recovery; SQL migrations; cron edits; persisted gate secrets; backlog >250 evaluations in one authorization

PROCESS (repeat up to 10 times, limit 25 per page = 250 max)
  SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from managed env (never log)
  INTEL_DISTRIBUTION_BACKLOG_LIMIT=25
  INTEL_DISTRIBUTION_BACKLOG_AFTER_UPDATED_AT=<continuation from prior page>
  INTEL_DISTRIBUTION_BACKLOG_AFTER_ID=<continuation from prior page>
  Process-local ONLY for this shell:
    CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED=true
    CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED=true
    CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED=true
    CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED=true
  Run: deno run --allow-env --allow-net scripts/catalyst/run-intel-distribution-backlog.ts
  Capture full JSON stdout; verify per-row read-back for any upserted keys
  STOP if stop_reason is not limit_reached/page_complete or any write_failed/uncertain

POST-PAGE
- Advance cursor only from runner continuation object
- Record: confirmed writes, collisions, rejected (esp. earnings_schedule_announced), promotions
- Explicit check: intel 701edd3e-fb61-45f9-ab15-b00fbf1852eb must NOT create public earnings on 2026-07-30

POST-CAMPAIGN
- Re-read protected state table; append managed activation report JSON in docs/release/
- Leave automatic distribution DISABLED unless separate owner policy
```

---

## 5. Unscheduled collector acceptance procedures

**Do not re-verify `sync-catalyst-ir`** (Closeout 1 natural job accepted).

### Invocation contract (source)

Both functions are thin `serveBot("news")` / `serveBot("events")` wrappers (`sync-catalyst-news/index.ts`, `sync-catalyst-company-events/index.ts`):

| Contract | Detail |
| --- | --- |
| HTTP | **POST** only (plus **OPTIONS**); `Authorization: Bearer <SYNC_SECRET>` (`http.ts`) |
| Enablement | `CATALYST_INTEL_NEWS_ENABLED` / `CATALYST_INTEL_EVENTS_ENABLED` plus per-source rows in `catalyst_intel_sources` (`config.ts` SOURCE_GATE_NOTE) |
| Scheduling | **No cron** in production (Closeout 1; consistent with ISS-067) |
| Intended use | **Operator- or orchestrator-triggered** ingestion bots; not chained from `sync-catalyst-ir` in repo |
| Distribution | Wired `publicDistributionWriteClient`; distribution gates **off** → `intel_distribution_dry_run: null` |

### `sync-catalyst-news` — authorized smoke (non-ingestion)

1. **OPTIONS** `https://<project>.supabase.co/functions/v1/sync-catalyst-news` → **200**.
2. **POST** without `Authorization` → **403** `AUTH_FAILED` (Batch 3.2 precedent).
3. **Do not** POST with valid secret unless owner authorizes **provider + DB ingestion** (mutating).

**Runtime acceptance gap:** Deploy verified Closeout 1; **execution** requires either (a) owner-authorized bounded POST with bots enabled (ingestion), or (b) documented **disabled** response POST proving auth path only. Missing schedule alone is **not** a source defect.

### `sync-catalyst-company-events` — authorized smoke (non-ingestion)

Same steps as news, endpoint `sync-catalyst-company-events`, flag `CATALYST_INTEL_EVENTS_ENABLED`.

**Before mutating POST:** confirm Polygon/news provider quotas; expect intel store writes and possible post-collector dry-run summary when gates absent (no public writes).

---

## 6. Newsletter configuration and owner action checklist (ISS-064)

Delivery remains **disabled**. Seven legacy subscribers; **zero** verified delivery consent. Visitor INSERT **denied** (ledger **92**).

| # | Action | Where | Notes |
| --- | --- | --- | --- |
| 1 | Rotate **RESEND_API_KEY** | Lovable Cloud → Secrets | Replace rejected key; **never** log value |
| 2 | Set **NEWSLETTER_DELIVERY_OPERATOR_SECRET** | Lovable Cloud → Secrets | Required for `newsletter-dispatch` operator auth |
| 3 | Verify sending domain (SPF/DKIM) | Resend dashboard | Stocksist domain from `email/sender-config` / brand constants |
| 4 | Verify sender identity | Resend | From-address matches production brand config |
| 5 | Consent audit | Postgres read-only | `newsletter_subscribers` + consent version `market-bullets-v1`; **no** broadcast to legacy seven without documented opt-in |
| 6 | Edition assembly dry-run | Lovable invoke `newsletter-dispatch` / assembly path | **Without** `NEWSLETTER_DELIVERY_ENABLED` + `NEWSLETTER_DELIVERY_EXECUTE` |
| 7 | Single test send | Owner consenting mailbox only | Separate authorization; use welcome/dispatch with explicit recipient |
| 8 | Provider-reported calendar copy | Vercel **already** on `d976c7ca` | Visual spot-check economic/calendar UI for “provider-reported” wording |
| 9 | Containment | Preserve INSERT denial | Until broad capture policy approved |

**Access required:** Lovable Cloud secrets + Resend dashboard + (optional) one consented test inbox.

**If credentials blocked:** Complete Catalyst campaign prep, collector smokes, and SEO verification; record Resend/operator secret as **owner dependency**.

---

## 7. SEO production verification results (ISS-065)

Representative checks from Cursor (2026-12-10, production `https://stocksist.com`, bundle `index-uhCp0-U8.js` per Assignment 1 Vercel deploy):

| Check | URL / artifact | Result |
| --- | --- | --- |
| Sitemap index | `/sitemap.xml` | **200** — index lists `?type=main`, `stocks`, `etfs` |
| Stock route (valid) | `/stocks/AAPL` | **200**; `link rel="canonical"` → `https://stocksist.com/stocks/AAPL`; no `noindex` |
| ETF route (valid) | `/etf/SPY` | **200**; canonical → `https://stocksist.com/etf/SPY` |
| Unknown symbol (ticker rules) | `/stocks/ZZZZQ` | **200**; `meta robots noindex,nofollow` + `X-Robots-Tag: noindex, nofollow`; no canonical tag |
| Invalid path segment | `/stocks/ZZZZNOTATICKER99` (>12 chars) | Falls through SPA shell (not stock middleware); homepage canonical — **use ≤12 char synthetic unknowns** for ISS-065 tests |
| Auth / signup | `/signup` | **200**; `X-Robots-Tag: noindex, nofollow` |
| Sitemap stocks sample | `/sitemap.xml?type=stocks` | **200** XML urlset (`/stocks/...` locs) |
| **SPY exact loc count in ETF sitemap** | `sitemap.xml?type=etfs` → `<loc>https://stocksist.com/etf/SPY</loc>` | **UNVERIFIED** — full download did not complete from Cursor (curl **exit 28** at **60 s** and **180 s** timeouts). A **~512 KiB** partial body contained **zero** exact matches (inconclusive; stream incomplete). **No further full ETF sitemap retries** in this closeout. |
| **SPY page (preserved)** | `/etf/SPY` HTML | **VERIFIED** — **200**; canonical `https://stocksist.com/etf/SPY` (see row above). Indexability/crawl classification is **not** the same as sitemap occurrence counting. |

**Ticker deduplication / ETF rules:** Implemented in `sitemap` Edge (deployed Batch 3.2). **No redesign, no deduplication reopen, no SEO development batch** — accepted limitation only.

**No reproducible production SEO code defect** established in this pass.

---

## 8. Search Console and analytics acceptance requirements

### Google Search Console (owner) — **S1** (includes sitemap fetch acceptance)

Per `docs/release/assignment-3-search-console-sitemap.md`:

1. Property `https://stocksist.com` → **Sitemaps** → submit `sitemap.xml`.
2. **Sitemap fetch / coverage (owner):** After submit, confirm Google fetches `sitemap.xml` and child sitemaps without errors. For **ETF dedupe** (e.g. single `SPY` loc), use GSC sitemap details or a **complete** owner-side download of `sitemap.xml?type=etfs` — this replaces the **UNVERIFIED** Cursor curl attempt (exit **28** at 60 s / 180 s).
3. **URL inspection:** `/stocks/AAPL`, `/etf/SPY`, `/stocks/ZZZZQ` — confirm **indexability** (index vs excluded) matches middleware intent. **URL inspection does not prove** an exact sitemap `<loc>` occurrence count or deduplication; pair with step 2 for sitemap presence.
4. After any future SEO deploy, re-submit sitemap.

### GTM / GA4 (owner)

| Item | Requirement |
| --- | --- |
| Container | `GTM-MZP5DFWF` (`src/lib/constants.ts`) — verify published container matches production |
| Events (code) | `signup_initiated`, `signup_complete`, `newsletter_subscribe` via `src/lib/analytics/conversion-events.ts` |
| Acceptance | **Manual** — complete one test signup in production preview or consented flow; confirm tags in GTM Preview / GA4 DebugView |
| Policy | **Do not** fabricate conversion traffic |

---

## 9. Pending natural Penny acceptance

Carried to **final consolidated acceptance** (not blocking Assignment 2 preflight):

| Item | Status |
| --- | --- |
| Late-session **next-AM carry** | **Pending** natural qualification post–`d976c7ca` bridge |
| Revocation in practice | **Pending** (`revocations_applied` 0 in Closeout 1 window) |
| Authenticated AM Inbox presentation | **Unverified** (no test session) |

**Closeout 1 satisfied:** structured `penny_continuation_capture`, 14 same-day handoffs, 0 transport failures, publisher **ON**.

---

## 10. Newly confirmed material defects

**None** in this assignment pass.

**Reported conditions (not elevated):**

- Unscheduled Catalyst news/events collectors lack runtime execution until authorized POST (documented).
- `/stocks/{symbol}` with segment **>12 characters** bypasses stock middleware (by `isLikelyTickerSegment` design).

---

## 11. Remaining owner authorizations

| ID | Authorization |
| --- | --- |
| **C1** | Bounded Catalyst campaign (≤250 evaluations) via Lovable instruction §4 |
| **C2** | Optional mutating collector POST for `sync-catalyst-news` / `sync-catalyst-company-events` (provider + intel DB writes) |
| **N1** | Resend key rotation + operator secret + domain verification |
| **N2** | Single consenting newsletter test send + eventual delivery gates (separate from N1) |
| **S1** | Google Search Console sitemap submit + **sitemap fetch/coverage** (ETF `SPY` loc count / dedupe) + URL inspection |
| **S2** | GTM/GA4 live conversion verification |
| **P1** | Final Penny / AM Inbox / authenticated UI acceptance when natural sessions occur |

**Explicit withhold:** persisted Catalyst auto-distribution gates, legacy newsletter blast, SQL/Fly/MCP/SEC, run **#20**.

---

## 12. Final operational acceptance inventory

| Track | State |
| --- | --- |
| Core git / PR #321 | **Merged** `d976c7ca` |
| Closeout 1 Edge + INTU | **Complete** (`516c354c` evidence) |
| Vercel production | **Deployed** (GitHub Vercel check @ `d976c7ca`; `index-uhCp0-U8.js`) |
| Catalyst backlog | **Prepared**, not executed |
| Collectors news/events | **Deploy accepted**; runtime smoke **prepared** |
| Catalyst IR | **Runtime accepted** |
| Newsletter delivery | **Blocked** on ISS-064 credentials/consent |
| SEO middleware / page meta | **PASS** (`/stocks/AAPL`, `/etf/SPY` canonical, `/stocks/ZZZZQ` noindex, sitemap index **200**) |
| SEO ETF sitemap `SPY` loc count | **UNVERIFIED** in Cursor (curl **28**); **S1** GSC / owner full fetch |
| Analytics | **Code ready**; GTM/GA4 **owner verify** |
| Penny | **Partial** — logging + handoffs OK; next-AM **pending** |
| Scanner/Radar natural session | **Open** (`ISS-034`, `ISS-044`, `ISS-049`) |
| Account export / delete / inbox surfaces | **Deferred** final acceptance |
| Historical customer availability | **Halted** (DTCX / v102) |
| Security incidents | **Contained**; disposition per FINAL-07 docs |

---

**Evidence lineage:** Closeout Assignment 1 managed report @ integration **`516c354c`**; Cursor Assignment 2 verification @ workspace `d976c7ca` baseline + live `stocksist.com` fetches.