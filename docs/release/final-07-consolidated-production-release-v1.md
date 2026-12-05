# FINAL-07 — Consolidated Production Release & Activation Preparation

**Repository:** `Holagpt-ai/hedgefun-insights`  
**Canonical main:** `e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4`  
**Unified release manifest:** `docs/release/manifests/final-07.consolidated.production.v1.json`  
**Recorded:** 2026-12-05 (Cursor prep; Git integration merge applied — no production SQL, Edge, Fly, flags)

## Merged development baseline (do not reopen)

| Release | PR | Merge SHA |
| --- | --- | --- |
| FINAL-03 | #308 | `6705bd4e` |
| FINAL-04 | #309 | `9be215e1` |
| FINAL-05 | #310 | `73498b03` |
| FINAL-06 | #311 | `e60ef2ca` |

FINAL-06 PR head before merge: `c131fb38` (Dockerfile penny-evidence `COPY`, CI green).

---

## 1. Canonical main SHA

**`e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4`** (`origin/main`).

---

## 2. GitHub → Lovable forward synchronization

| Field | Value |
| --- | --- |
| Controller | `scripts/lovable-sync/forward-sync.mjs` |
| Workflow | `.github/workflows/lovable-source-forward-sync.yml` |
| Integration branch | `cursor/lovable-sync-from-main-20261024` |
| Integration SHA (before) | `4c2b392ec1bb18a871da6600f16ead06cb2b0246` |
| Integration SHA (after merge + push) | **`9d9698eefd5a49549b98a778752d1b00d577d0ae`** |
| Merge commit | `chore(sync): forward approved main into Lovable integration e60ef2ca` |
| Main SHA (target) | `e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4` |
| Git ancestry | **`origin/main` ⊆ integration** (`merge-base --is-ancestor` **pass**) |
| Docs conflicts resolved | `docs/CHANGELOG.md`, `docs/SESSION_HANDOFF.md` — main FINAL-03–07 facts + Lovable-only Dec 4 operational records preserved |
| Controller `forward-sync.mjs --mode=check` | **CONFLICT (allowlist)** — 13 continuity paths vs `main` (Lovable reports + merged continuity docs); **not** missing `main` commits |
| GitHub Actions evidence | [workflow run `47579422625`](https://github.com/Holagpt-ai/hedgefun-insights/actions/runs/47579422625) (check job; same allowlist result) |
| Redundant merge | **Skipped** — integration already contains `e60ef2ca` after `9d9698ee` push |

**Note:** Batch-211 allowlist CONFLICT is expected while Lovable-owned continuity docs differ from `main`. Lovable editor active SHA and Edge runtime remain **UNKNOWN** until separately verified (**ISS-039**).

---

## 3. Integration SHA (current)

**`9bb8105943afb7b0fe6f4c68affc4ac2cf378830`** on `cursor/lovable-sync-from-main-20261024` (merge `9d9698ee` + FINAL-07 evidence `9bb81059`).

Contains canonical **`e60ef2ca`** application source plus Lovable overlays (`bun.lock`, `drizzle/migrations/**`, `.lovable/**`, `src/integrations/supabase/types.ts`, `mcp/index.ts`, continuity docs/reports).

---

## 4. Dependency remediation

| Surface | Result |
| --- | --- |
| **npm** (`package-lock.json` @ `e60ef2ca`) | **`npm audit`: 0 vulnerabilities**; `zod` **^4.6.7** |
| **bun** (`bun.lock` on integration tip) | Platform-managed; versions observed include `cross-spawn@7.0.6`, `proxy-addr@2.0.7`, `fast-uri@3.1.3`, `ip-address@10.2.0`, `hono@4.12.28`, `body-parser@2.3.0`, `qs@6.15.3` — aligned with prior remediation targets |
| **MCP bundle** | Generated — **do not hand-edit** `supabase/functions/mcp/index.ts`; deploy via Lovable after sync |

**Cursor-complete:** npm-side remediation on `main` is done (FINAL-03).

**Post-sync (integration @ `9d9698ee`):** `npm audit` **0**; `zod ^4.6.7`; Bun pins include `cross-spawn@7.0.6`, `hono@4.12.28`, `qs@6.15.3`. **No Bun lockfile regeneration required** unless Lovable platform detects drift after `bun install`; if required, regenerate via platform tooling + MCP emitter only.

---

## 5. Vercel production identity

| Field | Value |
| --- | --- |
| GitHub commit (deployment ref) | `e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4` |
| GitHub **Production** deployment id | **`8314318720`** (vercel[bot], 2026-12-05T19:08:52Z) |
| Deployment status | **success** — environment **Production** |
| Vercel deployment id (UI) | **`WagQn3LdCoFoLfkyXGY52Usg2SbE`** |
| Vercel dashboard URL | `https://vercel.com/carlos-acostas-projects-0ab3595d/hedgefun-insights/WagQn3LdCoFoLfkyXGY52Usg2SbE` |
| Prior Production deploy | `8313387783` @ `73498b03` (FINAL-05) |
| Production domain | `https://stocksist.com` |
| Live `asset-manifest.json` | `js`: `/assets/index-C_z0jITT.js`, `css`: `/assets/index-fp36qUEH.css` |
| Local `npm run build` @ `e60ef2ca` (reference) | `js`: `/assets/index-0JVbsq8q.js` (same CSS) |

**Assessment:** GitHub + Vercel metadata confirm **Production** deployment at **`e60ef2ca`**. JS content-hash filename may differ from a local Windows build at the same SHA (env/build inputs) — **not** treated as a failed deploy. **No redeploy** authorized.

---

## 6. Three-migration activation manifest

**Last recorded production ledger index: 85.** Do not invent ledger row numbers.

Apply order for **new** artifacts (isolated executor only):

1. **B** — `20261205140000_behavior_profile_list_stale_v1.sql`
2. **C** — `20261205160000_final05_account_newsletter_platform_v1.sql`
3. **A** — `20261112103000_penny_continuation_workflow_handoffs_v1.sql` (**isolated** — timestamp older than migrations already applied; do not replay unrelated chain)

| ID | File | Git blob (SHA-1) | SHA-256 (file) | Purpose / deps |
| --- | --- | --- | --- | --- |
| **A** | `supabase/migrations/20261112103000_penny_continuation_workflow_handoffs_v1.sql` | `15f829246a52aab3029f0676f24af92857a2f803` | `15bdde3397dc5d5be80ec1bd260e998031f340dd71ea437520c58ca061c96671` | Penny handoff table + generation-fenced upsert + auth read + revoke/expire RPCs. Requires `public.securities`. **Blocked** if executor cannot apply out-of-order timestamp in isolation — classify as **blocked** and use Lovable single-file SQL path only. |
| **B** | `supabase/migrations/20261205140000_behavior_profile_list_stale_v1.sql` | `6d8e7626258866d6cbed697681185a8140f35c05` | `bde6edcefd400a63e66de70cc40a641a44f806402a9fc752529fbca012f84730` | Read-only stale/missing behavior-profile inventory RPC; bounded pagination; service-role bridge. |
| **C** | `supabase/migrations/20261205160000_final05_account_newsletter_platform_v1.sql` | `f0d8afc99c8c805282eb1ba1a88231ba52d5a799` | `55f4dd710ec863ce66bf40218cf7c414049061b2d0609f412fdaa3ed92fc43a7` | Account deletion processing, newsletter consent/editions/delivery ledger, claim/candidate RPCs. |

**Do not** apply Drizzle mirror as a second production migration if Supabase canonical file is already applied (mirror: `drizzle/migrations/*` same basenames).

---

## 7. Edge deployment inventory (@ `e60ef2ca` source)

Import-closure hash (`repo_edge_import_closure_v1`) unless noted:

| Function | Closure SHA-256 | Deploy when authorized |
| --- | --- | --- |
| `mcp` | `1e715dfee5c4e03d53b72b514e41ac66a828c7df1e94d32e7cb129914d6ed24a` | **Yes** — Zod 4 runtime |
| `radar-worker-bridge` | Index blob `57e642d94fb8b8771f0aba3a324807389181e6da` (imports `src/lib/…` — closure spans repo) | **Yes** — FINAL-04 + FINAL-06 combined **once** |
| `account-delete` | `4e39120471d38ae057c6ce5efef24a9d3931018d119479f17ac7b7606bf3b494` | After **C** |
| `account-export` | `3efae36d072c71fd9cdf47fa9b92cf8427bcb1eb50c813d9a7b2336fdae607ce` | After **C** |
| `newsletter-dispatch` | `67e406be651c3cd9431a1ce3841e66cc6511cdba624b8f6746d16003778d75a0` | After **C**; delivery flags **off** |
| `newsletter-welcome` | `5d189e9f7ca9f32ad0efa4194764b273c2299ced5e253ecbe2850a94114422f2` | After **C** |
| `newsletter-manage` | `7f487dddad043825c66fddf48ff7d144771b8151cd7eb2d8ad5fa36844269fcd` | After **C** |
| `newsletter-unsubscribe` | `ec927e448efcc6d1cd6213211b0069ecdc58b668473146ea8f71dbfc9736264b` | After **C** |
| `sitemap` | `fda355a759458b91e752ed6d136e6adcb7e990eb6afd94a5c10619c2cf049675` | **Yes** |
| `sync-catalyst-news` | `eb97b11f483759dad59a70a0ed3043c39e9f502bf9a125bbac001965bc9480a6` | **Yes** — non-SEC; preserve provider enablement |
| `sync-catalyst-ir` | `1eee7544e0da821cb408519c8f34b12f37a5ed4428ab78b0efab439bf2361f25` | **Yes** |
| `sync-catalyst-company-events` | `c5c8b6b6c18868a40198f9674b367eaeddd58d4b973fb4d067b7552f798ba309` | **Yes** |

**Excluded (assignment):** `sync-catalyst-sec`, `recover-sec-edgar-gap`, `sync-sec-edgar-filings`, `chat`, `sync-screener-data` (preserve **v551** + session guard unless separately authorized).

**Optional only if closure ≠ attested prod:** `sync-catalyst-events`, `get-pre-market-workspace`, `sync-earnings-finnhub`.

Deploy Edge from **post-sync integration** tip when Lovable build uses generated overlays.

---

## 8. Fly scanner worker (prep only)

| Field | Value |
| --- | --- |
| App | `stocksist-radar-v22-worker` |
| **Current** release | **v50** (2026-11-18; verified healthy **2026-12-05**) |
| **Current** image | `stocksist-radar-v22-worker:deployment-01M7QXBMQERTR1FCQZVCT4V00M` |
| Machine | `8e4192a73d09e8` (iad, **started**) |
| **Immediate rollback** (pre–FINAL-06 Fly rollout) | **v50** image above — redeploy current release if a new deploy fails |
| Secondary recovery | **v49** — `deployment-01M7JK8SMFV0RP648PH6VBDN4G` |
| Source @ `e60ef2ca` | `services/scanner-stream-worker` + `src/lib/radar/penny-publisher-verified-evidence.ts` |
| Dockerfile git blob | `ed28a2b54424373d2fd354271812cc26a20640e8` |
| Penny evidence module blob | `e7f3d107200a1ce5a43c3f8d8af8eaa301fb7e9b` |
| Tested image build | PR head `c131fb38` — `docker build -f services/scanner-stream-worker/Dockerfile -t scanner-stream-worker:ci .` |

**Not deployed** in FINAL-07. Requires separate owner authorization (below).

---

## 9. Preserved production configuration

Verify-only — **do not change** from Cursor:

- Option B / degraded Gappers policy as currently attested
- 15-minute delayed market-data policy
- Scanner session gates (**Edge v551** — no redeploy)
- Economic calendar government ingestion; cron **52** and **53**
- **Off:** `PENNY_CONTINUATION_PUBLISH_ENABLED`, all `CATALYST_INTEL_DISTRIBUTION_*`, `NEWSLETTER_DELIVERY_*`, `HISTORICAL_POST_MARKET_DERIVED_*`, `HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED`
- Historical campaign **halted**; SEC **1/39** frozen; no run **#20**

---

## 10. Genuine blockers

1. **Lovable-managed activation** — SQL **B/C** (+ isolated **A**), Edge inventory, optional Bun/MCP regen (Phase 0 below).
2. **Migration A** out-of-order timestamp vs ledger **85** — isolated apply only; **does not** block **B** or **C**.
3. **Lovable editor / Edge runtime** — UNKNOWN until owner deploy attestations.
4. **Fly** — FINAL-06 penny producer not live until separately authorized deploy (rollback to **v50** if new release fails).
5. **PR #306 SEC correction** — still **undeployed** (intentional freeze).
6. **Batch-211 allowlist check** — controller reports CONFLICT for Lovable continuity docs vs `main`; git ancestry is satisfied at `9d9698ee`.

---

## 11. Copy-paste Lovable execution assignment

```
STOCKSIST FINAL-07 — Lovable Cloud (project zcjptaolpumhtlwhlemq)
GitHub canonical main: e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4
Lovable integration Git tip: 9bb8105943afb7b0fe6f4c68affc4ac2cf378830 (contains main; deploy from this tip).

PHASE 0 — Source
- Confirm Lovable project/editor loaded integration 9d9698ee (or fresher tip with same ancestry).
- bun install only if platform reports lockfile drift; regenerate MCP via existing emitter if needed (no hand-edit mcp/index.ts).

PHASE 1 — SQL (isolated; ledger last known 85; do NOT replay full chain)
1) Apply ONLY: supabase/migrations/20261205140000_behavior_profile_list_stale_v1.sql
   SHA-256: bde6edcefd400a63e66de70cc40a641a44f806402a9fc752529fbca012f84730
2) Apply ONLY: supabase/migrations/20261205160000_final05_account_newsletter_platform_v1.sql
   SHA-256: 55f4dd710ec863ce66bf40218cf7c414049061b2d0609f412fdaa3ed92fc43a7
3) Apply ONLY (isolated out-of-order): supabase/migrations/20261112103000_penny_continuation_workflow_handoffs_v1.sql
   SHA-256: 15bdde3397dc5d5be80ec1bd260e998031f340dd71ea437520c58ca061c96671
   STOP if executor cannot isolate — report blocker, do not fabricate ledger rows.

PHASE 2 — Edge (preserve provider enablement; NO SEC/chat/sync-screener-data)
- Deploy: mcp
- Deploy ONCE combined FINAL-04+06: radar-worker-bridge
- After SQL step 2: account-delete, account-export, newsletter-dispatch, newsletter-welcome, newsletter-manage, newsletter-unsubscribe
- Deploy: sitemap
- Deploy: sync-catalyst-news, sync-catalyst-ir, sync-catalyst-company-events
DO NOT deploy: sync-catalyst-sec, recover-sec-edgar-gap, sync-sec-edgar-filings, chat, sync-screener-data.
DO NOT enable: PENNY_CONTINUATION_PUBLISH_ENABLED, CATALYST_INTEL_DISTRIBUTION_*, NEWSLETTER_DELIVERY_EXECUTE, HISTORICAL_*_EXECUTE / AUTHORIZED.

PHASE 3 — Verify (read-only)
- Record new migration ledger indices (owner-reported).
- Record Edge submitted-source fingerprints per function.
- Confirm newsletter/account flags remain disabled.
- Confirm Scanner Edge remains v551 (unchanged).

PHASE 4 — Report back
- Integration SHA, SQL ledger before/after, each Edge version/fingerprint, blockers only.
```

---

## 12. Separately authorized Fly deployment action

```
After Lovable Phase 1–2 (or minimum: before enabling PENNY_CONTINUATION_PUBLISH_ENABLED):
fly deploy . -a stocksist-radar-v22-worker --config fly.radar.toml --dockerfile services/scanner-stream-worker/Dockerfile
Source: integration/main e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4 (Dockerfile includes penny-publisher-verified-evidence COPY).
If new deploy fails: rollback to current healthy v50 image deployment-01M7QXBMQERTR1FCQZVCT4V00M.
Secondary recovery: v49 image deployment-01M7JK8SMFV0RP648PH6VBDN4G.
Do NOT scale historical-backfill workers. Preserve delayed-feed and Radar publication contracts.
```

---

## 13. Final production acceptance requirements

1. Integration Git contains `e60ef2ca` (tip `9d9698ee`); Lovable editor parity confirmed by owner.
2. `stocksist.com` **Production** deployment SHA = `e60ef2ca` (GitHub deployment **8314318720** / Vercel **WagQn3Ld…**).
3. SQL **B → C → A** applied with ledger indices recorded; Penny RPC readable by authenticated clients; no unrelated migrations replayed.
4. Edge fingerprints deployed per §7; **sync-screener-data** still **v551**; SEC functions untouched.
5. Fly **v51+** (or new release) from `e60ef2ca` worker image; health + Radar publish path verified in delayed-feed policy.
6. All activation gates in §9 remain **off** unless separate owner authorization.
7. Historical + SEC protected state unchanged (§9).
8. Append deployment attestation: `docs/release/manifests/attestations/final-07.consolidated.production.v1.001.json` (do not fabricate runtime MATCH without platform digest).

---

## Doc corrections (this batch)

- PR **#310** and **#311** are **merged**; canonical `main` is **`e60ef2ca`**.
- FINAL-04 runbook: on `failed_security`, continuation uses **`resumeAfterSecurityId`** = last safe **exclusive** cursor and **`retrySecurityId`** for the failed security — not “resume on failed security.”