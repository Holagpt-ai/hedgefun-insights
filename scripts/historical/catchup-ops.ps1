# Shared lock, Fly invocation, and cleanup helpers for historical catch-up.
# Dot-source from operator scripts. Not a scheduled entrypoint.

. (Join-Path $PSScriptRoot "catchup-state-store.ps1")

function Get-CatchupLockOwner {
  param([Parameter(Mandatory = $true)][string]$LockPath)
  if (-not (Test-Path -LiteralPath $LockPath)) { return $null }
  try {
    $parsed = Get-Content -LiteralPath $LockPath -Raw | ConvertFrom-Json
    if ($parsed.ownerId) { return [string]$parsed.ownerId }
  } catch {
    return $null
  }
  return $null
}

function Acquire-CatchupLock {
  param(
    [Parameter(Mandatory = $true)][string]$LockPath,
    [Parameter(Mandatory = $true)][string]$OwnerId
  )
  Assert-CatchupPathOutsideWorktree -Path $LockPath -Label "campaign lock"
  $dir = Split-Path -Parent $LockPath
  if ($dir -and -not (Test-Path -LiteralPath $dir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
  # The lock lives beside the external campaign state, so every worktree contends for
  # the same file. Host and working directory identify the holder for operators.
  $payload = @{
    ownerId = $OwnerId
    pid = $PID
    host = [System.Environment]::MachineName
    cwd = (Get-Location).Path
    createdAt = [DateTime]::UtcNow.ToString("o")
  } | ConvertTo-Json -Compress
  try {
    $fs = [System.IO.File]::Open(
      $LockPath,
      [System.IO.FileMode]::CreateNew,
      [System.IO.FileAccess]::Write,
      [System.IO.FileShare]::None
    )
    try {
      $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
      $fs.Write($bytes, 0, $bytes.Length)
    } finally {
      $fs.Dispose()
    }
    return $true
  } catch [System.IO.IOException] {
    return $false
  }
}

function Assert-CatchupLockOwner {
  param(
    [Parameter(Mandatory = $true)][string]$LockPath,
    [Parameter(Mandatory = $true)][string]$OwnerId
  )
  $existing = Get-CatchupLockOwner -LockPath $LockPath
  if (-not $existing) { throw "expected lock at $LockPath for owner $OwnerId" }
  if ($existing -ne $OwnerId) {
    throw "lock at $LockPath is owned by $existing, not $OwnerId"
  }
}

function Release-CatchupLock {
  param(
    [Parameter(Mandatory = $true)][string]$LockPath,
    [Parameter(Mandatory = $true)][string]$OwnerId
  )
  if (-not (Test-Path -LiteralPath $LockPath)) { return }
  Assert-CatchupLockOwner -LockPath $LockPath -OwnerId $OwnerId
  Remove-Item -LiteralPath $LockPath -Force
}

function Invoke-FlyNative {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string[]]$FlyArgs
  )
  if ($FlyExe -like "*.ps1") {
    $quoted = @($FlyArgs | ForEach-Object { "'" + ($_ -replace "'", "''") + "'" })
    $script = ($FlyExe -replace "'", "''")
    $command = "& '$script' " + ($quoted -join " ")
    $output = & powershell.exe -NoProfile -ExecutionPolicy Bypass -Command $command 2>&1 | Out-String
  } else {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
      $chunks = & $FlyExe @FlyArgs 2>&1
      $output = ($chunks | ForEach-Object {
          if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.ToString() } else { "$_" }
        }) -join "`n"
      if ($output -and -not $output.EndsWith("`n")) { $output += "`n" }
    } finally {
      $ErrorActionPreference = $prevEap
    }
  }
  $code = $LASTEXITCODE
  if ($null -eq $code) { $code = 0 }
  if ($code -ne 0) {
    throw "fly $($FlyArgs -join ' ') failed with exit $code : $output"
  }
  return $output
}

function Get-FlyMachines {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App
  )
  $raw = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("machines", "list", "-a", $App, "--json")
  $trimmed = $raw.Trim()
  if (-not $trimmed) { return }
  if ($trimmed -match '(\[\s*\{[\s\S]*\}\s*\])') { $trimmed = $Matches[1] }
  elseif ($trimmed -match '(\[\s*\])') { $trimmed = $Matches[1] }
  if ($trimmed -eq "[]") { return }
  $parsed = $trimmed | ConvertFrom-Json
  if ($null -eq $parsed) { return }
  foreach ($row in @($parsed)) { $row }
}

function Assert-ZeroFlyMachines {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App
  )
  $list = @(Get-FlyMachines -FlyExe $FlyExe -App $App)
  if (@($list).Count -gt 0) {
    throw "expected zero machines on $App (found $($list.Count))"
  }
}

function Ensure-FlyScaleZero {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App,
    [int]$SettleSeconds = 4
  )
  $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("scale", "count", "0", "--process-group", "backfill", "-a", $App, "--yes")
  if ($SettleSeconds -gt 0) { Start-Sleep -Seconds $SettleSeconds }
  Assert-ZeroFlyMachines -FlyExe $FlyExe -App $App
}

function Test-FlyPreflightGuard {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App
  )
  $raw = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("secrets", "list", "-a", $App, "--json")
  if ($raw -match "HISTORICAL_CATCHUP_PREFLIGHT_ONLY") { return $true }
  $trimmed = $raw.Trim()
  if (-not $trimmed) { return $false }
  try {
    $parsed = @($trimmed | ConvertFrom-Json)
  } catch {
    return $false
  }
  foreach ($row in $parsed) {
    $name = $null
    if ($row.Name) { $name = [string]$row.Name }
    elseif ($row.name) { $name = [string]$row.name }
    if ($name -eq "HISTORICAL_CATCHUP_PREFLIGHT_ONLY") { return $true }
  }
  return $false
}

function Restore-FlyPreflightGuard {
  param(
    [Parameter(Mandatory = $true)][string]$FlyExe,
    [Parameter(Mandatory = $true)][string]$App
  )
  $null = Invoke-FlyNative -FlyExe $FlyExe -FlyArgs @("secrets", "set", "-a", $App, "HISTORICAL_CATCHUP_PREFLIGHT_ONLY=1")
  if (-not (Test-FlyPreflightGuard -FlyExe $FlyExe -App $App)) {
    throw "preflight guard HISTORICAL_CATCHUP_PREFLIGHT_ONLY was not restored on $App"
  }
}

function Import-CatchupCampaignStateWithDefaults {
  param([Parameter(Mandatory = $true)][string]$StatePath)
  Assert-CatchupPathOutsideWorktree -Path $StatePath -Label "campaign state"
  if (-not (Test-Path -LiteralPath $StatePath)) { throw "missing campaign state: $StatePath" }
  Assert-CatchupCheckpointCurrent -StatePath $StatePath
  $raw = Get-Content -LiteralPath $StatePath -Raw
  if ([string]::IsNullOrWhiteSpace($raw)) { throw "unreadable campaign state (empty): $StatePath" }
  try {
    $state = $raw | ConvertFrom-Json
  } catch {
    throw "unreadable campaign state (invalid JSON): $StatePath"
  }
  if (-not $state) { throw "unreadable campaign state (null document): $StatePath" }
  if (-not ($state.PSObject.Properties.Name -contains "pendingRun")) {
    $state | Add-Member -NotePropertyName pendingRun -NotePropertyValue $false
  }
  if (-not ($state.PSObject.Properties.Name -contains "pendingProviderReservation")) {
    $state | Add-Member -NotePropertyName pendingProviderReservation -NotePropertyValue 0
  }
  if (-not ($state.PSObject.Properties.Name -contains "lastEmptyWindowFingerprint")) {
    $state | Add-Member -NotePropertyName lastEmptyWindowFingerprint -NotePropertyValue $null
  }
  if (-not ($state.PSObject.Properties.Name -contains "consecutiveIdenticalEmptyRuns")) {
    $state | Add-Member -NotePropertyName consecutiveIdenticalEmptyRuns -NotePropertyValue 0
  }
  if (-not ($state.PSObject.Properties.Name -contains "campaignHalted")) {
    $state | Add-Member -NotePropertyName campaignHalted -NotePropertyValue $false
  }
  if (-not ($state.PSObject.Properties.Name -contains "haltReason")) {
    $state | Add-Member -NotePropertyName haltReason -NotePropertyValue $null
  }
  if (-not ($state.PSObject.Properties.Name -contains "haltedAt")) {
    $state | Add-Member -NotePropertyName haltedAt -NotePropertyValue $null
  }
  if (-not ($state.PSObject.Properties.Name -contains "pendingExecutionRun")) {
    $state | Add-Member -NotePropertyName pendingExecutionRun -NotePropertyValue $null
  }
  if (-not ($state.PSObject.Properties.Name -contains "pendingExecutionMachineId")) {
    $state | Add-Member -NotePropertyName pendingExecutionMachineId -NotePropertyValue $null
  }
  if (-not ($state.PSObject.Properties.Name -contains "lastReconciledExecutionRun")) {
    $state | Add-Member -NotePropertyName lastReconciledExecutionRun -NotePropertyValue $null
  }
  if (-not ($state.PSObject.Properties.Name -contains "pendingExecutionFailure")) {
    $state | Add-Member -NotePropertyName pendingExecutionFailure -NotePropertyValue $null
  }
  return $state
}

function Save-CatchupCampaignStateFile {
  # Atomic save (Reliability V2): rejects worktree paths and stale/modified checkpoints,
  # keeps the replaced checkpoint as a retained backup, and appends a journal entry.
  param(
    [Parameter(Mandatory = $true)][string]$StatePath,
    [Parameter(Mandatory = $true)]$State,
    [string]$JournalEvent = "save",
    $JournalDetails = $null
  )
  Assert-CatchupPathOutsideWorktree -Path $StatePath -Label "campaign state"
  $payload = ConvertTo-CatchupStatePayload -State $State
  Assert-CatchupCheckpointCurrent -StatePath $StatePath
  $null = Write-CatchupCheckpointBytes -StatePath $StatePath -Payload $payload -State $State `
    -JournalEvent $JournalEvent -JournalDetails $JournalDetails
}

function Invoke-CatchupOwnerStateChange {
  # Owner recovery commands (Reliability V2). Takes the shared campaign lock, loads the
  # journaled checkpoint, applies $Mutate to a copy, prints the field-level difference,
  # and saves with a journal event only when -Apply is given. Never touches Fly.
  param(
    [Parameter(Mandatory = $true)][string]$StatePath,
    [string]$LockPath = "",
    [Parameter(Mandatory = $true)][string]$JournalEvent,
    [Parameter(Mandatory = $true)][scriptblock]$Mutate,
    $JournalDetails = $null,
    [switch]$Apply
  )
  $StatePath = Get-CatchupFullPath -Path $StatePath
  if (-not $LockPath) { $LockPath = Get-CatchupDefaultLockPath -StatePath $StatePath }
  $ownerId = "owner-" + [guid]::NewGuid().ToString("N")
  if (-not (Acquire-CatchupLock -LockPath $LockPath -OwnerId $ownerId)) {
    throw "campaign lock exists: $LockPath (another catch-up or recovery command is running)"
  }
  try {
    $before = Import-CatchupCampaignStateWithDefaults -StatePath $StatePath
    $after = (ConvertTo-CatchupStatePayload -State $before) | ConvertFrom-Json
    & $Mutate $after
    $diff = @(Get-CatchupCheckpointDifferences -Before $before -After $after)
    $result = [ordered]@{
      event = $JournalEvent
      mode = if ($Apply) { "apply" } else { "dry_run" }
      statePath = $StatePath
      changes = $diff
      details = $JournalDetails
    }
    if ($Apply) {
      if ($diff.Count -eq 0) { throw "refusing to journal a recovery command that changes nothing" }
      Save-CatchupCampaignStateFile -StatePath $StatePath -State $after -JournalEvent $JournalEvent -JournalDetails $JournalDetails
      $result.stateSha256 = Get-CatchupFileSha256 -Path $StatePath
    }
    return [pscustomobject]$result
  } finally {
    Release-CatchupLock -LockPath $LockPath -OwnerId $ownerId
  }
}
