# Batch H.3 — Historical derived freshness (owner)

**Protected:** 1,147 profiles; campaign **halted**; run **#20** unauthorized.

`npx tsx scripts/historical/print-derived-freshness-sequence.ts` verifies script paths and prints caps — **it does not execute recomputation or restore freshness by itself.**

## PowerShell — bounded production commands

### Inventory + incremental behavior profiles

```powershell
$env:PROFILE_BATCH_SIZE = "50"
$env:PROFILE_MAX_BATCHES = "5"
# Optional cursor: $env:PROFILE_AFTER_SECURITY_ID = "<uuid>"
npx tsx scripts/historical/behavior-profile-recompute-prod.ts
```

### Forward outcomes (bridge required)

```powershell
$env:FORWARD_OUTCOME_BATCH_SIZE = "25"
$env:FORWARD_OUTCOME_MAX_BATCHES = "10"
npx tsx scripts/historical/forward-outcomes-recompute-prod.ts
```

### Episode / Repeat Movers linkage

```powershell
$env:EPISODE_LINK_BATCH_SIZE = "50"
$env:EPISODE_LINK_CANDIDATE_PAGE = "500"
$env:EPISODE_LINK_MAX_SECURITIES = "500"
npx tsx scripts/historical/episode-event-link-prod.ts
```

### Repeat Movers context

Read-time only — authenticated Radar + bridge `repeat_mover_get_context` after episode/link tables refresh.

### Coverage verification

Read-only SQL or bridge inventory: `computed_at` / `source_as_of` vs max bar dates. **Freshness is not restored until the commands above succeed.**

## Missing source coverage

| Gap | Authorized plan |
| --- | --- |
| Minute bars | `scripts/historical/intraday-reconstruction-prod.ts` |
| New episodes | `scripts/run-historical-backfill-pilot.ts` + owner campaign (**not** run #20) |

## DBI/DT

Use `target-session-eligibility-v2` for session-row disputes. Four recomputation anomalies: single-security pilot via `PROFILE_MAX_SECURITIES=1` before wide batches.