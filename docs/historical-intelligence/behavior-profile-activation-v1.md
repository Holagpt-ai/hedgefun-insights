# Behavior-profile production activation V1

Activates `security_behavior_profiles` from existing `security_daily_history` and `market_behavior_episodes`. **No** Polygon/Massive fetches. **No** historical campaign mutations.

## Environment (names only — no secret values)

| Variable | Required | Purpose |
| --- | --- | --- |
| `HISTORICAL_PRODUCTION_DATABASE_URL` | Preferred | Direct Postgres to Lovable project **`zcjptaolpumhtlwhlemq`** |
| `SUPABASE_DB_URL` | Alternate | Same database; must include project ref in host |
| `LOVABLE_DB_MIGRATION_URL` | Alternate | Lovable migration connection string |
| `PROFILE_BATCH_SIZE` | Optional (default **50**) | Securities per batch (max **500**) |
| `PROFILE_MAX_BATCHES` | Optional (default **10000**) | Batch loop cap |
| `PROFILE_MAX_SECURITIES` | Optional (default **0** = unlimited) | Total recompute cap across run |
| `PROFILE_AFTER_SECURITY_ID` | Optional | Resume UUID cursor (from prior `summary.resumeCursor`) |
| `PROFILE_FORCE` | Optional | `1` or `true` to ignore freshness skips |

## Pilot (owner-authorized, ≤ 25 securities)

```powershell
cd C:\Projects\Hedgefun-batch218
$env:HISTORICAL_PRODUCTION_DATABASE_URL = "<owner-supplied>"
$env:PROFILE_MAX_SECURITIES = "25"
$env:PROFILE_BATCH_SIZE = "25"
npx vite-node --config vitest.config.ts scripts/historical/behavior-profile-recompute-prod.ts
```

### Pilot acceptance

1. First JSON line includes `project_guard` with `projectRef` **`zcjptaolpumhtlwhlemq`**.
2. Terminal `summary` shows `created` + `updated` ≥ 1; `failed` = **0** (or owner-reviewed samples only).
3. Idempotent rerun with same `PROFILE_AFTER_SECURITY_ID` unset: `recomputed` → **0**, `skipped` rises (fresh profiles).
4. Spot-check one **created** and one **updated** row: `latest_source_history_date`, `latest_episode_date_used`, `profile_version`, episode counts match source tables.
5. Campaign JSON / provider counters **unchanged** (local diff only).
6. No new `market_data` or catch-up job rows.

## Full rollout (after pilot PASS)

```powershell
$env:PROFILE_MAX_SECURITIES = "0"
$env:PROFILE_BATCH_SIZE = "50"
# Resume if interrupted:
# $env:PROFILE_AFTER_SECURITY_ID = "<uuid from summary.resumeCursor>"
npx vite-node --config vitest.config.ts scripts/historical/behavior-profile-recompute-prod.ts
```

Process until `summary` reports final batch with `done: true` or `resumeCursor` null.

## Failure handling

- Per-security failures do not abort the batch (`failed` counter + up to **25** sanitized samples in `summary`).
- Fatal misconfiguration (missing URL, wrong project ref) exits **1** with `event: fatal`.