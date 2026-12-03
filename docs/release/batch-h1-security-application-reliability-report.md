# Batch H.1 — Security & Application Reliability

**Base:** `main` `3274acebea351f25334fa69d3606a6df0a3b8d47`  
**Owner-approved corrective roadmap:** H.1 (this PR) · H.2 AI & Catalyst · H.3 Market & Historical

## Scope delivered

| Task | Root cause | Fix |
| --- | --- | --- |
| **Dependencies** | Nested advisories in MCP, Vercel OIDC chain, esbuild/postcss toolchain | Safe bumps + overrides (`@vercel/functions` 3.12.1, nested MCP SDK, esbuild/postcss); **no** `--force`, **no** React Router 7 |
| **Stock quote limits** | Per-page parallel React Query + cross-tab unbounded snapshot/aggs | Per-tab client gate (concurrency 4); **localStorage** cross-tab **Retry-After** cooldown; session cache + inflight dedup **before** gate; stock detail staged fetches after snapshot |
| **Watchlist LESL loop** | Batch cron + `fail_watchlist` without `still_valid` for `data_unavailable`; cooldown ignored `PROVIDER_*` | Market/AI failure cooldown for batch; pre-insert cooldown gate; `data_unavailable` priors respect `valid_through` |
| **Calendar default month** | Month view derived only from URL `calDate` (stale November deep links / homepage handoff) | Fresh `/calendar` visits without `calDate` pin ET today; homepage widget rolls forward when month changes |

## Production deploy (owner)

- **Vercel:** frontend (market gate, calendar, stock detail sequencing)
- **Lovable Edge:** `analyze-watchlist-tickers-v2` only (watchlist backoff)
- **No** SQL, Fly, secrets, or cron changes

## npm audit

Before: **18** (8 high, 10 moderate). After: **16** (8 high, 5 moderate, 3 low). **Security remediation is not closed** while highs remain — see **ISS-051**.

### Remaining high-severity remediation (no `--force`)

| Package | Exposure | Path |
| --- | --- | --- |
| `react-router` / `react-router-dom` **6.30.6** | Production client routing / SSR helpers | Dedicated **RR7** migration batch; no npm **6.x** patch |
| `vite` ≤**6.4.3** | Dev server / `npm run dev` only | **Vite 8** upgrade batch after `build` + integrity gates |
| `@modelcontextprotocol/sdk` (nested) | MCP emitter / Lovable toolchain | **mcp-js 3.x** + emitter verification batch; stay on **0.20.0** until drift tests pass |
| `zod` &lt;**4.6.6** (`@vercel/cli-config` chain) | `@vercel/functions` dependency | Track `@vercel/*` releases; do not override app **zod 3** |

### Safe upgrades already applied (H.1)

`@vercel/functions@3.12.1`, nested **MCP SDK** override, **esbuild** / **postcss** pins.

### H.1 final correction (market-data gate)

- Recheck cooldown **after** slot acquire and **before** network.
- Register **Retry-After** at **error/response** time (`Date.now()` in catch).
- Queued waiters **reject** during active cooldown (no deferred network).
- Cached session hits bypass gate; inflight dedup unchanged.
- Cross-tab: `stocksist.market_data.cooldown_until_ms` (coordination only; server quotas unchanged).

Regression tests: `market-data-client-gate.test.ts`, `polygon-cache-gate-bypass.test.ts`, `screener-anon-snapshot-overlay.test.ts`.