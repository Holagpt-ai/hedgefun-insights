# Owner: seed the external campaign store from a hash-verified checkpoint (Reliability V2).
# Dry run unless -Apply. Copies the source bytes unchanged and writes the journal genesis
# entry. Refuses an existing target state or journal. Never touches Fly or Supabase.
param(
  [Parameter(Mandatory = $true)][string]$SourcePath,
  [Parameter(Mandatory = $true)][string]$ExpectedSha256,
  [Parameter(Mandatory = $true)][string]$StatePath,
  [string]$LockPath = "",
  [string]$Reason = "external_store_import",
  [switch]$Apply
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "catchup-ops.ps1")

$StatePath = Get-CatchupFullPath -Path $StatePath
Assert-CatchupPathOutsideWorktree -Path $StatePath -Label "campaign state"
if (-not $LockPath) { $LockPath = Get-CatchupDefaultLockPath -StatePath $StatePath }
Assert-CatchupPathOutsideWorktree -Path $LockPath -Label "campaign lock"

if (-not (Test-Path -LiteralPath $SourcePath)) { throw "missing source checkpoint: $SourcePath" }
$sourceSha = Get-CatchupFileSha256 -Path $SourcePath
if ($sourceSha -ne $ExpectedSha256.ToLowerInvariant()) {
  throw "source checkpoint sha256 $sourceSha does not match expected $ExpectedSha256"
}
try {
  $source = Get-Content -LiteralPath $SourcePath -Raw | ConvertFrom-Json
} catch {
  throw "source checkpoint is not valid JSON: $SourcePath"
}
if (-not $source.campaignId) { throw "source checkpoint has no campaignId" }
if (Test-Path -LiteralPath $StatePath) { throw "target campaign state already exists: $StatePath" }
if (Test-Path -LiteralPath (Get-CatchupJournalPath -StatePath $StatePath)) {
  throw "target campaign journal already exists: $(Get-CatchupJournalPath -StatePath $StatePath)"
}

$details = [ordered]@{ sourcePath = (Get-CatchupFullPath -Path $SourcePath); sourceSha256 = $sourceSha; reason = $Reason }
$summary = [ordered]@{
  event = "campaign_store_import"
  mode = if ($Apply) { "apply" } else { "dry_run" }
  statePath = $StatePath
  lockPath = $LockPath
  journalPath = Get-CatchupJournalPath -StatePath $StatePath
  campaignId = $source.campaignId
  executionsCompleted = $source.executionsCompleted
  lastReconciledExecutionRun = $source.lastReconciledExecutionRun
  providerUsed = $source.providerUsed
  providerReservedUncertain = $source.providerReservedUncertain
  pendingRun = $source.pendingRun
  pendingExecutionRun = $source.pendingExecutionRun
  campaignHalted = $source.campaignHalted
  haltReason = $source.haltReason
  sourceSha256 = $sourceSha
}

if ($Apply) {
  $ownerId = "owner-" + [guid]::NewGuid().ToString("N")
  if (-not (Acquire-CatchupLock -LockPath $LockPath -OwnerId $ownerId)) {
    throw "campaign lock exists: $LockPath"
  }
  try {
    if (Test-Path -LiteralPath $StatePath) { throw "target campaign state already exists: $StatePath" }
    [System.IO.File]::Copy((Get-CatchupFullPath -Path $SourcePath), $StatePath, $false)
    # Verified backups are kept read-only; File.Copy carries that attribute over, which
    # would make every later save fail. Attributes are not part of the hashed bytes.
    $copied = Get-Item -LiteralPath $StatePath
    if ($copied.Attributes -band [System.IO.FileAttributes]::ReadOnly) {
      $copied.Attributes = $copied.Attributes -bxor [System.IO.FileAttributes]::ReadOnly
    }
    $written = Get-CatchupFileSha256 -Path $StatePath
    if ($written -ne $sourceSha) { throw "copied checkpoint sha256 $written does not match source $sourceSha" }
    $null = Add-CatchupJournalEntry -StatePath $StatePath -Event "imported" -StateSha256 $written `
      -State $source -BackupPath $null -Details $details
  } finally {
    Release-CatchupLock -LockPath $LockPath -OwnerId $ownerId
  }
  $summary.stateSha256 = Get-CatchupFileSha256 -Path $StatePath
}

Write-Output ($summary | ConvertTo-Json -Compress -Depth 6)
