# Batch H.3 — Historical derived freshness (owner, no campaign resume)

**Protected:** 1,147 profiles; campaign **halted**; run **#20** unauthorized; external campaign store unchanged.

## Verified executable sequence

Run the verifier (stdout JSON lines, no DB writes):

```sh
npx tsx scripts/historical/print-derived-freshness-sequence.ts
```

### 1. Stale derived profiles (inventory + incremental recompute)

Uses **`scripts/historical/behavior-profile-recompute-prod.ts`** with **environment variables** (not CLI flags):

| Variable | Purpose |
| --- | --- |
| `PROFILE_BATCH_SIZE` | Securities per batch (1–500, default 50) |
| `PROFILE_MAX_BATCHES` | Stop after N batches (default 10000) |
| `PROFILE_MAX_SECURITIES` | Optional hard cap (pilot ≤25 disallows `PROFILE_FORCE`) |
| `PROFILE_AFTER_SECURITY_ID` | UUID cursor for idempotent resume |
| `RADAR_BRIDGE_URL` + `RADAR_WORKER_SECRET` | Bridge transport (preferred) |
| `DATABASE_URL` | Direct Postgres transport (production ref guard) |

```powershell
$env:PROFILE_BATCH_SIZE="50"
$env:PROFILE_MAX_BATCHES="5"
npx tsx scripts/historical/behavior-profile-recompute-prod.ts
```

### 2. Forward outcomes

**`scripts/historical/forward-outcomes-recompute-prod.ts`** — requires bridge:

```powershell
$env:FORWARD_OUTCOME_BATCH_SIZE="25"
$env:FORWARD_OUTCOME_MAX_BATCHES="10"
npx tsx scripts/historical/forward-outcomes-recompute-prod.ts
```

### 3. Repeat Movers / episode linkage

**`scripts/historical/episode-event-link-prod.ts`** updates episode ↔ corporate event links (includes `float_turnover` on episodes):

```powershell
$env:EPISODE_LINK_BATCH_SIZE="50"
$env:EPISODE_LINK_CANDIDATE_PAGE="500"
npx tsx scripts/historical/episode-event-link-prod.ts
```

### 4. Repeat Movers UI context

No batch writer — **`repeat_mover_get_context`** via `radar-worker-bridge` (read-time assembly in `assemble-repeat-mover-context.ts`). Verify in authenticated Radar after derived tables refresh.

### 5. Coverage verification

Read-only: compare `computed_at` / `source_as_of` on behavior profiles and forward outcomes vs max bar dates per security. Do **not** interpret a runbook alone as refreshed data — execute the bounded scripts above.

## Missing source coverage (separate authorization)

| Gap | Script / plan |
| --- | --- |
| Intraday minute gaps | `scripts/historical/intraday-reconstruction-prod.ts` |
| New episodes after Oct 20 ceiling | `scripts/run-historical-backfill-pilot.ts` + owner campaign (**not** run #20) |

## DBI/DT and recomputation anomalies

- **DBI/DT:** use **`target-session-eligibility-v2`** for session-row disputes; no standalone DBI acronym reconciler in repo.
- **Four recomputation anomalies:** reproduce with single-security pilot (`PROFILE_AFTER_SECURITY_ID` + `PROFILE_MAX_SECURITIES=1`) before wide batches.

## Owner policy

No destructive full-universe rebuild. No campaign halt clear. No run #20. No production execution from Cursor unless operator sets production env explicitly.