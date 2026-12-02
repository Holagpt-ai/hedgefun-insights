# Run #17 — behavior profile recompute (prepared, not executed)

Repeat Movers profile availability depends on `security_behavior_profiles` aligning with post-catch-up `security_daily_history` / `market_behavior_episodes`. Run **#17** ingested **411** symbols; profiles are **not** auto-updated by the Fly catch-up worker.

## Approved command

From repository root (production Postgres required):

```sh
# Requires HISTORICAL_PRODUCTION_DATABASE_URL or SUPABASE_DB_URL targeting zcjptaolpumhtlwhlemq (production).
export HISTORICAL_PRODUCTION_DATABASE_URL="<owner-supplied-production-url>"
export PROFILE_MAX_SECURITIES=25
npx vite-node --config vitest.config.ts scripts/historical/behavior-profile-recompute-prod.ts
```

## Access

| Requirement | Source |
|-------------|--------|
| Postgres URL | `scripts/historical/behavior-profile-recompute-prod.ts` uses `SUPABASE_DB_URL` |
| Project ref guard | `requireProductionDatabaseUrl()` → `zcjptaolpumhtlwhlemq` |

**Not** satisfied by Fly `RADAR_BRIDGE_URL` alone — this lane is direct Postgres.

## Bounded parameters (defaults in script)

| Env | Default | Purpose |
|-----|---------|---------|
| `PROFILE_BATCH_SIZE` | **50** | Securities per batch |
| `PROFILE_MAX_BATCHES` | **10000** | Upper batch bound |
| `PROFILE_MAX_SECURITIES` | **0** (unlimited) | Pilot: **25** |
| `PROFILE_AFTER_SECURITY_ID` | unset | Resume cursor UUID |

Candidate selection: `listRecomputeCandidates` — securities whose stored profile `latest_*_date` lags max daily/episode dates (includes run-**#17** enrichments when stale).

## Independence from campaign

This job does **not** require finishing runs **19–20** or clearing `pendingRun`. Run **after** production DB access is authorized; optional in parallel with resumed catch-up.

## Repeat Movers acceptance

Profile recompute is **necessary but not sufficient** for Radar Repeat Movers: authenticated session, comparable episodes, and optional forward-outcome / event-link lanes may still gate the UI.