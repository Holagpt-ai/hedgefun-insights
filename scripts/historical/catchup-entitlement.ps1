# Rolling entitlement floor resolution for historical catch-up (dot-sourced).
# Resolves and validates floor before campaign execution slots are consumed.

$Script:HistoricalEntitlementMaxProbeAllowance = 14

function Get-HistoricalEntitlementMaxProbeAllowance {
  return $Script:HistoricalEntitlementMaxProbeAllowance
}

function Get-HistoricalRepoRoot {
  return (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
}

function New-HistoricalEntitlementExecutionId {
  return [guid]::NewGuid().ToString("N")
}

function Parse-FlyMachineRunMachineId {
  param([string]$Output)
  if ($Output -match '"id"\s*:\s*"([^"]+)"') { return $Matches[1] }
  if ($Output -match '(?i)machine\s+([0-9a-z]+)\s+') { return $Matches[1] }
  if ($Output -match '(?i)\b([a-f0-9]{16})\b') { return $Matches[1] }
  return $null
}

function Get-EntitlementJsonFromMachineLogs {
  param(
    [Parameter(Mandatory = $true)][string]$LogsRaw,
    [Parameter(Mandatory = $true)][string]$MachineId,
    [Parameter(Mandatory = $true)][string]$ExecutionId
  )
  $resolved = $null
  $failed = $null
  foreach ($line in ($LogsRaw -split "`n")) {
    if ($line -notmatch [regex]::Escape($MachineId)) { continue }
    if ($line -notmatch '\{(?:.*event.*)\}') { continue }
    $jsonStart = $line.LastIndexOf("{")
    if ($jsonStart -lt 0) { continue }
    try {
      $obj = $line.Substring($jsonStart) | ConvertFrom-Json
    } catch {
      continue
    }
    $lineExec = [string]$obj.executionId
    if ($lineExec -and $lineExec -ne $ExecutionId) { continue }
    if ($obj.event -eq "entitlement_floor_resolved") {
      $resolved = $obj
    } elseif ($obj.event -eq "entitlement_floor_resolve_failed") {
      $failed = $obj
    }
  }
  return @{ Resolved = $resolved; Failed = $failed }
}

function Test-EntitlementProbeMachineExitConfirmed {
  param(
    [Parameter(Mandatory = $true)][string]$LogsRaw,
    [Parameter(Mandatory = $true)][string]$MachineId
  )
  return ($LogsRaw -match "$MachineId.*exited normally with code:\s*[01]" -or
    $LogsRaw -match "$MachineId.*exited with code:\s*[01]")
}

function Invoke-FlyDestroyEntitlementProbeMachine {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [Parameter(Mandatory = $true)][string]$MachineId
  )
  if (-not $MachineId) { return }
  & $FlyExe machines destroy $MachineId -a $App --force 2>&1 | Out-Null
}

function Invoke-FlyEntitlementFloorResolution {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [Parameter(Mandatory = $true)][string]$ExecutionId,
    [int]$MaxWaitSeconds = 180,
    [int]$PollSeconds = 3
  )
  if ($env:CATCHUP_TEST_DIR) {
    $MaxWaitSeconds = 1
    $PollSeconds = 0
  }

  $releaseRaw = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("releases", "-a", $App, "-j")
  $releases = @($releaseRaw | ConvertFrom-Json)
  if ($releases.Count -lt 1) { throw "no Fly releases for $App" }
  $image = [string]$releases[0].ImageRef
  if (-not $image) { throw "missing ImageRef on latest Fly release" }

  $probeMachineId = $null
  try {
    $runOut = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @(
      "machine", "run", $image,
      "-a", $App,
      "--vm-cpu-kind", "shared",
      "--vm-cpus", "1",
      "--vm-memory", "512",
      "--autostart=false",
      "--restart", "no",
      "-e", "HISTORICAL_ENTITLEMENT_EXECUTION_ID=$ExecutionId",
      "--entrypoint", "npx",
      "--",
      "vite-node", "--config", "vitest.config.ts", "scripts/historical/resolve-entitlement-floor.ts"
    )
    $probeMachineId = Parse-FlyMachineRunMachineId -Output $runOut
    if (-not $probeMachineId) {
      $afterList = @(Get-FlyMachines -FlyExe $FlyExe -App $App)
      if ($afterList.Count -eq 1) {
        $probeMachineId = [string]$afterList[0].id
      }
    }
    if (-not $probeMachineId) {
      throw "Fly entitlement probe did not return a machine id"
    }

    $deadline = (Get-Date).AddSeconds($MaxWaitSeconds)
    $parsed = $null
    $exitConfirmed = $false
    while ((Get-Date) -lt $deadline) {
      $logs = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
      $exitConfirmed = Test-EntitlementProbeMachineExitConfirmed -LogsRaw $logs -MachineId $probeMachineId
      $candidate = Get-EntitlementJsonFromMachineLogs -LogsRaw $logs -MachineId $probeMachineId -ExecutionId $ExecutionId
      if ($candidate.Resolved -and $exitConfirmed) {
        if (-not $candidate.Resolved.floor) { throw "entitlement resolution returned no floor" }
        $parsed = $candidate.Resolved
        break
      }
      if ($candidate.Failed -and $exitConfirmed) {
        $msg = [string]$candidate.Failed.error
        if (-not $msg) { $msg = "entitlement_floor_resolve_failed" }
        $err = [System.Exception]::new($msg)
        $err.Data["probesUsed"] = [int]$candidate.Failed.probesUsed
        $err.Data["entitlementKind"] = [string]$candidate.Failed.kind
        throw $err
      }
      if ($PollSeconds -gt 0) { Start-Sleep -Seconds $PollSeconds }
    }

    if (-not $parsed) {
      throw "Fly entitlement resolution timed out (machine=$probeMachineId execution=$ExecutionId)"
    }
    return $parsed
  } finally {
    if ($probeMachineId) {
      Invoke-FlyDestroyEntitlementProbeMachine -FlyExe $FlyExe -App $App -MachineId $probeMachineId
    }
    Ensure-FlyScaleZero -FlyExe $FlyExe -App $App -SettleSeconds 0
    Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App
  }
}

function Resolve-HistoricalEntitlementFloor {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [Parameter(Mandatory = $true)][string]$ExecutionId
  )
  return Invoke-FlyEntitlementFloorResolution -FlyExe $FlyExe -App $App -ExecutionId $ExecutionId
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

function Get-CampaignProviderRemaining {
  param(
    $State,
    [int]$MaxCumulativeProvider
  )
  $providerCap = [Math]::Min([int]$state.maxProviderRequests, $MaxCumulativeProvider)
  $providerBudget = [int]$state.providerUsed + [int]$state.providerReservedUncertain
  return $providerCap - $providerBudget
}

function Reserve-EntitlementProbeCampaignBudget {
  param(
    $State,
    [int]$ProbeAllowance
  )
  $state.providerReservedUncertain = [int]$state.providerReservedUncertain + $ProbeAllowance
}

function Release-EntitlementProbeCampaignReservation {
  param(
    $State,
    [int]$ProbeAllowance
  )
  $state.providerReservedUncertain = [Math]::Max(0, [int]$state.providerReservedUncertain - $ProbeAllowance)
}

function Reconcile-EntitlementProbeConsumption {
  param(
    $State,
    [int]$ProbeAllowance,
    [int]$MeasuredProbes,
    [switch]$RetainConservativeWhenUnknown
  )
  $measured = [Math]::Max(0, $MeasuredProbes)
  if ($RetainConservativeWhenUnknown -and $measured -le 0) {
    return
  }
  $state.providerUsed = [int]$state.providerUsed + $measured
  Release-EntitlementProbeCampaignReservation -State $State -ProbeAllowance $ProbeAllowance
}

function Assert-EntitlementFloorBeforeCampaignRun {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [Parameter(Mandatory = $true)]$State,
    [Parameter(Mandatory = $true)][string]$StatePath,
    [Parameter(Mandatory = $true)][int]$MaxProviderPerRun,
    [Parameter(Mandatory = $true)][int]$MaxCumulativeProvider,
    [int]$ProbeAllowance = 0
  )
  if ($ProbeAllowance -le 0) {
    $ProbeAllowance = Get-HistoricalEntitlementMaxProbeAllowance
  }

  Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App

  $remaining = Get-CampaignProviderRemaining -State $State -MaxCumulativeProvider $MaxCumulativeProvider
  if ($remaining -lt ($ProbeAllowance + $MaxProviderPerRun)) {
    throw "insufficient provider budget for entitlement probes and run reservation (remaining=$remaining need=$($ProbeAllowance + $MaxProviderPerRun))"
  }

  Reserve-EntitlementProbeCampaignBudget -State $State -ProbeAllowance $ProbeAllowance
  Save-CatchupCampaignStateFile -StatePath $StatePath -State $State

  $executionId = New-HistoricalEntitlementExecutionId
  $resolved = $null
  $measuredProbes = 0
  $retainConservative = $false

  try {
    $resolved = Resolve-HistoricalEntitlementFloor -FlyExe $FlyExe -App $App -ExecutionId $executionId
    $measuredProbes = [int]$resolved.probesUsed
    Reconcile-EntitlementProbeConsumption -State $State -ProbeAllowance $ProbeAllowance -MeasuredProbes $measuredProbes
    Save-CatchupCampaignStateFile -StatePath $StatePath -State $State
  } catch {
    if ($_.Exception.Data.Contains("probesUsed")) {
      $measuredProbes = [int]$_.Exception.Data["probesUsed"]
    }
    if ($measuredProbes -gt 0) {
      Reconcile-EntitlementProbeConsumption -State $State -ProbeAllowance $ProbeAllowance -MeasuredProbes $measuredProbes
    } else {
      $retainConservative = $true
    }
    Save-CatchupCampaignStateFile -StatePath $StatePath -State $State
    throw
  }

  $remainingAfterProbe = Get-CampaignProviderRemaining -State $State -MaxCumulativeProvider $MaxCumulativeProvider
  if ($remainingAfterProbe -lt $MaxProviderPerRun) {
    throw "insufficient provider budget for historical write reservation after entitlement probes (remaining=$remainingAfterProbe need=$MaxProviderPerRun)"
  }

  if (-not $resolved.floor) { throw "entitlement resolution returned no floor" }
  Apply-HistoricalEntitlementFloorSecret -FlyExe $FlyExe -App $App -FloorDate ([string]$resolved.floor)
  Ensure-FlyScaleZero -FlyExe $FlyExe -App $App -SettleSeconds 2
  return $resolved
}