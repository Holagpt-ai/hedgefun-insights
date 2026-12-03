# Batch G — launch corrections implementation report

**Base:** GitHub `main` `80092c8978ae69470ff18fcbedb93616753cf89a`  
**Branch:** `cursor/batch-g-final-launch-corrections-20261202`  
**Deadline:** 2026-12-05  
**PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/299  
**Scope:** Confirmed post-inspection fixes only — no production deploy/migrations from Cursor.

---

## December 3 closeout (implementation)

| Area | Change |
| --- | --- |
| **CI** | `persistence_v2_rpc_contract_test.ts`: `LATEST_RPC_MIGRATION_NAME` → **`20261203153000_radar_ah_safe_delete_predicates_v1.sql`**; `loadRpc()` reads full file (Radar + AH); static tests for closed-snapshot `trading_date` predicate, AH `WHERE true`, service_role grants. **16/16** Deno pass locally. |
| **Calendar** | `etTodayParts()` → zero-padded `YYYY-MM-DD` (`calendar-month.ts`). **Vitest:** `calendar-et-today-parts.test.ts` + existing month-shift tests **6/6** pass. |
| **Radar/AH regression** | `batch-g-ah-safe-delete-postgres_test.ts`; `radar-v22-pg-test-setup.mjs` chains AH + `20261203153000`; pgTAP `radar_ah_safe_delete_predicates_v1.test.sql` unchanged. |
| **Dependencies** | `npm audit fix` (no `--force`): lockfile refresh; **18** remaining (see §Security). |
| **Continuity** | `PROJECT_MEMORY`, `SESSION_HANDOFF`, `ISSUE_REGISTER`, `CHANGELOG`, `DEPLOYMENT_STATUS` updated. |

**Merge-ready (source):** pending CI green on pushed head SHA. **Runtime blockers unchanged:** ISS-034/044/049 acceptance, ISS-039/040 provenance.

---

## Confirmed root causes

| Priority | Issue | Root cause (evidence-based) |
| --- | --- | --- |
| **P1 ISS-034** | Opening-bell publication gap after **09:25 ET** | Finalize path called `loadVolumeBaselines()` which **pages the full** `screener_volume_baselines` generation table on every `/5` cron finalize. This aligns with durable stall markers at **`load_volume_baselines` / `merge_selections`** and CPU/time aborts (`http_546`, `prior_generation_retained`) in Dec inspection sessions. Jobs without frozen `nhlBaselineSnapshot` could also **re-fetch entire NHL baseline** at finalize (expensive; violates staged freeze contract). |
| **P2 ISS-049 / AH** | Lovable rejects RPC saves | Production safe-delete guard blocks unqualified `DELETE FROM` in `replace_radar_v22_candidates_v1` (same-session closed snapshot wipe) and `replace_after_hours_generation_v1` (full generation replace). |
| **P3 Public** | Unauthorized quote/catalyst traffic | Public screener invoked JWT-only `get-watchlist-data` per visible row; Market Pulse catalyst enrichment used direct `catalyst_events` reads (revoked for `anon`). `/markets` route missing → **404** from homepage card. Movers pages omitted **ISS-038** delay disclosure footer. Calendar truncation banner compared **merged** event count to catalyst `total_count`. Month navigation used local TZ `Date` arithmetic. |
| **P4 Watchlist** | LESL **286** failures / 3d | Batch cron (`wl-v2-batch-analysis-10min`) re-invokes analyzer when TTL expires; **`fail_watchlist_analysis_v2` does not set analysis backoff**, so repeated `AI_*` failures retry every ~10 minutes. |
| **P5 Security** | Vercel/npm audit **30** issues | **Critical/high** largely in **dev/build** paths (`@modelcontextprotocol/sdk` via `@lovable.dev/mcp-js`, `vitest`/`@vitest/mocker`). **Runtime SPA** exposure is limited; no `--force` upgrades applied (would break MCP/vitest pins). |

---

## Corrections implemented

### P1 — Scanner opening-bell finalize (`sync-screener-data`)

- Require frozen **`nhlBaselineSnapshot`** at finalize; fail closed with `nhl_baseline_snapshot_missing` instead of live `loadNhlBaseline()` reload.
- Compute NHL/tab selections **before** volume baseline load.
- Replace full-table `loadVolumeBaselines()` at finalize with **`loadVolumeBaselinesForSymbols(sb, selectedSymbols)`** (batched `.in()` per publish candidate set).
- Tests: `batch-g-opening-bell-volume-baselines_test.ts`.

### P2 — Radar / after-hours SQL (`20261203153000_radar_ah_safe_delete_predicates_v1.sql`)

- `replace_radar_v22_candidates_v1`: same-session closed snapshot delete → **`WHERE trading_date = p_trading_date`**.
- `replace_after_hours_generation_v1`: generation replace delete → **`WHERE true`** (intentional full replace inside transaction).
- pgTAP: `supabase/tests/database/radar_ah_safe_delete_predicates_v1.test.sql`.

### P3 — Public website

- `Screener.tsx`: no `get-watchlist-data` without session; visitor delayed-data + sign-in copy.
- `App.tsx`: `/markets` → `/markets/gainers`.
- `MarketMoversLayout.tsx`, `MoversPage.tsx`: **ISS-038** delay disclosure footer.
- Market Pulse catalyst: enrichment **disabled for anonymous** visitors.
- Calendar: `shiftCalendarMonthEt`, ET day label `timeZone`, truncation uses **`catalystFetchedCount`**.

### P4 — Watchlist AI cooldown

- `ai-failure-cooldown.ts` + gate in `analyze-watchlist-tickers-v2` (**30 min**, batch/trigger only; manual `force_refresh` bypass).
- Tests: `ai-failure-cooldown_test.ts`.

### P5 — Dependencies

- Ran **`npm audit fix`** without `--force` (lockfile updated). **18** vulnerabilities remain (10 moderate, 8 high): `@modelcontextprotocol/sdk` / `@lovable.dev/mcp-js` (high, dev MCP), `react-router-dom` 6.x (high — fix is **7.18.7** major), `zod` via `@vercel/functions` (high), `vitest`/`@vitest/mocker` (moderate, dev), `esbuild`/`vite`/`drizzle-kit` (moderate, dev/build), `@hono/node-server` (moderate), `@tailwindcss/typography` postcss (moderate). **Critical `cross-spawn` cleared** in lock refresh. **Owner acceptance** required for breaking bumps; **no** blanket `--force`.

---

## Tests and CI

```sh
npm run typecheck
npm run test -- src/lib/homepage/__tests__/calendar-et-today-parts.test.ts src/lib/homepage/__tests__/calendar-month-shift.test.ts
deno test --allow-read supabase/functions/_shared/radar-v22/persistence_v2_rpc_contract_test.ts
deno test --allow-read supabase/functions/_shared/screeners/batch-g-opening-bell-volume-baselines_test.ts
deno test --allow-read supabase/functions/_shared/watchlist-v2/ai-failure-cooldown_test.ts
deno test supabase/functions/sync-screener-data/handler_test.ts
```

**Closeout local results:** typecheck **pass**; calendar vitest **6/6**; Deno contract **16/16**; opening-bell + AI cooldown Deno **3/3**.

Database: apply migration in **Lovable only** after owner approval; run pgTAP file above.

---

## Deployment requirements (owner / Lovable / Vercel)

| Step | Action |
| --- | --- |
| 1 | Merge PR → production Git `main` head |
| 2 | **Vercel** production from merged SHA |
| 3 | **Lovable Edge:** deploy `sync-screener-data` + `analyze-watchlist-tickers-v2` from integration tip |
| 4 | **Lovable SQL:** apply **`20261203153000_radar_ah_safe_delete_predicates_v1.sql` only** (forward-only; do not reapply Layer C / `rvol_5m` / bootstrap) |
| 5 | Natural session acceptance: **ISS-034** opening bell (**09:30–10:05 ET**), **ISS-049** Radar persistence, **ISS-044** 20:00 ET park |
| 6 | Authenticated: **ISS-025**, **ISS-048**, Watchlist LESL cooldown observation |

**Not authorized:** Fly deploy/scale, historical run **#20**, production bootstrap `20260611190000_*`.

---

## Remaining launch blockers (post-merge)

- **ISS-034** — requires Edge deploy + multi-day opening-bell acceptance (code fix is necessary not sufficient).
- **ISS-039 / ISS-040** — Vercel SHA + Lovable editor parity attestation.
- **ISS-044 / ISS-049** — natural-session observation after SQL + Edge deploy.
- **npm audit** — MCP SDK / vitest highs remain in toolchain until owner approves scoped major bumps.

---

## Preserve ledger

**1,147** behavior profiles; campaign **halted**; run **#19** retired; run **#20** unauthorized; Layer C + `rvol_5m` **already applied**; Calendar V4; Option B; delayed-data architecture; Fly Radar **v50**, historical **0** machines.

---

## Lovable scanner warnings (items 1–10) — bounded disposition

Reference: `docs/release/lovable-scanner-reliability-warnings.md`. **No duplicate rebuild** in PR #299; corrections below were **already on `main`/branch** unless noted.

| # | Disposition |
| --- | --- |
| 1 | **Mitigated** — Batch 37 Upstash cache + quota path preserved; no unlimited provider requests. |
| 2 | **Fixed in code** — 20-symbol Radar history batching preserved. |
| 3 | **Mitigated + Batch G SQL** — statement timeout migration in git; **safe-delete** predicates in `20261203153000` (deploy pending). Distinct from ISS-049 cancellations. |
| 4 | **Fixed in code** — historical handoff fields preserved; Edge `chat` deploy separate (**ISS-015**). |
| 5 | **Fixed in code** — session-aware quiet-feed watchdog; no real-time feed activation in this PR. |
| 6 | **Disproven** — publish decoupled from 5m enrichment (preserved). |
| 7 | **Deferred** — general-question symbol context; no change in #299. |
| 8 | **Fixed in code** — continuation RVOL baseline propagation preserved. |
| 9 | **Fixed in code** — AM Inbox qualified-candidate fallback preserved. |
| 10 | **Fixed in code** — price-alert toast dedupe preserved. |

---

## Changed files (December 3 closeout delta)

- `supabase/functions/_shared/radar-v22/persistence_v2_rpc_contract_test.ts`
- `src/lib/homepage/calendar-month.ts`
- `src/lib/homepage/__tests__/calendar-et-today-parts.test.ts` (new)
- `supabase/functions/_shared/radar-v22/batch-g-ah-safe-delete-postgres_test.ts` (new)
- `scripts/supabase/radar-v22-pg-test-setup.mjs`
- `package-lock.json`
- `docs/PROJECT_MEMORY.md`, `docs/SESSION_HANDOFF.md`, `docs/ISSUE_REGISTER.md`, `docs/CHANGELOG.md`, `docs/DEPLOYMENT_STATUS.md`, this report