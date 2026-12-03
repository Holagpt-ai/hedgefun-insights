# Batch G — final production release manifest

**Deadline:** 2026-12-05  
**Canonical GitHub `main`:** `80092c8978ae69470ff18fcbedb93616753cf89a` (PR **#298** merged)  
**Immutable intent JSON:** `docs/release/manifests/batch-g-final-production-release-2026-12-02.v1.json`  
**Scope:** Release preparation only — **no** new feature batches, **no** production SQL from Cursor, **no** Fly scale/deploy, **no** historical resume.

---

## 1. GitHub → Lovable integration sync (complete)

| Field | Value |
| --- | --- |
| Procedure | `scripts/lovable-sync/forward-sync.mjs` with `STOCKSIST_LOVABLE_SYNC_ACTIVATED=true` |
| Pre-sync conflict | `src/integrations/supabase/previewAuthStorage.ts` drift on integration (`3917d91e`) |
| Alignment commit | `974d72d428180b8e5d4d0b1a2daa29fa86a6304a` — file restored to `main` |
| Apply result | **SYNCED** (fast-forward merge) |
| Integration tip | `e73a09ccf8f538f6ab0dde66b321c41a52cb8e5d` |
| Contains `main`? | Yes — `80092c89` is ancestor of integration tip |
| Lovable **editor** SHA | **UNKNOWN** — verify in Lovable Cloud (**ISS-040**) |

Source sync **does not** deploy Edge, SQL, Vercel, or Fly.

---

## 2. Vercel production deployment identity

| Check | Result |
| --- | --- |
| Command | `npm run integrity -- --remote` |
| Routes | 127 — 0 errors |
| **deploy-sha** | **MISMATCH** — local build from `main` `80092c89`: `/assets/index-QP9o6iH9.js`; live `https://stocksist.com`: `/assets/index-CCcY1nQ3.js` |
| Production Git SHA | **UNKNOWN** (**ISS-039**) — asset fingerprint alone does not map to commit |
| **Requirement** | Owner-approved **Vercel production** publish from `80092c89` (or document intentional lag) |

---

## 3. Outstanding production deploy requirements (Edge and Fly **only**)

### Authorized / required for launch closure

| Component | Platform | Requirement | Notes |
| --- | --- | --- | --- |
| **Frontend SPA** | Vercel | **Deploy** from `80092c89` | Homepage My Assets, scanner client, Calendar V4 UI, ISS-038 copy, Group 4 admin — all on `main` but not attested live |
| **`sync-screener-data`** | Lovable Edge | **Deploy** single function | **P0** — closes source half of **ISS-034**; verify `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH` matches preserved Option B policy (**definitive**; UNKNOWN blocks) |
| **Lovable editor pull** | Lovable Cloud | **Sync git** to integration `e73a09c` | Prerequisite for Edge builds from approved source |

### Conditional (owner scope — not automatic launch blockers)

| Component | When required |
| --- | --- |
| **`sync-economic-calendar`** | Redeploy if BLS URL/parser fix on `main` (#288 area) is not already on live Edge after Nov 29 partial gov ingest |
| **`newsletter-manage`** / **`newsletter-welcome`** | Only if newsletter signup/account flows are in Dec 5 launch scope (billing remains disabled) |

### Explicitly **not** authorized in Batch G

| Item | Reason |
| --- | --- |
| Any new / repeated SQL migrations | Layer C + `rvol_5m` **already applied**; bootstrap `20260611190000_*` is **local CI only** |
| **`radar-worker-bridge`** Edge | Historical Reliability V2 — optional; campaign **halted**, run **#20** unauthorized |
| **Fly `stocksist-radar-v22-worker`** | **v50 preserved** — acceptance only (**ISS-049**, **ISS-044**) |
| **Fly `stocksist-historical-backfill-job`** | **v57**, **0 machines**, preflight on — **do not resume** |
| Historical behavior-profile recompute | **1,147** profiles complete |
| MCP bundle hand-edit | Generated from `src/lib/mcp/` only |

### Last attested Edge fingerprint (historical — may not match live)

- **`sync-screener-data`** submitted-source SHA-256: `e16fba307fd842e3df5984432153976286bca7221c77f6ac0f8dae820c0a21fd` (Nov 18 owner-reported)
- Live Edge **revision id:** **UNKNOWN**

---

## 4. Deployment sequence and rollback references

### Recommended order (owner/Lovable/Vercel)

1. **Confirm** Lovable project editor commit = `e73a09ccf8f538f6ab0dde66b321c41a52cb8e5d` (or re-run guarded sync if drift).
2. **Confirm** Edge secrets: Option B flag + delayed-data-related secrets unchanged except as owner documents.
3. **Vercel:** production deploy from Git `80092c89`; record deployment id / SHA in attestation (optional `docs/release/manifests/attestations/`).
4. **Lovable Edge:** deploy **`sync-screener-data`** only from integration source; capture new submitted-source fingerprint if exposed.
5. **Conditional:** `sync-economic-calendar` and newsletter functions if in launch scope.
6. **Natural session acceptance** — see §5 (no cron/historical changes).

### Rollback references (Git / platform)

| Surface | Forward reference | Rollback reference |
| --- | --- | --- |
| Git `main` | `80092c89` | Not used for binary Edge rollback |
| Lovable integration | `e73a09c` | Prior tip `974d72d4` (sync only; not live Edge) |
| Vercel SPA | `80092c89` (target) | **UNKNOWN** prior deploy — use Vercel dashboard; live bundle `index-CCcY1nQ3.js` |
| `sync-screener-data` | Build from `main` / `e73a09c` | Git redeploy sources: `e7a3eaeeceec1310e941d263dd5df63fd3b76998` (ISS-034 recovery); **not** exact binary |
| Fly Radar worker | **v50** `deployment-01M7QXBMQERTR1FCQZVCT4V00M` | **v49** `deployment-01M7JK8SMFV0RP648PH6VBDN4G` (owner-only) |
| Fly Historical | **v57** `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK` | `deployment-01M5JGEZBCYDGE1KHFT8CRVS6Z` — **do not scale** |

---

## 5. Final customer-facing inspection checklist

Use after §4 deploys; preserve halted historical campaign throughout.

### Public / marketing (unauthenticated)

- [ ] **ISS-038:** Homepage, pricing, FAQ, methodology — no misleading “real-time” where delayed architecture applies
- [ ] Market Pulse, clocks, movers attribution render on mobile and desktop
- [ ] Auth handoff (`trackAuthHandoff`) on header/footer signup
- [ ] Sitemap/SEO routes integrity (`npm run integrity` clean except documented sitemap info)

### Scanner / Radar (core product)

- [ ] **ISS-034:** Premarket, RTH, and AH — consecutive publications; six tabs evaluated; opening-bell finalize does not stall at `merge_selections`
- [ ] Gappers / NHL prerequisite honesty; Option B behavior matches owner configuration
- [ ] Standard-tab **`rvol_5m`** visible where DB column populated (migration already applied — publication path acceptance)
- [ ] **ISS-024 Layer D:** prior-session surveillance copy when live view withholds rows
- [ ] **ISS-044:** Weekday **20:00 ET** closed-session park when candidates exist (Fly v50 already live)
- [ ] Repeat Movers / Episode Explorer — honest load/stale states (ingestion **not** resumed)

### Authenticated dashboards

- [ ] **ISS-025:** AM Inbox continuation lists and navigation handoffs
- [ ] **ISS-048:** Journal → Screener / Action Center `securityId` handoffs
- [ ] Watchlist V2 My Assets (`added_at`, quote failures do not blank rail) — requires Vercel deploy
- [ ] Daily brief / AI surfaces — provider errors surfaced honestly (no silent empty)
- [ ] Catalyst / Economic calendar V4 — RPC **200**, anon denied on sensitive tables; gov events reasonable for Nov–Dec window
- [ ] Admin Operations UI gated by role (**ISS-042**)

### Explicit non-goals for Dec 5 sign-off

- [ ] AI Trader customer nav (shelved **2027**)
- [ ] Billing / payments live
- [ ] Historical catch-up run **#20** or Fly historical scale-up
- [ ] Bootstrap migration `20260611190000_*` on production

---

## 6. Consolidated launch blockers (remaining)

| ID | Severity | Blocker |
| --- | --- | --- |
| **ISS-034** | **P0** | Scanner deploy + full-session publication acceptance |
| **ISS-039** | P2 (release gate) | Production Vercel SHA unattested; local vs prod bundle mismatch |
| **ISS-040** | P2 (release gate) | Post-sync Lovable editor parity not verified |
| **ISS-025** | **P0** | AM Inbox authenticated UI acceptance |
| **ISS-044** | **P0** | 20:00 ET closed-session park observation (deploy not required in Batch G) |

**Not launch blockers for code deploy:** ISS-049 (observe v50), ISS-043 (**CLOSED**), historical campaign halt, run **#19** retirement, behavior-profile count **1,147**.

---

## 7. Preserve ledger (do not change in release)

- **1,147** behavior profiles (production)
- Historical campaign **halted**; cursor **`DTCX`**; **9071** / **10014**; run **#19** retired; run **#20** unauthorized
- Layer C tab evidence + **`screener_results.rvol_5m`** — already in production
- Calendar V4 activation (owner-reported)
- Option B configuration (confirm in secrets before scanner Edge)
- Delayed market-data architecture
- Fly Radar **v50**; Fly Historical **v57**, **0** machines

---

**No new GitHub PR required for Batch G** unless a verified implementation defect blocks §5. This document + JSON manifest are the authoritative Batch G deliverable.