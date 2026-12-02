# External historical campaign-state store (Operational Reliability V2).
# Dot-sourced by catchup-ops.ps1. Not an entrypoint.
#
# Contract:
# - Campaign state, lock, run log, journal and backups live OUTSIDE any Git worktree
#   (default root: %LOCALAPPDATA%\Stocksist\historical-campaign\<campaignId>\).
# - Every save is atomic (temp file + File.Replace) and keeps the replaced checkpoint
#   in a retained backup directory.
# - Every save appends a journal entry with the SHA-256 of the bytes written.
# - A checkpoint whose bytes differ from the last journal entry is rejected as stale or
#   modified out of band. There is no automatic reset or repair; recovery is an explicit
#   owner command (Restore-CatchupCampaignCheckpoint.ps1).

$Script:CatchupBackupRetention = 200

function Get-CatchupDefaultStoreRoot {
  if (-not $env:LOCALAPPDATA) { throw "LOCALAPPDATA is not set; pass an explicit -StatePath outside any Git worktree" }
  return (Join-Path $env:LOCALAPPDATA "Stocksist\historical-campaign")
}

function Get-CatchupFullPath {
  param([Parameter(Mandatory = $true)][string]$Path)
  return [System.IO.Path]::GetFullPath($Path)
}

function Test-PathInsideGitWorktree {
  param([Parameter(Mandatory = $true)][string]$Path)
  $full = Get-CatchupFullPath -Path $Path
  $dir = if (Test-Path -LiteralPath $full -PathType Container) { $full } else { Split-Path -Parent $full }
  while ($dir) {
    if (Test-Path -LiteralPath (Join-Path $dir ".git")) { return $true }
    $parent = Split-Path -Parent $dir
    if (-not $parent -or $parent -eq $dir) { break }
    $dir = $parent
  }
  return $false
}

function Assert-CatchupPathOutsideWorktree {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Label
  )
  if (Test-PathInsideGitWorktree -Path $Path) {
    throw ("{0} must be outside any Git worktree (got {1}). Use the external campaign store, e.g. {2}\<campaignId>\" -f $Label, $Path, (Get-CatchupDefaultStoreRoot))
  }
}

function Get-CatchupStateBaseName {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  return [System.IO.Path]::GetFileNameWithoutExtension($StatePath)
}

function Get-CatchupStateDirectory {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $dir = Split-Path -Parent (Get-CatchupFullPath -Path $StatePath)
  if (-not $dir) { $dir = (Get-Location).Path }
  return $dir
}

function Get-CatchupJournalPath {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $base = Get-CatchupStateBaseName -StatePath $StatePath
  return (Join-Path (Get-CatchupStateDirectory -StatePath $StatePath) "$base.journal.jsonl")
}

function Get-CatchupBackupDirectory {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $base = Get-CatchupStateBaseName -StatePath $StatePath
  return (Join-Path (Get-CatchupStateDirectory -StatePath $StatePath) "$base.backups")
}

function Get-CatchupDefaultLockPath {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  return (Join-Path (Get-CatchupStateDirectory -StatePath $StatePath) ".historical-catchup.lock")
}

function Get-CatchupDefaultRunLogPath {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $base = Get-CatchupStateBaseName -StatePath $StatePath
  return (Join-Path (Get-CatchupStateDirectory -StatePath $StatePath) "$base.runs.jsonl")
}

function Get-CatchupFileSha256 {
  param([Parameter(Mandatory = $true)][string]$Path)
  return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}

function Get-CatchupJournalEntries {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $journal = Get-CatchupJournalPath -StatePath $StatePath
  if (-not (Test-Path -LiteralPath $journal)) { return @() }
  $entries = @()
  $lineNumber = 0
  foreach ($line in [System.IO.File]::ReadAllLines($journal)) {
    $lineNumber += 1
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    try {
      $entries += ($line | ConvertFrom-Json)
    } catch {
      throw "campaign journal is corrupt at line ${lineNumber}: $journal"
    }
  }
  return $entries
}

function Get-CatchupLastJournalEntry {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $entries = @(Get-CatchupJournalEntries -StatePath $StatePath)
  if ($entries.Count -eq 0) { return $null }
  return $entries[$entries.Count - 1]
}

function Get-CatchupStateField {
  param($State, [Parameter(Mandatory = $true)][string]$Name)
  if ($null -eq $State) { return $null }
  if ($State.PSObject.Properties.Name -contains $Name) { return $State.$Name }
  return $null
}

function Set-CatchupStateField {
  param(
    [Parameter(Mandatory = $true)]$State,
    [Parameter(Mandatory = $true)][string]$Name,
    [AllowNull()]$Value
  )
  if ($State.PSObject.Properties.Name -contains $Name) {
    $State.$Name = $Value
  } else {
    $State | Add-Member -NotePropertyName $Name -NotePropertyValue $Value
  }
}

function Add-CatchupJournalEntry {
  param(
    [Parameter(Mandatory = $true)][string]$StatePath,
    [Parameter(Mandatory = $true)][string]$Event,
    [Parameter(Mandatory = $true)][string]$StateSha256,
    [Parameter(Mandatory = $true)]$State,
    [AllowNull()][string]$BackupPath,
    [AllowNull()]$Details
  )
  $last = Get-CatchupLastJournalEntry -StatePath $StatePath
  $seq = if ($last -and $null -ne $last.seq) { [int64]$last.seq + 1 } else { [int64]1 }
  $entry = [ordered]@{
    seq = $seq
    at = [DateTime]::UtcNow.ToString("o")
    event = $Event
    stateSha256 = $StateSha256
    previousStateSha256 = if ($last) { [string]$last.stateSha256 } else { $null }
    backupPath = $BackupPath
    campaignId = Get-CatchupStateField -State $State -Name "campaignId"
    executionsCompleted = Get-CatchupStateField -State $State -Name "executionsCompleted"
    lastReconciledExecutionRun = Get-CatchupStateField -State $State -Name "lastReconciledExecutionRun"
    providerUsed = Get-CatchupStateField -State $State -Name "providerUsed"
    providerReservedUncertain = Get-CatchupStateField -State $State -Name "providerReservedUncertain"
    pendingRun = Get-CatchupStateField -State $State -Name "pendingRun"
    pendingExecutionRun = Get-CatchupStateField -State $State -Name "pendingExecutionRun"
    queueAfterSymbol = Get-CatchupStateField -State $State -Name "queueAfterSymbol"
    campaignHalted = Get-CatchupStateField -State $State -Name "campaignHalted"
    haltReason = Get-CatchupStateField -State $State -Name "haltReason"
    details = $Details
  }
  $line = ($entry | ConvertTo-Json -Compress -Depth 8)
  $utf8 = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::AppendAllText((Get-CatchupJournalPath -StatePath $StatePath), $line + "`n", $utf8)
  return $entry
}

function Assert-CatchupCheckpointCurrent {
  # Rejects a checkpoint that does not match the last journaled save (stale restore,
  # git checkout/restore/stash, manual edit). A state file without a journal is a
  # pre-V2 checkpoint and is accepted once; its first save starts the journal.
  param([Parameter(Mandatory = $true)][string]$StatePath)
  if (-not (Test-Path -LiteralPath $StatePath)) { return }
  $last = Get-CatchupLastJournalEntry -StatePath $StatePath
  if ($null -eq $last) { return }
  $sha = Get-CatchupFileSha256 -Path $StatePath
  if ($sha -eq [string]$last.stateSha256) { return }

  $detail = ""
  try {
    $onDisk = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    $diskRuns = Get-CatchupStateField -State $onDisk -Name "executionsCompleted"
    $diskUsed = Get-CatchupStateField -State $onDisk -Name "providerUsed"
    $diskCursor = Get-CatchupStateField -State $onDisk -Name "queueAfterSymbol"
    $detail = " (on disk: executionsCompleted=$diskRuns providerUsed=$diskUsed queueAfterSymbol=$diskCursor; journal seq $($last.seq): executionsCompleted=$($last.executionsCompleted) providerUsed=$($last.providerUsed) queueAfterSymbol=$($last.queueAfterSymbol))"
  } catch {
    $detail = " (on-disk checkpoint is not valid JSON)"
  }
  throw "stale_or_modified_checkpoint: $StatePath sha256 $sha does not match journal seq $($last.seq) sha256 $($last.stateSha256)$detail. No automatic reset; use Restore-CatchupCampaignCheckpoint.ps1 with an explicit backup."
}

function Remove-CatchupExpiredBackups {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $dir = Get-CatchupBackupDirectory -StatePath $StatePath
  if (-not (Test-Path -LiteralPath $dir)) { return }
  $files = @(Get-ChildItem -LiteralPath $dir -File -Filter "*.json" | Sort-Object Name -Descending)
  if ($files.Count -le $Script:CatchupBackupRetention) { return }
  foreach ($old in ($files | Select-Object -Skip $Script:CatchupBackupRetention)) {
    Remove-Item -LiteralPath $old.FullName -Force -ErrorAction SilentlyContinue
  }
}

function New-CatchupBackupPath {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  $dir = Get-CatchupBackupDirectory -StatePath $StatePath
  if (-not (Test-Path -LiteralPath $dir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
  $stamp = [DateTime]::UtcNow.ToString("yyyyMMddTHHmmssfffZ")
  $base = Get-CatchupStateBaseName -StatePath $StatePath
  return (Join-Path $dir ("{0}.{1}.{2}.json" -f $base, $stamp, [guid]::NewGuid().ToString("N").Substring(0, 8)))
}

function Write-CatchupCheckpointBytes {
  # Atomic replace that keeps the replaced checkpoint as a retained backup and journals
  # the new bytes. Callers are responsible for any currency assertion.
  param(
    [Parameter(Mandatory = $true)][string]$StatePath,
    [Parameter(Mandatory = $true)][string]$Payload,
    [Parameter(Mandatory = $true)]$State,
    [Parameter(Mandatory = $true)][string]$JournalEvent,
    [AllowNull()]$JournalDetails
  )
  $stateDir = Get-CatchupStateDirectory -StatePath $StatePath
  if (-not (Test-Path -LiteralPath $stateDir)) {
    New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
  }
  $tmpPath = Join-Path $stateDir (".campaign-state-" + [guid]::NewGuid().ToString("N") + ".tmp")
  $utf8 = New-Object System.Text.UTF8Encoding $false
  $backupPath = $null
  try {
    [System.IO.File]::WriteAllText($tmpPath, $Payload, $utf8)
    $verifyRaw = [System.IO.File]::ReadAllText($tmpPath, $utf8)
    if ([string]::IsNullOrWhiteSpace($verifyRaw)) {
      throw "campaign state temp write empty"
    }
    $null = $verifyRaw | ConvertFrom-Json
    $sha = Get-CatchupFileSha256 -Path $tmpPath
    if (Test-Path -LiteralPath $StatePath) {
      if ($env:CATCHUP_TEST_DIR) {
        $failReplace = Join-Path $stateDir "fail-state-replace"
        if (Test-Path -LiteralPath $failReplace) {
          Remove-Item -LiteralPath $failReplace -Force
          throw "simulated campaign state replace failure"
        }
      }
      $backupPath = New-CatchupBackupPath -StatePath $StatePath
      [System.IO.File]::Replace($tmpPath, $StatePath, $backupPath)
    } else {
      [System.IO.File]::Move($tmpPath, $StatePath)
    }
  } finally {
    if (Test-Path -LiteralPath $tmpPath) {
      Remove-Item -LiteralPath $tmpPath -Force -ErrorAction SilentlyContinue
    }
  }
  $null = Add-CatchupJournalEntry -StatePath $StatePath -Event $JournalEvent -StateSha256 $sha `
    -State $State -BackupPath $backupPath -Details $JournalDetails
  Remove-CatchupExpiredBackups -StatePath $StatePath
  return $sha
}

function ConvertTo-CatchupStatePayload {
  param([Parameter(Mandatory = $true)]$State)
  $json = $State | ConvertTo-Json -Depth 8
  if ([string]::IsNullOrWhiteSpace($json)) { throw "refusing to write empty campaign state payload" }
  try {
    $null = $json | ConvertFrom-Json
  } catch {
    throw "refusing to write invalid campaign state serialization"
  }
  return ($json + "`n")
}

function Get-CatchupCheckpointDifferences {
  param($Before, $After)
  $names = @()
  foreach ($obj in @($Before, $After)) {
    if ($null -ne $obj) { $names += @($obj.PSObject.Properties.Name) }
  }
  $diff = @()
  foreach ($name in ($names | Sort-Object -Unique)) {
    $a = Get-CatchupStateField -State $Before -Name $name
    $b = Get-CatchupStateField -State $After -Name $name
    $aJson = if ($null -eq $a) { "null" } else { $a | ConvertTo-Json -Compress -Depth 8 }
    $bJson = if ($null -eq $b) { "null" } else { $b | ConvertTo-Json -Compress -Depth 8 }
    if ($aJson -ne $bJson) {
      $diff += [pscustomobject]@{ field = $name; before = $aJson; after = $bJson }
    }
  }
  return $diff
}
