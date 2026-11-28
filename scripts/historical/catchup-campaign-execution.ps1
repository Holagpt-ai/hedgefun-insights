# Campaign halt persistence and worker terminal evidence reconciliation (dot-sourced).

$Script:CatchupPersistentHaltReasons = @(
  "stuck_queue_cursor",
  "queue_cycle_exhausted",
  "queue_exhausted",
  "incomplete_terminal_evidence",
  "unknown_machine_outcome",
  "contradictory_terminal_evidence",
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

function Test-CampaignStuckCursorThreshold {
  param(
    [Parameter(Mandatory = $true)]$State,
    [int]$StuckEmptyRunLimit = 2
  )
  return [int]$State.consecutiveIdenticalEmptyRuns -ge $StuckEmptyRunLimit
}

function Get-ProviderTotalFromTerminal($Provider) {
  if (-not $Provider) { return $null }
  return [int]$Provider.dailyRequests + [int]$Provider.referenceRequests + [int]$Provider.nextPages
}

function Resolve-CatchUpMachineRunOutcome {
  param(
    [Parameter(Mandatory = $true)][bool]$OutcomeKnown,
    [AllowNull()]$ExitCode,
    $Terminal,
    $QueueState
  )

  $runProvider = Get-ProviderTotalFromTerminal $Terminal.provider
  $providerReliable = $false

  if (-not $OutcomeKnown -and $null -eq $ExitCode) {
    return @{
      haltReason = "unknown_machine_outcome"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
    }
  }

  if ($OutcomeKnown -and -not $Terminal) {
    return @{
      haltReason = "incomplete_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
    }
  }

  if ($null -ne $ExitCode -and [int]$ExitCode -ne 0 -and $Terminal) {
    return @{
      haltReason = "contradictory_terminal_evidence"
      terminal = $Terminal
      queueState = $QueueState
      runProvider = $runProvider
      providerReliable = $false
    }
  }

  if ($Terminal -and $null -ne $runProvider -and [int]$runProvider -gt 0) {
    $providerReliable = $true
  }

  return @{
    haltReason = $null
    terminal = $Terminal
    queueState = $QueueState
    runProvider = $runProvider
    providerReliable = $providerReliable
  }
}