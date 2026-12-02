# Owner: retire a failed or unreconciled catch-up execution (Reliability V2).
# Dry run unless -Apply. Runs under the shared campaign lock against the journaled
# checkpoint. Never touches Fly, Supabase, the queue cursor or executionsCompleted, and
# never clears the campaign halt (use Clear-CatchupCampaignHalt.ps1 separately).
#
#   -Mode Evidence      Measured provider usage is proven (e.g. Lovable Cloud bridge logs).
#                       providerUsed += measured; the pending reservation is released;
#                       lastReconciledExecutionRun = ExecutionRun.
#   -Mode Conservative  Usage is unproven. The full reservation stays in
#                       providerReservedUncertain; providerUsed and
#                       lastReconciledExecutionRun do not change.
#
# Both modes clear the pending-execution fields and append to retiredExecutions.
param(
  [Parameter(Mandatory = $true)][string]$StatePath,
  [Parameter(Mandatory = $true)][ValidateSet("Evidence", "Conservative")][string]$Mode,
  [Parameter(Mandatory = $true)][int]$ExecutionRun,
  [Parameter(Mandatory = $true)][string]$MachineId,
  [Parameter(Mandatory = $true)][string]$EvidenceRef,
  [int]$MeasuredProviderRequests = -1,
  [string]$LockPath = "",
  [switch]$Apply
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "catchup-ops.ps1")
. (Join-Path $PSScriptRoot "catchup-campaign-execution.ps1")

if ($Mode -eq "Evidence" -and $MeasuredProviderRequests -lt 0) {
  throw "-Mode Evidence requires -MeasuredProviderRequests (a non-negative measured count)"
}
if ($Mode -eq "Conservative" -and $MeasuredProviderRequests -ge 0) {
  throw "-Mode Conservative does not take -MeasuredProviderRequests"
}

$mutate = {
  param($s)
  if ($s.pendingRun -ne $true) { throw "no pending execution to resolve (pendingRun is not true)" }
  if ($null -eq $s.pendingExecutionRun -or [int]$s.pendingExecutionRun -ne $ExecutionRun) {
    throw "pendingExecutionRun $($s.pendingExecutionRun) does not match -ExecutionRun $ExecutionRun"
  }
  if ([string]$s.pendingExecutionMachineId -ne $MachineId) {
    throw "pendingExecutionMachineId $($s.pendingExecutionMachineId) does not match -MachineId $MachineId"
  }
  if ($s.campaignHalted -ne $true) { throw "campaign must be halted before an execution is retired" }
  if ($null -ne $s.lastReconciledExecutionRun -and [int]$s.lastReconciledExecutionRun -eq $ExecutionRun) {
    throw "execution $ExecutionRun is already reconciled"
  }
  if ([int]$s.executionsCompleted -lt $ExecutionRun) {
    throw "executionsCompleted $($s.executionsCompleted) is below execution $ExecutionRun; checkpoint is inconsistent"
  }
  $reservation = [int]$s.pendingProviderReservation
  if ($reservation -lt 1) { throw "pendingProviderReservation must be positive (got $reservation)" }
  if ([int]$s.providerReservedUncertain -lt $reservation) {
    throw "providerReservedUncertain $($s.providerReservedUncertain) is below the pending reservation $reservation"
  }
  $failure = Get-CatchupStateField -State $s -Name "pendingExecutionFailure"

  if ($Mode -eq "Evidence") {
    if ($MeasuredProviderRequests -gt $reservation) {
      throw "measured provider requests $MeasuredProviderRequests exceed the pending reservation $reservation"
    }
    if ($failure) {
      if ($failure.writeOperationsAttempted -eq $true) {
        throw "recorded worker failure attempted write operations; use -Mode Conservative or reconcile the writes first"
      }
      if ($failure.providerReliable -eq $true -and [int]$failure.measuredProviderRequests -ne $MeasuredProviderRequests) {
        throw "measured provider requests $MeasuredProviderRequests contradict the worker's catch_up_failed counters ($($failure.measuredProviderRequests))"
      }
    }
    $s.providerReservedUncertain = [int]$s.providerReservedUncertain - $reservation
    $s.providerUsed = [int]$s.providerUsed + $MeasuredProviderRequests
    $s.lastReconciledExecutionRun = $ExecutionRun
  }

  $retired = [ordered]@{
    executionRun = $ExecutionRun
    machineId = $MachineId
    mode = $Mode.ToLowerInvariant()
    measuredProviderRequests = if ($Mode -eq "Evidence") { $MeasuredProviderRequests } else { $null }
    reservation = $reservation
    reservationRetainedAsUncertain = ($Mode -eq "Conservative")
    evidenceRef = $EvidenceRef
    haltReasonAtRetirement = $s.haltReason
    failure = $failure
    retiredAt = [DateTime]::UtcNow.ToString("o")
  }
  $existing = @()
  $prior = Get-CatchupStateField -State $s -Name "retiredExecutions"
  if ($prior) { $existing = @($prior) }
  foreach ($r in $existing) {
    if ([int]$r.executionRun -eq $ExecutionRun) { throw "execution $ExecutionRun is already retired" }
  }
  Set-CatchupStateField -State $s -Name "retiredExecutions" -Value @($existing + [pscustomobject]$retired)

  $s.pendingRun = $false
  $s.pendingProviderReservation = 0
  $s.pendingExecutionRun = $null
  $s.pendingExecutionMachineId = $null
  Set-CatchupStateField -State $s -Name "pendingExecutionFailure" -Value $null
}

$details = [ordered]@{
  mode = $Mode.ToLowerInvariant()
  executionRun = $ExecutionRun
  machineId = $MachineId
  measuredProviderRequests = if ($Mode -eq "Evidence") { $MeasuredProviderRequests } else { $null }
  evidenceRef = $EvidenceRef
}
$result = Invoke-CatchupOwnerStateChange -StatePath $StatePath -LockPath $LockPath `
  -JournalEvent "execution_retired" -JournalDetails $details -Mutate $mutate -Apply:$Apply
Write-Output ($result | ConvertTo-Json -Compress -Depth 8)
