# Campaign halt persistence and worker terminal evidence reconciliation (dot-sourced).

$Script:CatchupPersistentHaltReasons = @(
  "stuck_queue_cursor",
  "queue_cycle_exhausted",
  "queue_exhausted",
  "incomplete_terminal_evidence",
  "unknown_machine_outcome",
  "contradictory_terminal_evidence",
  "pending_execution_unreconciled",
  "campaign_provider_budget",
  "scale_up_failed",
  "no_progress",
  "job_paused",
  "provider_request_limit",
  "provider_rate_limited",
  "provider_transient",
  "provider_entitlement_failure",
  "provider_invalid_response",
  "unresolvable_queue_window"
)

function Test-CampaignHaltedState {
  param([Parameter(Mandatory = $true)]$State)
  return ($State.campaignHalted -eq $true)
}

function Test-CatchupHaltReasonPersistent {
  param([AllowNull()][string]$HaltReason)
  if (-not $HaltReason) { return $false }
  if ($HaltReason -in $Script:CatchupPersistentHaltReasons) { return $true }
  if ($HaltReason -match "^worker_exit_") { return $true }
  return $false
}

function Sync-CampaignPersistentHalt {
  param(
    [Parameter(Mandatory = $true)]$State,
    [AllowNull()][string]$HaltReason
  )
  if (-not (Test-CatchupHaltReasonPersistent -HaltReason $HaltReason)) { return }
  $State.campaignHalted = $true
  $State.haltReason = $HaltReason
  if (-not $State.haltedAt) {
    $State.haltedAt = [DateTime]::UtcNow.ToString("o")
  }
}

function Commit-CampaignHaltState {
  param(
    [Parameter(Mandatory = $true)]$State,
    [Parameter(Mandatory = $true)][string]$StatePath,
    [AllowNull()][string]$HaltReason
  )
  if ($HaltReason) {
    Sync-CampaignPersistentHalt -State $State -HaltReason $HaltReason
  }
  Save-CatchupCampaignStateFile -StatePath $StatePath -State $State
}

function Commit-CampaignRunState {
  param(
    [Parameter(Mandatory = $true)]$State,
    [Parameter(Mandatory = $true)][string]$StatePath,
    [AllowNull()][string]$HaltReason,
    [scriptblock]$BeforeSave
  )
  if ($BeforeSave) {
    & $BeforeSave $State
  }
  if ($HaltReason) {
    Sync-CampaignPersistentHalt -State $State -HaltReason $HaltReason
  }
  Save-CatchupCampaignStateFile -StatePath $StatePath -State $State
}

function Test-CampaignStuckCursorThreshold {
  param(
    [Parameter(Mandatory = $true)]$State,
    [int]$StuckEmptyRunLimit = 2
  )
  return [int]$State.consecutiveIdenticalEmptyRuns -ge $StuckEmptyRunLimit
}

function Test-CampaignPendingExecutionBlocked {
  param([Parameter(Mandatory = $true)]$State)
  if ($State.pendingRun -ne $true) { return $false }
  return $true
}

function Test-WorkerExitConfirmed {
  param(
    [Parameter(Mandatory = $true)][string]$LogsTail,
    [Parameter(Mandatory = $true)][string]$MachineId,
    [Parameter(Mandatory = $true)][int]$MachinesPresent
  )
  if ($LogsTail -match "$MachineId.*exited normally with code: (\d+)") { return $true }
  if ($LogsTail -match "$MachineId.*historical backfill failed") { return $true }
  if ($MachinesPresent -gt 0) { return $false }
  return $false
}

function Test-ProviderCounterInteger {
  param($Value)
  if ($null -eq $Value) { return $false }
  if ($Value -is [bool]) { return $false }
  if ($Value -is [string]) { return $false }
  if ($Value -is [int] -or $Value -is [long]) { return ($Value -ge 0) }
  return $false
}

function Test-AuthoritativeTerminalShape {
  param($Terminal)
  if (-not $Terminal) { return $false }
  if ($Terminal.event -notin @("catch_up_partial_stop", "rollout_complete")) { return $false }
  if ($Terminal.event -eq "catch_up_partial_stop") {
    if ($null -eq $Terminal.batchesRun) { return $false }
    if ($null -eq $Terminal.symbolsAttempted) { return $false }
    if ($null -eq $Terminal.eligibleSymbolsRemaining) { return $false }
  }
  return $true
}

function Test-QueueStateEvidence {
  param($QueueState, $Terminal)
  if (-not $QueueState) { return $false }
  if (-not $QueueState.queueAfterSymbol) { return $false }
  if ($Terminal -and $Terminal.queueAfterSymbol) {
    if ([string]$Terminal.queueAfterSymbol -ne [string]$QueueState.queueAfterSymbol) {
      return $false
    }
  }
  return $true
}

function Get-ValidatedProviderUsage {
  param($Provider)
  if (-not $Provider) {
    return @{
      providerReliable = $false
      runProvider = $null
      legitimateZero = $false
    }
  }
  $sum = [bigint]0
  foreach ($name in @("dailyRequests", "referenceRequests", "nextPages")) {
    if (-not (Test-ProviderCounterInteger -Value $Provider.$name)) {
      return @{
        providerReliable = $false
        runProvider = $null
        legitimateZero = $false
      }
    }
    $sum += [bigint]$Provider.$name
  }
  if ($sum -gt [bigint][int]::MaxValue) {
    return @{
      providerReliable = $false
      runProvider = $null
      legitimateZero = $false
    }
  }
  $total = [int]$sum
  return @{
    providerReliable = $true
    runProvider = $total
    legitimateZero = ($total -eq 0)
  }
}

function Resolve-CatchUpMachineRunOutcome {
  param(
    [Parameter(Mandatory = $true)][bool]$WorkerExitConfirmed,
    [AllowNull()]$ExitCode,
    $Terminal,
    $QueueState,
    [Parameter(Mandatory = $true)][int]$ExecutionRun,
    [AllowNull()]$PendingExecutionRun,
    [Parameter(Mandatory = $true)][int]$MachinesPresent = 0
  )

  if ($MachinesPresent -gt 0 -and $Terminal -and $null -eq $ExitCode) {
    return @{
      haltReason = "incomplete_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $null
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  $providerEval = Get-ValidatedProviderUsage -Provider $(if ($Terminal) { $Terminal.provider } else { $null })
  $runProvider = $providerEval.runProvider
  $providerReliable = [bool]$providerEval.providerReliable

  if ($PendingExecutionRun -and [int]$PendingExecutionRun -ne $ExecutionRun) {
    return @{
      haltReason = "contradictory_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  if (-not $WorkerExitConfirmed) {
    if ($Terminal) {
      return @{
        haltReason = "incomplete_terminal_evidence"
        terminal = $Terminal
        queueState = $QueueState
        runProvider = $runProvider
        providerReliable = $false
        reconciliationComplete = $false
      }
    }
    return @{
      haltReason = "unknown_machine_outcome"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  if (-not $Terminal) {
    return @{
      haltReason = "incomplete_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  if (-not (Test-AuthoritativeTerminalShape -Terminal $Terminal)) {
    return @{
      haltReason = "incomplete_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  if (-not (Test-QueueStateEvidence -QueueState $QueueState -Terminal $Terminal)) {
    return @{
      haltReason = "incomplete_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  if (-not $providerReliable) {
    return @{
      haltReason = "incomplete_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  if ($null -eq $ExitCode) {
    if ($Terminal.event -ne "rollout_complete") {
      return @{
        haltReason = "incomplete_terminal_evidence"
        terminal = $Terminal
        queueState = $QueueState
        runProvider = $runProvider
        providerReliable = $false
        reconciliationComplete = $false
      }
    }
  } elseif ([int]$ExitCode -ne 0) {
    return @{
      haltReason = "contradictory_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
      reconciliationComplete = $false
    }
  }

  return @{
    haltReason = $null
    terminal = $Terminal
    queueState = $QueueState
    runProvider = $runProvider
    providerReliable = $true
    reconciliationComplete = $true
  }
}