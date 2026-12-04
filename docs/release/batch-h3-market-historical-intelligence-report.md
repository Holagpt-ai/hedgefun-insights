# Batch H.3 — Market & Historical Intelligence (implementation report)

**Base:** `main` `330d81b5` (app `9c15c25d`)  
**Branch:** `cursor/batch-h3-market-historical-intelligence`  
**PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/303  
**Head SHA:** *(see latest push on PR #303)*

## Summary

| Track | Correction |
| --- | --- |
| **Float / turnover** | Durable `symbol_free_float_observations`; market-data persist on verified fetch; publish overlay + RPC allow positive `float_shares`; handoff `float_turnover` from session volume ÷ float |
| **Historical** | Verified env-driven scripts + `print-derived-freshness-sequence.ts`; campaign halt preserved |
| **SEC gap** | Daily-index partition runner (dry_run/write/status/reconcile_checkpoint); recurring sync gated with `RECOVERY_IN_PROGRESS` |
| **Float warm** | `warm-symbol-free-float` Edge — screener-feed cache misses, bounded batch, provider throttle |
| **Accidental commit** | `615b616d` contained `Hedgefun-insights-journal-runner/.env` with **publishable** Supabase keys (separate dev project URL); **no** `service_role` in tree; removed in `fea66517` |

## H.2 activation record (preserved)

Chat **v739** (rollback **v736**, fingerprint `9e034929…db060`, source `e4c17f26`); economic **v12**, events **13→19**, job **53** 09:05 ET; SEC ledger **79**; ingestion **paused**; editor **`5233d1e0`**.

## Production deploy (owner)

| Surface | Action |
| --- | --- |
| SQL | `20261204160000`–`20261204190000` (float + SEC recovery + partition_outcomes) |
| Edge | `market-data`, `sync-screener-data`, `radar-worker-bridge`, `recover-sec-edgar-gap`, `warm-symbol-free-float`, `sync-sec-edgar-filings` |
| SEC | Recovery runbook before resume RPC / job 52 race |

## Blockers

- **ISS-051** OPEN (8 high npm advisories).
- Float cache still empty until owner runs `warm-symbol-free-float` or organic `market-data?type=float` traffic.
- SEC recovery **execution** on production (POST partitions) requires owner `SEC_EDGAR_WRITE_ENABLED` + paused ingestion policy.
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

1. Apply SQL **`20261204180000`** + **`20261204190000`** (after ledger **79**).
2. Deploy **`recover-sec-edgar-gap`** and updated **`sync-sec-edgar-filings`** (recovery race guard active).
3. Keep **`ingestion_paused=true`**; for each date Oct 26–Dec 3: `dry_run` then `write` with `SEC_EDGAR_WRITE_ENABLED=true`.
4. `{"mode":"status"}` to inspect anchors loaded from checkpoint vs `anchors_recovered`.
5. When `status=completed` and anchors persisted: `{"mode":"reconcile_checkpoint","authorize_checkpoint_advance":true}` (CAS revision +1).
6. **`resume_sec_edgar_ingestion_v1`** only after owner verifies coverage — separate authorization.

### Float cache warming (owner)

`POST warm-symbol-free-float` Bearer `SYNC_SECRET` — `{"source":"screener_feed","limit":20}` (max 40). Cron optional; not on scanner publish path.

## Historical derived freshness (owner execution)

- Use `docs/release/batch-h3-historical-derived-freshness-v1.md`: idempotent derived recompute scripts only where stored bars exist; **no** run **#20**, **no** halt clear.
- External coverage gaps: bounded ingestion plan in same doc if symbols/dates lack source rows.

## Credential exposure (Task 4)

- Commit **`615b616d`**: nested `.env` with **publishable** anon keys for non-production Supabase project URL; category **client publishable keys** for wrong project — rotate only if policy requires cross-project hygiene; **not** production `service_role`.
- Containment: tree removed **`fea66517`**; **`.gitignore`** + explicit staging on integration sync.

## Merge-ready verdict

**MERGE-READY (source):** functional SEC partition runner, recurring-ingestion guard, historical script verifier, and float warming Edge are implemented and regression-tested. Production coverage still requires owner SQL/Edge deploy and authorized POST runs. **ISS-051** remains open.

## Next

Merge H.3 → owner SQL/Edge → float backfill → SEC recovery partitions → consolidated acceptance post-H.3 deploy.