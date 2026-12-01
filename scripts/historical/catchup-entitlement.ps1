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

function Test-EntitlementExecutionIdMatches {
  param(
    [Parameter(Mandatory = $true)][string]$ExecutionId,
    [object]$Candidate
  )
  if ($null -eq $Candidate -or [string]::IsNullOrWhiteSpace($ExecutionId)) { return $false }
  $lineExec = [string]$Candidate
  return ($lineExec.Trim().Length -gt 0 -and $lineExec -eq $ExecutionId)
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
    if (-not (Test-EntitlementExecutionIdMatches -ExecutionId $ExecutionId -Candidate $obj.executionId)) {
      continue
    }
    if ($obj.event -eq "entitlement_floor_resolved") {
      $resolved = $obj
    } elseif ($obj.event -eq "entitlement_floor_resolve_failed") {
      $failed = $obj
    }
  }
  $contradictory = ($null -ne $resolved -and $null -ne $failed)
  return @{ Resolved = $resolved; Failed = $failed; Contradictory = $contradictory }
}

function Get-EntitlementProbeMachineExitCode {
  param(
    [Parameter(Mandatory = $true)][string]$LogsRaw,
    [Parameter(Mandatory = $true)][string]$MachineId
  )
  $pattern = [regex]::Escape($MachineId)
  foreach ($line in ($LogsRaw -split "`n")) {
    if ($line -notmatch $pattern) { continue }
    if ($line -match 'exited normally with code:\s*(\d+)') { return [int]$Matches[1] }
    if ($line -match 'exited with code:\s*(\d+)') { return [int]$Matches[1] }
  }
  return $null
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
  $parsed = $releaseRaw | ConvertFrom-Json
  $latest = @($parsed | Select-Object -First 1)
  if ($latest.Count -lt 1) { throw "no Fly releases for $App" }
  $image = [string]$latest[0].ImageRef
  if ($image -match '\s') {
    $image = ($image -split '\s+')[0]
  }
  if (-not $image) { throw "missing ImageRef on latest Fly release" }

  $probeMachineId = $null
  $ownedProbeMachine = $false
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
      throw "Fly entitlement probe did not return an authoritative machine id"
    }
    $ownedProbeMachine = $true

    $deadline = (Get-Date).AddSeconds($MaxWaitSeconds)
    $parsed = $null
    while ((Get-Date) -lt $deadline) {
      $logs = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
      $exitCode = Get-EntitlementProbeMachineExitCode -LogsRaw $logs -MachineId $probeMachineId
      $candidate = Get-EntitlementJsonFromMachineLogs -LogsRaw $logs -MachineId $probeMachineId -ExecutionId $ExecutionId

      if ($candidate.Contradictory) {
        throw "contradictory entitlement evidence (resolved and failed for execution=$ExecutionId)"
      }
      if ($null -ne $exitCode) {
        if ($candidate.Resolved -and $exitCode -ne 0) {
          throw "contradictory entitlement evidence (resolved JSON with exit $exitCode)"
        }
        if ($candidate.Failed -and $exitCode -ne 1) {
          throw "contradictory entitlement evidence (failure JSON with exit $exitCode)"
        }
        if ($candidate.Resolved -and $exitCode -eq 0) {
          if (-not $candidate.Resolved.floor) { throw "entitlement resolution returned no floor" }
          $parsed = $candidate.Resolved
          break
        }
        if ($candidate.Failed -and $exitCode -eq 1) {
          $msg = [string]$candidate.Failed.error
          if (-not $msg) { $msg = "entitlement_floor_resolve_failed" }
          $err = [System.Exception]::new($msg)
          $err.Data["probesUsed"] = $candidate.Failed.probesUsed
          $err.Data["entitlementKind"] = [string]$candidate.Failed.kind
          throw $err
        }
      }
      if ($PollSeconds -gt 0) { Start-Sleep -Seconds $PollSeconds }
    }

    if (-not $parsed) {
      throw "Fly entitlement resolution timed out (machine=$probeMachineId execution=$ExecutionId)"
    }
    return $parsed
  } finally {
    if ($ownedProbeMachine -and $probeMachineId) {
      Invoke-FlyDestroyEntitlementProbeMachine -FlyExe $FlyExe -App $App -MachineId $probeMachineId
      Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App
    }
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

function Get-EntitlementProbeReservationPending {
  param($State)
  if ($state.PSObject.Properties.Name -notcontains "entitlementProbeReservationPending") { return 0 }
  return [int]$state.entitlementProbeReservationPending
}

function Reserve-EntitlementProbeCampaignBudget {
  param(
    $State,
    [int]$ProbeAllowance
  )
  $pending = Get-EntitlementProbeReservationPending -State $State
  if ($pending -gt 0) {
    throw "entitlement probe reservation already pending ($pending); refusing double reserve"
  }
  $state.providerReservedUncertain = [int]$state.providerReservedUncertain + $ProbeAllowance
  if ($state.PSObject.Properties.Name -notcontains "entitlementProbeReservationPending") {
    $state | Add-Member -NotePropertyName entitlementProbeReservationPending -NotePropertyValue $ProbeAllowance
  } else {
    $state.entitlementProbeReservationPending = $ProbeAllowance
  }
}

function Release-EntitlementProbeCampaignReservation {
  param(
    $State,
    [int]$ProbeAllowance
  )
  $state.providerReservedUncertain = [Math]::Max(0, [int]$state.providerReservedUncertain - $ProbeAllowance)
  if ($state.PSObject.Properties.Name -contains "entitlementProbeReservationPending") {
    $state.entitlementProbeReservationPending = 0
  }
}

function Test-EntitlementProbeMeasuredCount {
  param(
    [object]$MeasuredProbes,
    [int]$ProbeAllowance
  )
  if ($null -eq $MeasuredProbes) { return $false }
  try {
    $n = [int]$MeasuredProbes
  } catch {
    return $false
  }
  if ($n -lt 0 -or $n -gt $ProbeAllowance) { return $false }
  return $true
}

function Sync-EntitlementCampaignAccountingFromDisk {
  param(
    $State,
    [Parameter(Mandatory = $true)][string]$StatePath
  )
  $onDisk = Import-CatchupCampaignStateWithDefaults -StatePath $StatePath
  $State.providerUsed = [int]$onDisk.providerUsed
  $State.providerReservedUncertain = [int]$onDisk.providerReservedUncertain
  if ($onDisk.PSObject.Properties.Name -contains "entitlementProbeReservationPending") {
    if ($State.PSObject.Properties.Name -notcontains "entitlementProbeReservationPending") {
      $State | Add-Member -NotePropertyName entitlementProbeReservationPending -NotePropertyValue $onDisk.entitlementProbeReservationPending
    } else {
      $State.entitlementProbeReservationPending = $onDisk.entitlementProbeReservationPending
    }
  }
}

function Reconcile-EntitlementProbeConsumption {
  param(
    $State,
    [int]$ProbeAllowance,
    [int]$MeasuredProbes
  )
  $pending = Get-EntitlementProbeReservationPending -State $State
  if ($pending -ne $ProbeAllowance) {
    return $false
  }
  if (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes $MeasuredProbes -ProbeAllowance $ProbeAllowance)) {
    return $false
  }
  $measured = [int]$MeasuredProbes
  $state.providerUsed = [int]$state.providerUsed + $measured
  Release-EntitlementProbeCampaignReservation -State $State -ProbeAllowance $ProbeAllowance
  return $true
}

function Apply-EntitlementProbeAccountingSafe {
  param(
    $State,
    [Parameter(Mandatory = $true)][string]$StatePath,
    [int]$ProbeAllowance,
    [object]$MeasuredProbes
  )
  Sync-EntitlementCampaignAccountingFromDisk -State $State -StatePath $StatePath
  if (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes $MeasuredProbes -ProbeAllowance $ProbeAllowance)) {
    return $false
  }
  if (-not (Reconcile-EntitlementProbeConsumption -State $State -ProbeAllowance $ProbeAllowance -MeasuredProbes ([int]$MeasuredProbes))) {
    return $false
  }
  Save-CatchupCampaignStateFile -StatePath $StatePath -State $State
  return $true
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

  try {
    $resolved = Resolve-HistoricalEntitlementFloor -FlyExe $FlyExe -App $App -ExecutionId $executionId
    $accounted = Apply-EntitlementProbeAccountingSafe -State $State -StatePath $StatePath -ProbeAllowance $ProbeAllowance -MeasuredProbes $resolved.probesUsed
    if (-not $accounted) {
      throw "entitlement probe usage invalid or not within reserved allowance (probesUsed=$($resolved.probesUsed) allowance=$ProbeAllowance)"
    }
  } catch {
    Sync-EntitlementCampaignAccountingFromDisk -State $State -StatePath $StatePath
    $measuredProbes = $null
    if ($_.Exception.Data.Contains("probesUsed")) {
      $measuredProbes = $_.Exception.Data["probesUsed"]
    }
    if ($null -ne $measuredProbes) {
      try {
        $null = Apply-EntitlementProbeAccountingSafe -State $State -StatePath $StatePath -ProbeAllowance $ProbeAllowance -MeasuredProbes $measuredProbes
      } catch {
        Sync-EntitlementCampaignAccountingFromDisk -State $State -StatePath $StatePath
      }
    }
    Sync-EntitlementCampaignAccountingFromDisk -State $State -StatePath $StatePath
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