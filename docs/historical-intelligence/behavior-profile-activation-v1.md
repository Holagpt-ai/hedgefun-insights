# Behavior-profile production activation V1

Activates `security_behavior_profiles` from existing `security_daily_history` and `market_behavior_episodes`. **No** Polygon/Massive fetches. **No** historical campaign mutations.

## Environment (names only — no secret values)

| Variable | Required | Purpose |
| --- | --- | --- |
| `HISTORICAL_PRODUCTION_DATABASE_URL` | Preferred | Direct Postgres to Lovable project **`zcjptaolpumhtlwhlemq`** |
| `SUPABASE_DB_URL` | Alternate | Must use `db.zcjptaolpumhtlwhlemq.supabase.co` or Supavisor `postgres.zcjptaolpumhtlwhlemq` pooler user |
| `LOVABLE_DB_MIGRATION_URL` | Alternate | Lovable migration connection string (typical owner/Lovable executor path) |
| `PROFILE_BATCH_SIZE` | Optional (default **50**) | Securities per batch (max **500**) |
| `PROFILE_MAX_BATCHES` | Optional (default **10000**) | Batch loop cap |
| `PROFILE_MAX_SECURITIES` | Optional (unset = unlimited) | **Total candidate cap** — processed count includes skipped, failed, and recomputed |
| `PROFILE_AFTER_SECURITY_ID` | Optional | Resume UUID cursor (from prior `summary.resumeCursor`; exclusive `>` pagination — never set to a `failedSecurityIds` entry) |
| `PROFILE_FORCE` | Optional | **Disallowed for pilot** (`PROFILE_MAX_SECURITIES` ≤ **25**). Otherwise `1`/`true` forces recompute (not for normal pilot/idempotency rerun). |

The runner calls `loadDotEnvFiles()` so a local **`.env.local`** (gitignored) may supply `HISTORICAL_PRODUCTION_DATABASE_URL` without exporting it in the shell.

## Pilot (owner-authorized, ≤ 25 securities)

```powershell
cd C:\Projects\Hedgefun-batch218
# Optional if not already in .env.local:
# $env:HISTORICAL_PRODUCTION_DATABASE_URL = "<owner-supplied>"
$env:PROFILE_MAX_SECURITIES = "25"
$env:PROFILE_BATCH_SIZE = "25"
# Do not set PROFILE_FORCE for pilot or idempotency rerun
npx vite-node --config vitest.config.ts scripts/historical/behavior-profile-recompute-prod.ts
```

### Pilot acceptance

1. First JSON line is `project_guard` with `verified: true`, `projectRef` **`zcjptaolpumhtlwhlemq`**, RPC presence **and** `canExecute*` true for the connected role.
2. Terminal `summary` shows `processed` ≤ **25**, explicit `done` / `stopReason`, `created` + `updated` as applicable; `failed` = **0** for PASS (exit **0**).
3. Idempotent rerun with same `PROFILE_AFTER_SECURITY_ID` unset: `recomputed` → **0**, `skipped` rises (fresh profiles).
4. Spot-check one **created** and one **updated** row: `latest_source_history_date`, `latest_episode_date_used`, `profile_version`, episode counts match source tables.
5. Campaign JSON / provider counters **unchanged** (local diff only).
6. No new `market_data` or catch-up job rows.

## Full rollout (after pilot PASS)

```powershell
Remove-Item Env:PROFILE_MAX_SECURITIES -ErrorAction SilentlyContinue
$env:PROFILE_BATCH_SIZE = "50"
# Resume if interrupted:
# $env:PROFILE_AFTER_SECURITY_ID = "<uuid from summary.resumeCursor>"
npx vite-node --config vitest.config.ts scripts/historical/behavior-profile-recompute-prod.ts
```

Process until `summary` reports `done: true` (or `stopReason: exhausted` with `resumeCursor` null).

## Failure handling

- Batch stops on first failed recompute; `resumeCursor` stays **before** the failed security (exclusive pagination safe retry). Failed IDs listed in `failedSecurityIds`.
- Exit **2** when `failed > 0`; exit **1** on fatal identity/privilege/config errors.
- Up to **25** sanitized failure samples in `summary`.