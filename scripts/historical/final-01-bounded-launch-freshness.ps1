# FINAL-01 — bounded post-launch historical freshness (no campaign run #20).
# Requires: production DB URL and/or RADAR_BRIDGE_URL + RADAR_WORKER_SECRET in .env.
# Idempotent; honors runner caps via PROFILE_* / FORWARD_OUTCOME_* / EPISODE_LINK_* env.
# Resume partial profile work: set PROFILE_AFTER_SECURITY_ID to prior JSON log resumeCursor.

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent) | Out-Null
Set-Location ..

$env:FINAL_01_WRAPPER = "1"

if (-not $env:PROFILE_BATCH_SIZE) { $env:PROFILE_BATCH_SIZE = "50" }
if (-not $env:PROFILE_MAX_BATCHES) { $env:PROFILE_MAX_BATCHES = "5" }
if (-not $env:PROFILE_MAX_SECURITIES) { $env:PROFILE_MAX_SECURITIES = "50" }
if (-not $env:FORWARD_OUTCOME_BATCH_SIZE) { $env:FORWARD_OUTCOME_BATCH_SIZE = "25" }
if (-not $env:FORWARD_OUTCOME_MAX_BATCHES) { $env:FORWARD_OUTCOME_MAX_BATCHES = "4" }
if (-not $env:EPISODE_LINK_MAX_SECURITIES) { $env:EPISODE_LINK_MAX_SECURITIES = "25" }

function Invoke-Final01ViteNode {
  param(
    [Parameter(Mandatory = $true)][string]$Label,
    [Parameter(Mandatory = $true)][string]$ScriptPath
  )
  Write-Host "== $Label =="
  npx vite-node --config vitest.config.ts $ScriptPath
  if ($LASTEXITCODE -ne 0) {
    throw "FINAL-01 step failed: $Label (exit $LASTEXITCODE)"
  }
}

Invoke-Final01ViteNode -Label "FINAL-01 preflight (DB/bridge + caps, read-only)" `
  -ScriptPath "scripts/historical/final-01-preflight-prod.ts"

Invoke-Final01ViteNode -Label "FINAL-01 stale behavior profile inventory (read-only)" `
  -ScriptPath "scripts/historical/list-stale-behavior-profiles-prod.ts"

Invoke-Final01ViteNode -Label "FINAL-01 behavior profile incremental recompute (capped)" `
  -ScriptPath "scripts/historical/behavior-profile-recompute-prod.ts"

Invoke-Final01ViteNode -Label "FINAL-01 forward outcome recompute (capped)" `
  -ScriptPath "scripts/historical/forward-outcomes-recompute-prod.ts"

Invoke-Final01ViteNode -Label "FINAL-01 episode linkage (capped)" `
  -ScriptPath "scripts/historical/episode-event-link-prod.ts"

Invoke-Final01ViteNode -Label "FINAL-01 derived freshness sequence (report)" `
  -ScriptPath "scripts/historical/print-derived-freshness-sequence.ts"

Write-Host "FINAL-01 bounded historical sequence complete (verify JSON logs; set PROFILE_AFTER_SECURITY_ID to resume if needed)."