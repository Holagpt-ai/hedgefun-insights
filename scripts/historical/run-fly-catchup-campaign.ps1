# Operator: sequential Fly historical catch-up with persisted campaign budget.
param(
  [int]$MaxRuns = 20,
  [int]$MaxCumulativeProvider = 50000,
  [int]$MaxProviderPerRun = 2500,
  [string]$App = "stocksist-historical-backfill-job",
  [string]$LogOut = "",
  [string]$StatePath = "",
  [string]$LockPath = "",
  [string]$LockOwnerId = "",
  [switch]$AssumeLockHeld,
  [switch]$SingleRun,
  [switch]$EntitlementGateOnly,
  [int]$MaxWaitMinutes = 52,
  [string]$FlyExe = "fly",
  [int]$ScaleSettleSeconds = 8,
  [int]$PollSeconds = 25,
  [int]$LogSettleSeconds = 8,
  [int]$ScaleZeroSettleSeconds = 4
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "catchup-ops.ps1")
. (Join-Path $PSScriptRoot "catchup-campaign-execution.ps1")
. (Join-Path $PSScriptRoot "catchup-entitlement.ps1")

# Reliability V2: campaign state, lock and run log live in the external campaign store
# (outside every Git worktree). There is no in-repo default; the lock and run log default
# to the state's directory so every worktree contends for the same lock.
if (-not $StatePath) {
  [Console]::Error.WriteLine("-StatePath is required (external campaign store, e.g. $(Get-CatchupDefaultStoreRoot)\<campaignId>\campaign-state.<name>.json)")
  exit 64
}
$StatePath = Get-CatchupFullPath -Path $StatePath
if (-not $LockPath) { $LockPath = Get-CatchupDefaultLockPath -StatePath $StatePath }
if (-not $LogOut) { $LogOut = Get-CatchupDefaultRunLogPath -StatePath $StatePath }
try {
  Assert-CatchupPathOutsideWorktree -Path $StatePath -Label "campaign state"
  Assert-CatchupPathOutsideWorktree -Path $LockPath -Label "campaign lock"
  Assert-CatchupPathOutsideWorktree -Path $LogOut -Label "campaign run log"
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 64
}
if (-not $LockOwnerId) { $LockOwnerId = [guid]::NewGuid().ToString("N") }

function Test-AuthoritativeCatchUpTerminalInLogs([string]$LogsTail, [string]$MachineId) {
  return ($LogsTail -match "$MachineId.*catch_up_partial_stop" -or $LogsTail -match "$MachineId.*rollout_complete")
}

function Get-LatestRunEvents([string]$MachineId) {
  $raw = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
  $events = @()
  foreach ($line in ($raw -split "`n")) {
    if ($line -notmatch $MachineId -or $line -notmatch '\{.*event.*\}') { continue }
    if ($line -match '\{(.*)\}') {
      try {
        $obj = "{" + $Matches[1] + "}" | ConvertFrom-Json
        if ($obj.event) { $events += $obj }
      } catch {}
    }
  }
  return $events
}

$state = $null
$StuckEmptyRunLimit = 2

$haltReason = $null
$terminal = $null
$ownsLock = $false
$ownsCampaign = $false
$cleanupFailed = $false
$cleanupError = $null
$runError = $null
$skipExecution = $false
$executionStarted = $false

try {
  if ($AssumeLockHeld) {
    Assert-CatchupLockOwner -LockPath $LockPath -OwnerId $LockOwnerId
    $ownsCampaign = $true
  } else {
    if (-not (Acquire-CatchupLock -LockPath $LockPath -OwnerId $LockOwnerId)) {
      throw "campaign lock exists: $LockPath"
    }
    $ownsLock = $true
    $ownsCampaign = $true
  }

  $state = Import-CatchupCampaignStateWithDefaults -StatePath $StatePath

  if ($EntitlementGateOnly) {
    if (Test-CampaignPendingExecutionBlocked -State $state) {
      throw "pending execution blocks entitlement gate-only acceptance"
    }
    $pendingReserve = Get-EntitlementProbeReservationPending -State $state
    if ($pendingReserve -gt 0) {
      throw "entitlement_probe_reservation_pending ($pendingReserve); evidence-backed reconcile required before gate-only probe"
    }
    Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App
    if (-not (Test-FlyPreflightGuard -FlyExe $FlyExe -App $App)) {
      throw "preflight guard must be active before entitlement gate-only acceptance"
    }
    try {
      $null = Assert-EntitlementFloorBeforeCampaignRun `
        -FlyExe $FlyExe -App $App `
        -State $state -StatePath $StatePath `
        -MaxProviderPerRun $MaxProviderPerRun `
        -MaxCumulativeProvider $MaxCumulativeProvider
    } catch {
      $haltReason = "provider_entitlement_failure"
      Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
      throw
    }
    Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App
    if (-not (Test-FlyPreflightGuard -FlyExe $FlyExe -App $App)) {
      throw "preflight guard must remain active after entitlement gate-only acceptance"
    }
    $skipExecution = $true
    $haltReason = $null
  } elseif (Test-CampaignPendingExecutionBlocked -State $state) {
    $haltReason = "pending_execution_unreconciled"
    Sync-CampaignPersistentHalt -State $state -HaltReason $haltReason
    Save-CatchupCampaignStateFile -StatePath $StatePath -State $state
    $skipExecution = $true
  } elseif (Test-CampaignHaltedState -State $state) {
    $haltReason = [string]$state.haltReason
    if (-not $haltReason) { $haltReason = "campaign_halted" }
    $skipExecution = $true
  } elseif (Test-CampaignStuckCursorThreshold -State $state -StuckEmptyRunLimit $StuckEmptyRunLimit) {
    $haltReason = "stuck_queue_cursor"
    Sync-CampaignPersistentHalt -State $state -HaltReason $haltReason
    Save-CatchupCampaignStateFile -StatePath $StatePath -State $state
    $skipExecution = $true
  }

  if (-not $skipExecution) {
    Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App

    $runStart = [int]$state.executionsCompleted + 1
    $maxRuns = [Math]::Min($MaxRuns, [int]$state.maxExecutions - [int]$state.executionsCompleted)
    if ($SingleRun) { $maxRuns = 1 }
    $providerBudget = [int]$state.providerUsed + [int]$state.providerReservedUncertain
    if ([int]$state.executionsCompleted -ge [int]$state.maxExecutions) { throw "execution budget exhausted" }
    $providerCap = [Math]::Min([int]$state.maxProviderRequests, $MaxCumulativeProvider)
    $entitlementProbeAllowance = Get-HistoricalEntitlementMaxProbeAllowance
    $remaining = $providerCap - $providerBudget
    if ($remaining -lt ($MaxProviderPerRun + $entitlementProbeAllowance)) {
      $haltReason = "campaign_provider_budget"
      Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
      $skipExecution = $true
    }
  }

  if (-not $skipExecution) {
    $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("secrets", "unset", "-a", $App, "HISTORICAL_CATCHUP_PREFLIGHT_ONLY")
    $executionStarted = $true

    for ($run = $runStart; $run -lt ($runStart + $maxRuns); $run++) {
      $providerBudget = [int]$state.providerUsed + [int]$state.providerReservedUncertain
      $remaining = [Math]::Min([int]$state.maxProviderRequests, $MaxCumulativeProvider) - $providerBudget
      $entitlementProbeAllowance = Get-HistoricalEntitlementMaxProbeAllowance
      if ($remaining -lt ($MaxProviderPerRun + $entitlementProbeAllowance)) {
        $haltReason = "campaign_provider_budget"
        Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
        break
      }

      Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App

      if ($state.queueAfterSymbol) {
        $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("secrets", "set", "-a", $App, "HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL=$($state.queueAfterSymbol)")
      }

      try {
        $null = Assert-EntitlementFloorBeforeCampaignRun `
          -FlyExe $FlyExe -App $App `
          -State $state -StatePath $StatePath `
          -MaxProviderPerRun $MaxProviderPerRun `
          -MaxCumulativeProvider $MaxCumulativeProvider
      } catch {
        $haltReason = "provider_entitlement_failure"
        Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
        break
      }

      $state.executionsCompleted = [int]$state.executionsCompleted + 1
      $state.providerReservedUncertain = [int]$state.providerReservedUncertain + $MaxProviderPerRun
      $state.pendingRun = $true
      $state.pendingProviderReservation = $MaxProviderPerRun
      $state.pendingExecutionRun = $run
      $state.pendingExecutionMachineId = $null
      Save-CatchupCampaignStateFile -StatePath $StatePath -State $state

      try {
        $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("scale", "count", "1", "--process-group", "backfill", "-a", $App, "--yes")
      } catch {
        $haltReason = "scale_up_failed"
        Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
        break
      }
      if ($ScaleSettleSeconds -gt 0) { Start-Sleep -Seconds $ScaleSettleSeconds }
      $machines = @(Get-FlyMachines -FlyExe $FlyExe -App $App)
      if ($machines.Count -lt 1) {
        $haltReason = "scale_up_failed"
        Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
        break
      }
      $machineId = $machines[0].id
      $state.pendingExecutionMachineId = $machineId
      Save-CatchupCampaignStateFile -StatePath $StatePath -State $state

      $started = Get-Date
      $deadline = $started.AddMinutes($MaxWaitMinutes)
      $logsTail = ""
      $outcomeReady = $false

      while ((Get-Date) -lt $deadline) {
        if ($PollSeconds -gt 0) { Start-Sleep -Seconds $PollSeconds } else { break }
        $list = @(Get-FlyMachines -FlyExe $FlyExe -App $App)
        $logsTail = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
        $workerExitConfirmed = Test-WorkerExitConfirmed -LogsTail $logsTail -MachineId $machineId -MachinesPresent $list.Count
        if ($workerExitConfirmed) {
          # Prompt termination (Reliability V2): once the worker process has exited there
          # is nothing more to wait for. Settle once so trailing log lines arrive, refetch,
          # and reconcile, whether or not an authoritative terminal was emitted.
          if ($LogSettleSeconds -gt 0) { Start-Sleep -Seconds $LogSettleSeconds }
          $logsTail = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
          $outcomeReady = $true
          break
        }
      }

      if (-not $outcomeReady -and $MaxWaitMinutes -le 0) {
        $list = @(Get-FlyMachines -FlyExe $FlyExe -App $App)
        $logsTail = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("logs", "-a", $App, "--no-tail")
        $workerExitConfirmed = Test-WorkerExitConfirmed -LogsTail $logsTail -MachineId $machineId -MachinesPresent $list.Count
        if ($workerExitConfirmed) {
          $outcomeReady = $true
        }
      }
      $waitSeconds = [int]((Get-Date) - $started).TotalSeconds

      $events = Get-LatestRunEvents -MachineId $machineId
      $terminal = $events | Where-Object { $_.event -in @('catch_up_partial_stop','rollout_complete') } | Select-Object -Last 1
      $queueState = $events | Where-Object { $_.event -eq 'catch_up_queue_state' } | Select-Object -Last 1
      $failureEvent = $events | Where-Object { $_.event -eq 'catch_up_failed' } | Select-Object -Last 1

      $machinesPresent = @(
        @(Get-FlyMachines -FlyExe $FlyExe -App $App)
      ).Count
      $workerExitConfirmed = Test-WorkerExitConfirmed -LogsTail $logsTail -MachineId $machineId -MachinesPresent $machinesPresent

      $exitCode = $null
      if ($logsTail -match "$machineId.*exited normally with code: (\d+)") {
        $exitCode = [int]$Matches[1]
      } elseif ($logsTail -match "$machineId.*historical backfill failed") {
        $exitCode = 1
      }

      if ($state.lastReconciledExecutionRun -eq $run) {
        throw "duplicate reconciliation attempted for run $run"
      }

      $reconciled = Resolve-CatchUpMachineRunOutcome `
        -WorkerExitConfirmed $workerExitConfirmed `
        -ExitCode $exitCode `
        -Terminal $terminal `
        -QueueState $queueState `
        -ExecutionRun $run `
        -PendingExecutionRun $state.pendingExecutionRun `
        -MachinesPresent $machinesPresent `
        -Failure $failureEvent

      $failureRecord = $null
      if ($reconciled.failure) {
        $failureRecord = ConvertTo-CatchupFailureRecord -Failure $reconciled.failure -ExecutionRun $run -MachineId $machineId -ExitCode $exitCode
      }
      Set-CatchupStateField -State $state -Name "pendingExecutionFailure" -Value $failureRecord

      $terminal = $reconciled.terminal
      $queueState = $reconciled.queueState
      $runProvider = $reconciled.runProvider
      $providerReliable = [bool]$reconciled.providerReliable
      if ($reconciled.haltReason) {
        $haltReason = [string]$reconciled.haltReason
      }

      Ensure-FlyScaleZero -FlyExe $FlyExe -App $App -SettleSeconds $ScaleZeroSettleSeconds

      $reserved = [int]$state.pendingProviderReservation
      if ($reserved -lt 1) { $reserved = $MaxProviderPerRun }

      if ([bool]$reconciled.reconciliationComplete) {
        $state.pendingRun = $false
        $state.pendingProviderReservation = 0
        $state.pendingExecutionRun = $null
        $state.pendingExecutionMachineId = $null
        $state.lastReconciledExecutionRun = $run
        $state.providerReservedUncertain = [int]$state.providerReservedUncertain - $reserved
        if ($providerReliable) {
          $state.providerUsed = [int]$state.providerUsed + [int]$runProvider
        } else {
          $state.providerReservedUncertain = [int]$state.providerReservedUncertain + $reserved
        }

        if ($queueState -and $queueState.queueAfterSymbol) {
          $state.queueAfterSymbol = [string]$queueState.queueAfterSymbol
          Ensure-FlyScaleZero -FlyExe $FlyExe -App $App -SettleSeconds $ScaleZeroSettleSeconds
          $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("secrets", "set", "-a", $App, "HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL=$($state.queueAfterSymbol)")
        } elseif ($terminal -and $terminal.queueAfterSymbol) {
          $state.queueAfterSymbol = [string]$terminal.queueAfterSymbol
        }
      } else {
        $state.pendingRun = $true
        $state.providerReservedUncertain = [int]$state.providerReservedUncertain
      }

      $resolvedAny = $false
      if ($reconciled.reconciliationComplete -and $terminal -and [int]$terminal.symbolsResolved -gt 0) { $resolvedAny = $true }
      if ($reconciled.reconciliationComplete -and $terminal -and [int]$terminal.batchesRun -gt 0) { $resolvedAny = $true }
      $fingerprint = $null
      if ($reconciled.reconciliationComplete -and $terminal -and $terminal.emptyWindowFingerprint) {
        $fingerprint = [string]$terminal.emptyWindowFingerprint
      } elseif ($reconciled.reconciliationComplete -and $terminal -and $terminal.stopReason -in @('unresolvable_queue_window','queue_cycle_exhausted') -and $terminal.unresolvedDeferred) {
        $kindParts = @()
        foreach ($p in $terminal.unresolvedDeferred.PSObject.Properties) {
          $kindParts += "$($p.Name):$($p.Value)"
        }
        $kindKey = ($kindParts | Sort-Object) -join ","
        $fingerprint = "$($state.queueAfterSymbol)|$($terminal.symbolsAttempted)|$($terminal.eligibleSymbolsRemaining)|$kindKey"
      }
      if ($resolvedAny -or -not $fingerprint) {
        $state.lastEmptyWindowFingerprint = $null
        $state.consecutiveIdenticalEmptyRuns = 0
      } elseif ($fingerprint -eq $state.lastEmptyWindowFingerprint) {
        $state.consecutiveIdenticalEmptyRuns = [int]$state.consecutiveIdenticalEmptyRuns + 1
      } else {
        $state.lastEmptyWindowFingerprint = $fingerprint
        $state.consecutiveIdenticalEmptyRuns = 1
      }

      $runHaltReason = $haltReason
      if (-not ($runHaltReason -in $Script:CatchupReconciliationRequiredHaltReasons)) {
        if ($null -ne $exitCode -and $exitCode -ne 0) {
          $runHaltReason = "worker_exit_$exitCode"
        } elseif ([bool]$reconciled.reconciliationComplete -and $terminal) {
          if ($terminal.event -eq 'rollout_complete') {
            $runHaltReason = "queue_exhausted"
          } elseif ([int]$terminal.eligibleSymbolsRemaining -eq 0) {
            $runHaltReason = "queue_exhausted"
          } elseif ([int]$state.consecutiveIdenticalEmptyRuns -ge $StuckEmptyRunLimit) {
            $runHaltReason = "stuck_queue_cursor"
          } elseif ($terminal.stopReason -eq 'queue_cycle_exhausted') {
            $runHaltReason = "queue_cycle_exhausted"
          } elseif ($terminal.stopReason -in @('no_progress','job_paused','provider_request_limit','provider_rate_limited','provider_transient','provider_entitlement_failure','provider_invalid_response')) {
            $runHaltReason = [string]$terminal.stopReason
          }
        }
      }
      $haltReason = $runHaltReason

      Commit-CampaignRunState -State $state -StatePath $StatePath -HaltReason $haltReason

      $record = @{
        run = $run
        machineId = $machineId
        exitCode = $exitCode
        workerExitConfirmed = $workerExitConfirmed
        runProvider = $runProvider
        providerReliable = $providerReliable
        reconciliationComplete = [bool]$reconciled.reconciliationComplete
        haltReason = $haltReason
        waitSeconds = $waitSeconds
        providerBudget = [int]$state.providerUsed + [int]$state.providerReservedUncertain
        terminal = $terminal
        failure = $failureRecord
        emptyWindowFingerprint = $fingerprint
        consecutiveIdenticalEmptyRuns = [int]$state.consecutiveIdenticalEmptyRuns
      }
      Add-Content -Path $LogOut -Value ($record | ConvertTo-Json -Compress -Depth 8)

      if ($haltReason -in $Script:CatchupReconciliationRequiredHaltReasons) {
        throw "machine $machineId requires reconciliation: $haltReason"
      }
      if ($null -ne $exitCode -and $exitCode -ne 0) {
        break
      }
      if ($haltReason -in @(
        "queue_exhausted",
        "stuck_queue_cursor",
        "queue_cycle_exhausted",
        "no_progress",
        "job_paused",
        "provider_request_limit",
        "provider_rate_limited",
        "provider_transient",
        "provider_entitlement_failure",
        "provider_invalid_response"
      )) {
        break
      }
    }
  }
}
catch {
  $runError = $_
  if ($state) {
    if ($state.pendingRun -eq $true -and -not $haltReason) {
      $haltReason = "pending_execution_unreconciled"
    }
    if ($haltReason) {
      Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
    } elseif ($state.pendingRun -eq $true) {
      Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason "pending_execution_unreconciled"
    }
  }
}
finally {
  if ($ownsCampaign -and $executionStarted) {
    try {
      Ensure-FlyScaleZero -FlyExe $FlyExe -App $App -SettleSeconds $ScaleZeroSettleSeconds
    } catch {
      $cleanupFailed = $true
      $cleanupError = "scale-down cleanup failed: $($_.Exception.Message)"
      if ($state) {
        $haltReason = if ($haltReason) { $haltReason } else { "scale_up_failed" }
        Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
      }
    }
    try {
      Restore-FlyPreflightGuard -FlyExe $FlyExe -App $App
    } catch {
      $cleanupFailed = $true
      if ($cleanupError) { $cleanupError = "$cleanupError; $($_.Exception.Message)" }
      else { $cleanupError = "preflight restoration failed: $($_.Exception.Message)" }
      if ($state) {
        $haltReason = if ($haltReason) { $haltReason } else { "pending_execution_unreconciled" }
        Commit-CampaignHaltState -State $state -StatePath $StatePath -HaltReason $haltReason
      }
    }
  }
  if ($ownsLock) {
    try {
      Release-CatchupLock -LockPath $LockPath -OwnerId $LockOwnerId
    } catch {
      $cleanupFailed = $true
      if ($cleanupError) { $cleanupError = "$cleanupError; $($_.Exception.Message)" }
      else { $cleanupError = "lock release failed: $($_.Exception.Message)" }
    }
  }
}

if ($null -eq $state -and (Test-Path -LiteralPath $StatePath)) {
  try { $state = Import-CatchupCampaignStateWithDefaults -StatePath $StatePath } catch {}
}

$summary = @{
  event = "campaign_summary"
  haltReason = $haltReason
  state = $state
  lastEligibleRemaining = if ($terminal) { $terminal.eligibleSymbolsRemaining } else { $null }
  cleanupFailed = $cleanupFailed
  cleanupError = $cleanupError
} | ConvertTo-Json -Compress -Depth 8
Add-Content -Path $LogOut -Value $summary
Write-Output $summary
if ($cleanupFailed) {
  [Console]::Error.WriteLine("CLEANUP FAILED: $cleanupError")
  exit 3
}
if ($EntitlementGateOnly -and $skipExecution -and -not $haltReason) { exit 0 }
if ($skipExecution -and $haltReason -eq "pending_execution_unreconciled") { exit 5 }
if ($skipExecution) { exit 4 }
if ($haltReason -in ($Script:CatchupReconciliationRequiredHaltReasons + @("pending_execution_unreconciled"))) { exit 2 }
if ($haltReason -match '^worker_exit_') { exit 1 }
if ($haltReason -eq "scale_up_failed") { exit 1 }
if ($runError) { throw $runError }