# Batch 3.1 — post-merge production deploy manifest (owner / Lovable)

**Branch:** `cursor/batch3-activation-corrections` / PR **#316**. **No deploy from Cursor.**

Supersedes only the Batch 3 activation package in `docs/release/batch-3-production-feature-activation-report.md` §6 for **git-corrected** surfaces. Preserve FINAL-07 consolidated manifest for all other Edge functions and ledger **91**.

## Vercel (frontend + middleware)

| Surface | Notes |
| --- | --- |
| Production site | Middleware stock catalog resolution (ISS-065); unknown **confirmed** noindex; transient catalog failures **no-store** without noindex |
| Asset manifest | `npm run integrity` clean after deploy |

## Supabase Edge (redeploy when import closure changes)

| Function | Batch 3.1 driver |
| --- | --- |
| `account-export` | ISS-063 anon key fallback |
| `account-delete` | ISS-063 |
| `newsletter-manage` | ISS-063 |
| `sync-catalyst-news` | ISS-062 readiness + post-collector dry-run projection |
| `sync-catalyst-ir` | ISS-062 |
| `sync-catalyst-company-events` | ISS-062 |
| **`sitemap`** | ISS-065 ETF exclusion from stock URLs (`supabase/functions/sitemap/index.ts`) |

**Unchanged in this batch:** `sync-catalyst-sec` (SEC frozen), bridge v327, scanner v553, `mcp` disposition.

## Fly

| Worker | Driver |
| --- | --- |
| `services/scanner-stream-worker` | ISS-060 `barRetentionMs` 18m; ISS-061 Penny session `market` |

## Configuration (default off unless noted)

| Variable | Purpose |
| --- | --- |
| `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` | Distribution telemetry without public writes |
| `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED` | Explicit opt-in for **persistent** observation→`ready` backfill (post-collector / batch paths) |
| `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED` + `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED` | Public upserts (unchanged ISS-006 gate) |
| `PENNY_CONTINUATION_PUBLISH_ENABLED` | After one RTH session with completed evidence |
| Newsletter delivery flags + valid `RESEND_API_KEY` | Per Batch 3 report §3 |

## Release intent cross-reference

`sitemap_edge` is also listed in `docs/release/manifests/final-07.consolidated.production.v1.json` (`id`: `sitemap_edge`, path `supabase/functions/sitemap/index.ts`).