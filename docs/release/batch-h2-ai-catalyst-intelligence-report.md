# Batch H.2 — AI & Catalyst Intelligence

**Base:** `main` `e252d096` (app `dd5ee761`)  
**Lovable editor:** `7923412e`  
**H.1 Watchlist Edge:** v362 activated (owner-reported)

## Summary

| Track | Root cause | Correction |
| --- | --- | --- |
| **AI Analyst** | Weak `verifiedPrimary` skipped Brave; blanket `attributionClass: "direct"`; hostname-substring “official” URLs; fetch budget ignored failures | `existingInternalPrimarySufficient` gate; `catalyst-issuer-source-trust`; pipeline integration test (`catalyst-discovery-pipeline_integration_test.ts`); `fetchAttempts.length` budget |
| **SEC** | Latched pause + stale `consecutive_failures` after resume (ops trap) | Migration **`20261204130000`** resets failures on `resume_sec_edgar_ingestion_v1`; activation runbook — **not production-activated** |
| **Economic** | `5 9 * * *` UTC ≠ 09:05 ET | Runbook: DST-aware **America/New_York** gate (SEC pattern) or platform TZ cron; Finnhub OFF |

**Preserved:** H.1, ledger 76–78, Option B, delayed data, ISS-051, campaign halt, run #20.

## Production deploy (owner only)

| Surface | Action |
| --- | --- |
| **Vercel** | Frontend after merge (AI packet `source_url`, chat SSE client) |
| **Lovable Edge `chat`** | **Required** for catalyst/streaming fixes (ISS-015) |
| **Lovable Edge `sync-economic-calendar`** | Optional redeploy when owner runs gov ingest |
| **Lovable SQL** | **`20261204130000_resume_sec_edgar_reset_failures_v1.sql`** only if resume fix approved |
| **Lovable Edge `sync-sec-edgar-filings`** | After SQL + `SEC_EDGAR_WRITE_ENABLED` + resume — **not from Cursor** |

Runbooks: `batch-h2-sec-edgar-ingestion-activation-v1.md`, `batch-h2-economic-calendar-recurring-activation-v1.md`.

## Regression results (local)

- Deno: chat validation/terminal, catalyst pipeline integration (MRVL discovery), SEC migration ACL contract, economic BLS fixtures
- Vitest: `current-catalyst-fallback`, `catalyst-evidence-v2_1`, chat SSE, IR URL
- `npm run typecheck` / `build` — pass
- CI: `.github/workflows/batch-h2-ai-catalyst-regressions.yml`

## Blockers

- **ISS-015 / ISS-007:** `chat` Edge deploy + natural acceptance
- **SEC / economic:** owner authorization for write mode, cron, SQL apply — **ingestion not restored in production** until then
- **ISS-051** — unchanged

## Next

**Batch H.3** — Market & Historical Intelligence.