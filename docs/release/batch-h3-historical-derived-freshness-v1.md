# Batch H.3 — Historical derived freshness (owner, no campaign resume)

**Protected:** 1,147 profiles; campaign **halted**; run **#20** unauthorized; external campaign store unchanged.

## What stored data can refresh (no new Polygon bars)

| Derived artifact | Entry | Idempotent |
| --- | --- | --- |
| Behavior profiles | `scripts/historical/behavior-profile-recompute-prod.ts` | UUID cursor, batch caps |
| Forward outcomes | `scripts/historical/forward-outcomes-recompute-prod.ts` | Per-security cursor |
| Episode/event links | `scripts/historical/episode-event-link-prod.ts` | Paged apply chunks |
| Repeat Movers context | On-read via `assemble-repeat-mover-context.ts` | Read-only assembly |

## What requires external historical ingestion (bounded plan only)

- **New** `market_behavior_episodes` after **Oct 20** ceiling → `historical-backfill` engine + owner campaign authorization (**not** run #20).
- **Intraday reconstruction** gaps → `scripts/historical/intraday-reconstruction-prod.ts` (Polygon minutes).

## DBI/DT discrepancies

Deferred closeout note only — no automated DBI/DT acronym reconciliation in repo. Use **`target-session-eligibility-v2`** (exact session row) for date eligibility.

## Owner bounded recomputation (example)

```powershell
# Profiles — pilot cap; does not clear halt or counters
npx tsx scripts/historical/behavior-profile-recompute-prod.ts --max-batches 5 --batch-size 100

# Forward outcomes
npx tsx scripts/historical/forward-outcomes-recompute-prod.ts --max-batches 3
```

Verify row counts and `computed_at`/`freshness` fields; **no** destructive full-universe rebuild.