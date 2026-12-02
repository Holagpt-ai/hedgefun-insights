# Owner: clear a persistent campaign halt (Reliability V2).
# Dry run unless -Apply. Refuses while an execution or entitlement probe reservation is
# still pending, so a failed execution must be retired first
# (Resolve-CatchupFailedExecution.ps1). Clearing the halt does not start a run.
param(
  [Parameter(Mandatory = $true)][string]$StatePath,
  [Parameter(Mandatory = $true)][string]$ExpectedHaltReason,
  [Parameter(Mandatory = $true)][string]$Reason,
  [switch]$ResetStuckCounter,
  [string]$LockPath = "",
  [switch]$Apply
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "catchup-ops.ps1")

$mutate = {
  param($s)
  if ($s.campaignHalted -ne $true) { throw "campaign is not halted" }
  if ([string]$s.haltReason -ne $ExpectedHaltReason) {
    throw "haltReason is $($s.haltReason), not -ExpectedHaltReason $ExpectedHaltReason"
  }
  if ($s.pendingRun -eq $true) { throw "pending execution must be retired before the halt is cleared" }
  $probePending = Get-CatchupStateField -State $s -Name "entitlementProbeReservationPending"
  if ($probePending -and [int]$probePending -gt 0) {
    throw "entitlement probe reservation pending ($probePending) must be reconciled before the halt is cleared"
  }
  $s.campaignHalted = $false
  $s.haltReason = $null
  $s.haltedAt = $null
  if ($ResetStuckCounter) {
    $s.consecutiveIdenticalEmptyRuns = 0
    $s.lastEmptyWindowFingerprint = $null
  }
}

$details = [ordered]@{ clearedHaltReason = $ExpectedHaltReason; reason = $Reason; resetStuckCounter = [bool]$ResetStuckCounter }
$result = Invoke-CatchupOwnerStateChange -StatePath $StatePath -LockPath $LockPath `
  -JournalEvent "halt_cleared" -JournalDetails $details -Mutate $mutate -Apply:$Apply
Write-Output ($result | ConvertTo-Json -Compress -Depth 8)
