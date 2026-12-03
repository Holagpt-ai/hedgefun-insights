# Batch H.1 — Security & Application Reliability

**Base:** `main` `3274acebea351f25334fa69d3606a6df0a3b8d47`  
**Owner-approved corrective roadmap:** H.1 (this PR) · H.2 AI & Catalyst · H.3 Market & Historical

## Scope delivered

| Task | Root cause | Fix |
| --- | --- | --- |
| **Dependencies** | Nested advisories in MCP, Vercel OIDC chain, esbuild/postcss toolchain | Safe bumps + overrides (`@vercel/functions` 3.12.1, nested MCP SDK, esbuild/postcss); **no** `--force`, **no** React Router 7 |
| **Stock quote limits** | Per-page parallel React Query + cross-tab unbounded snapshot/aggs | Global client gate (concurrency 4, shared 429 cooldown); stock detail staged fetches after snapshot |
| **Watchlist LESL loop** | Batch cron + `fail_watchlist` without `still_valid` for `data_unavailable`; cooldown ignored `PROVIDER_*` | Market/AI failure cooldown for batch; pre-insert cooldown gate; `data_unavailable` priors respect `valid_through` |
| **Calendar default month** | Month view derived only from URL `calDate` (stale November deep links / homepage handoff) | Fresh `/calendar` visits without `calDate` pin ET today; homepage widget rolls forward when month changes |

## Production deploy (owner)

- **Vercel:** frontend (market gate, calendar, stock detail sequencing)
- **Lovable Edge:** `analyze-watchlist-tickers-v2` only (watchlist backoff)
- **No** SQL, Fly, secrets, or cron changes

## npm audit

Before: **18** (8 high, 10 moderate). After: **16** (8 high, 5 moderate, 3 low). Remaining highs include dev-only vite/esbuild, react-router 6.x (no 6.30.7 patch on npm; RR7 is breaking), `@lovable.dev/mcp-js@0.20.0` MCP SDK (pinned nested override; major mcp-js upgrade blocked by emitter verification).