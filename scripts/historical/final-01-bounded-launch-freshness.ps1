# FINAL-01 — bounded post-launch historical freshness (no campaign run #20).
# Requires: production DB URL and/or RADAR_BRIDGE_URL + RADAR_WORKER_SECRET in .env.
# Idempotent; honors per-script caps via environment variables.

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent) | Out-Null
Set-Location ..

if (-not $env:BEHAVIOR_PROFILE_MAX_SECURITIES) { $env:BEHAVIOR_PROFILE_MAX_SECURITIES = "50" }
if (-not $env:BEHAVIOR_PROFILE_MAX_BATCHES) { $env:BEHAVIOR_PROFILE_MAX_BATCHES = "5" }
if (-not $env:FORWARD_OUTCOME_BATCH_SIZE) { $env:FORWARD_OUTCOME_BATCH_SIZE = "25" }
if (-not $env:FORWARD_OUTCOME_MAX_BATCHES) { $env:FORWARD_OUTCOME_MAX_BATCHES = "4" }

Write-Host "== FINAL-01 stale behavior profile inventory (read-only) =="
npx vite-node --config vitest.config.ts scripts/historical/list-stale-behavior-profiles-prod.ts

Write-Host "== FINAL-01 behavior profile incremental recompute (capped) =="
npx vite-node --config vitest.config.ts scripts/historical/behavior-profile-recompute-prod.ts

Write-Host "== FINAL-01 forward outcome recompute (capped) =="
npx vite-node --config vitest.config.ts scripts/historical/forward-outcomes-recompute-prod.ts

Write-Host "== FINAL-01 episode linkage (capped) =="
if (-not $env:EPISODE_LINK_MAX_SECURITIES) { $env:EPISODE_LINK_MAX_SECURITIES = "25" }
npx vite-node --config vitest.config.ts scripts/historical/episode-event-link-prod.ts

Write-Host "== FINAL-01 derived freshness sequence (report) =="
npx vite-node --config vitest.config.ts scripts/historical/print-derived-freshness-sequence.ts

Write-Host "FINAL-01 bounded historical sequence complete (verify JSON logs before expanding caps)."