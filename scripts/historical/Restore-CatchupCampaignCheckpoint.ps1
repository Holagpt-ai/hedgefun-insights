# Owner: restore a campaign checkpoint from a hash-verified backup (Reliability V2).
# Dry run unless -Apply. The checkpoint being replaced is kept as a retained backup and the
# restore is journaled. Restoring a checkpoint whose execution or provider counters are
# behind the journal tip (the Dec 1 / Dec 2 16-BKH revert class) requires
# -AllowCounterRegression. Never touches Fly or Supabase.
param(
  [Parameter(Mandatory = $true)][string]$StatePath,
  [Parameter(Mandatory = $true)][string]$BackupPath,
  [Parameter(Mandatory = $true)][string]$ExpectedSha256,
  [Parameter(Mandatory = $true)][string]$Reason,
  [string]$LockPath = "",
  [switch]$AllowCounterRegression,
  [switch]$Apply
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "catchup-ops.ps1")

$StatePath = Get-CatchupFullPath -Path $StatePath
Assert-CatchupPathOutsideWorktree -Path $StatePath -Label "campaign state"
if (-not $LockPath) { $LockPath = Get-CatchupDefaultLockPath -StatePath $StatePath }
if (-not (Test-Path -LiteralPath $BackupPath)) { throw "missing backup checkpoint: $BackupPath" }
$backupSha = Get-CatchupFileSha256 -Path $BackupPath
if ($backupSha -ne $ExpectedSha256.ToLowerInvariant()) {
  throw "backup sha256 $backupSha does not match expected $ExpectedSha256"
}
$utf8 = New-Object System.Text.UTF8Encoding $false
$backupRaw = [System.IO.File]::ReadAllText((Get-CatchupFullPath -Path $BackupPath), $utf8)
try {
  $backup = $backupRaw | ConvertFrom-Json
} catch {
  throw "backup checkpoint is not valid JSON: $BackupPath"
}

$ownerId = "owner-" + [guid]::NewGuid().ToString("N")
if (-not (Acquire-CatchupLock -LockPath $LockPath -OwnerId $ownerId)) {
  throw "campaign lock exists: $LockPath"
}
try {
  $current = $null
  if (Test-Path -LiteralPath $StatePath) {
    try { $current = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json } catch { $current = $null }
  }
  if ($current -and $current.campaignId -and $backup.campaignId -ne $current.campaignId) {
    throw "backup campaignId $($backup.campaignId) does not match current $($current.campaignId)"
  }
  $tip = Get-CatchupLastJournalEntry -StatePath $StatePath
  $regressions = @()
  if ($tip) {
    if ([int]$backup.executionsCompleted -lt [int]$tip.executionsCompleted) {
      $regressions += "executionsCompleted $($backup.executionsCompleted) < journal $($tip.executionsCompleted)"
    }
    $backupExposure = [int]$backup.providerUsed + [int]$backup.providerReservedUncertain
    $tipExposure = [int]$tip.providerUsed + [int]$tip.providerReservedUncertain
    if ($backupExposure -lt $tipExposure) {
      $regressions += "providerUsed+providerReservedUncertain $backupExposure < journal $tipExposure"
    }
  }
  if ($regressions.Count -gt 0 -and -not $AllowCounterRegression) {
    throw ("restore would regress campaign counters (" + ($regressions -join "; ") + "); pass -AllowCounterRegression only with owner evidence")
  }

  $summary = [ordered]@{
    event = "campaign_checkpoint_restore"
    mode = if ($Apply) { "apply" } else { "dry_run" }
    statePath = $StatePath
    backupPath = (Get-CatchupFullPath -Path $BackupPath)
    backupSha256 = $backupSha
    regressions = $regressions
    changes = @(Get-CatchupCheckpointDifferences -Before $current -After $backup)
  }
  if ($Apply) {
    $details = [ordered]@{
      reason = $Reason
      backupPath = (Get-CatchupFullPath -Path $BackupPath)
      backupSha256 = $backupSha
      replacedSha256 = if (Test-Path -LiteralPath $StatePath) { Get-CatchupFileSha256 -Path $StatePath } else { $null }
      counterRegressionAllowed = [bool]($regressions.Count -gt 0)
    }
    $summary.stateSha256 = Write-CatchupCheckpointBytes -StatePath $StatePath -Payload $backupRaw -State $backup `
      -JournalEvent "restored" -JournalDetails $details
  }
} finally {
  Release-CatchupLock -LockPath $LockPath -OwnerId $ownerId
}

Write-Output ($summary | ConvertTo-Json -Compress -Depth 8)
