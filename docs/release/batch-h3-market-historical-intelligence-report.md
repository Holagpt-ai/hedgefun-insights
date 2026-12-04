# Batch H.3 — Market & Historical Intelligence (implementation report)

**Base:** `main` `330d81b5` (app `9c15c25d`)  
**Branch:** `cursor/batch-h3-market-historical-intelligence`  
**PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/303  
**Head SHA:** `4c14585d`

## Summary

| Track | Correction |
| --- | --- |
| **Float / turnover** | Durable `symbol_free_float_observations`; market-data persist on verified fetch; publish overlay + RPC allow positive `float_shares`; handoff `float_turnover` from session volume ÷ float |
| **Historical** | Derived recomputation runbooks; campaign halt preserved; no run #20 |
| **SEC gap** | Recovery state table + `gap-recovery.ts` + `recover-sec-edgar-gap` plan/dry entrypoint; owner runbook |
| **Accidental commit** | `615b616d` contained `Hedgefun-insights-journal-runner/.env` with **publishable** Supabase keys (separate dev project URL); **no** `service_role` in tree; removed in `fea66517` |

## H.2 activation record (preserved)

Chat **v739** (rollback **v736**, fingerprint `9e034929…db060`, source `e4c17f26`); economic **v12**, events **13→19**, job **53** 09:05 ET; SEC ledger **79**; ingestion **paused**; editor **`5233d1e0`**.

## Production deploy (owner)

| Surface | Action |
| --- | --- |
| SQL | `20261204160000`, `20261204170000`, `20261204180000` only |
| Edge | `market-data`, `sync-screener-data`, `radar-worker-bridge`, deploy `recover-sec-edgar-gap` |
| SEC | Recovery runbook before resume RPC / job 52 race |

## Blockers

- **ISS-051** OPEN (8 high npm advisories).
- Float population requires gradual `market-data` float traffic or owner backfill — publish overlay honest when cache empty.
- SEC recovery fetch/insert completion in Lovable (plan handler in git only).
- Full catalyst acceptance still pending (H.2).

## Changed files (grouped)

- **SQL:** `20261204160000_symbol_free_float_observation_v1.sql`, `20261204170000_screener_verified_float_shares_v1.sql`, `20261204180000_sec_edgar_gap_recovery_state_v1.sql`
- **Edge shared:** `symbol-free-float-store.ts`, `overlay-verified-float.ts`, `gap-recovery.ts`, float persist in `market-data/index.ts`, overlay in `sync-screener-data/handler.ts`, handoffs + bridge turnover
- **Edge deployable:** `recover-sec-edgar-gap/index.ts`
- **Client:** `contract.ts`, `symbol-free-float-store.ts` (turnover helper)
- **CI:** `.github/workflows/batch-h3-market-historical-regressions.yml`
- **Docs / guard:** continuity five-pack updates, three runbooks, `.gitignore`, `forward-sync.mjs` comment

## Regression / CI

- **Deno:** float, store, overlay, SEC gap, handoff tests — **pass** locally
- **Vitest:** `contract.test.ts` — **33/33**
- **Typecheck:** **pass**
- **Build:** run on PR branch before merge
- **CI workflow:** path-filtered H.3 regressions on PR

## SEC bounded recovery (owner execution)

1. Apply migration **`20261204180000`** only (ledger after **79**; do **not** reapply **`20261204130000`**).
2. Deploy **`recover-sec-edgar-gap`** + gate job **52** with `recoveryBlocksRecurringIngestion` when recovery state is `running`/`pending` (wire in `sync-sec-edgar-filings` handler when loading `sec_edgar_gap_recovery_state`).
3. Keep ingestion **paused**; invoke recovery with `SYNC_SECRET`, `mode: plan` then authorized partitions (`partition_date` Oct 26–Dec 3) using **daily index** URLs from `edgarDailyIndexUrl`.
4. Persist partition progress to `sec_edgar_gap_recovery_state`; require anchor evidence per partition before checkpoint rebase.
5. After reconcile, owner calls **`resume_sec_edgar_ingestion_v1`** separately; reset failure counter only with verified coverage.

## Historical derived freshness (owner execution)

- Use `docs/release/batch-h3-historical-derived-freshness-v1.md`: idempotent derived recompute scripts only where stored bars exist; **no** run **#20**, **no** halt clear.
- External coverage gaps: bounded ingestion plan in same doc if symbols/dates lack source rows.

## Credential exposure (Task 4)

- Commit **`615b616d`**: nested `.env` with **publishable** anon keys for non-production Supabase project URL; category **client publishable keys** for wrong project — rotate only if policy requires cross-project hygiene; **not** production `service_role`.
- Containment: tree removed **`fea66517`**; **`.gitignore`** + explicit staging on integration sync.

## Merge-ready verdict

**CONDITIONAL MERGE-READY:** source correction for float publish path, historical/SEC runbooks, and recovery scaffolding are coherent and tested. **Not** production-complete until owner applies SQL **160000–180000**, deploys listed Edge functions, runs float cache warm-up, and executes SEC partition recovery (fetch/insert layer owner-authorized in Lovable). **ISS-051** remains open.

## Next

Merge H.3 → owner SQL/Edge → float backfill → SEC recovery partitions → consolidated acceptance post-H.3 deploy.