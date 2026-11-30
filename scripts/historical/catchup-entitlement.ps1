# Rolling entitlement floor resolution for historical catch-up (dot-sourced).
# Resolves and validates floor before campaign execution slots are consumed.

function Get-HistoricalRepoRoot {
  return (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
}

function Invoke-LocalEntitlementFloorResolution {
  param(
    [Parameter(Mandatory = $true)][string]$RepoRoot
  )
  Push-Location $RepoRoot
  try {
    $raw = & npx vite-node --config vitest.config.ts scripts/historical/resolve-entitlement-floor.ts 2>&1
    $line = ($raw -split "`n" | Where-Object { $_ -match 'entitlement_floor_resolved' } | Select-Object -Last 1)
    if (-not $line) {
      $err = ($raw -split "`n" | Where-Object { $_ -match 'entitlement_floor_resolve_failed' } | Select-Object -Last 1)
      throw "entitlement resolution failed: $err"
    }
    return $line | ConvertFrom-Json
  } finally {
    Pop-Location
  }
}

function Invoke-FlyEntitlementFloorResolution {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [int]$WaitSeconds = 35
  )
  $releaseRaw = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("releases", "-a", $App, "-j")
  $releases = @($releaseRaw | ConvertFrom-Json)
  if ($releases.Count -lt 1) { throw "no Fly releases for $App" }
  $image = [string]$releases[0].ImageRef
  if (-not $image) { throw "missing ImageRef on latest Fly release" }
  $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @(
    "machine", "run", $image,
    "-a", $App,
    "--vm-cpu-kind", "shared",
    "--vm-cpus", "1",
    "--vm-memory", "512",
    "--autostart=false",
    "--restart", "no",
    "--entrypoint", "npx",
    "--",
    "vite-node", "--config", "vitest.config.ts", "scripts/historical/resolve-entitlement-floor.ts"
  )
  if ($WaitSeconds -gt 0) { Start-Sleep -Seconds $WaitSeconds }
  $logs = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
  $line = ($logs -split "`n" | Where-Object { $_ -match 'entitlement_floor_resolved' } | Select-Object -Last 1)
  if ($line) {
    $idx = $line.LastIndexOf("{")
    if ($idx -ge 0) {
      return ($line.Substring($idx) | ConvertFrom-Json)
    }
  }
  $fail = ($logs -split "`n" | Select-String 'entitlement_floor_resolve_failed' | Select-Object -Last 1)
  throw "Fly entitlement resolution failed: $fail"
}

function Remove-EphemeralFlyProbeMachines {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App
  )
  $list = @(Get-FlyMachines -FlyExe $FlyExe -App $App)
  foreach ($row in $list) {
    $id = [string]$row.id
    if (-not $id) { continue }
    & $FlyExe machines destroy $id -a $App --force 2>&1 | Out-Null
  }
}

function Resolve-HistoricalEntitlementFloor {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [string]$RepoRoot = ""
  )
  if (-not $RepoRoot) { $RepoRoot = Get-HistoricalRepoRoot }
  if (([string]$env:POLYGON_API_KEY).Trim().Length -gt 0) {
    return Invoke-LocalEntitlementFloorResolution -RepoRoot $RepoRoot
  }
  $resolved = Invoke-FlyEntitlementFloorResolution -FlyExe $FlyExe -App $App
  Remove-EphemeralFlyProbeMachines -FlyExe $FlyExe -App $App
  return $resolved
}

function Apply-HistoricalEntitlementFloorSecret {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [Parameter(Mandatory = $true)][string]$FloorDate
  )
  $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @(
    "secrets", "set", "-a", $App,
    "HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE=$FloorDate"
  )
}

function Assert-EntitlementFloorBeforeCampaignRun {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [string]$RepoRoot = ""
  )
  Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App
  $resolved = Resolve-HistoricalEntitlementFloor -FlyExe $FlyExe -App $App -RepoRoot $RepoRoot
  if (-not $resolved.floor) { throw "entitlement resolution returned no floor" }
  Apply-HistoricalEntitlementFloorSecret -FlyExe $FlyExe -App $App -FloorDate ([string]$resolved.floor)
  Ensure-FlyScaleZero -FlyExe $FlyExe -App $App -SettleSeconds 2
  return $resolved
}