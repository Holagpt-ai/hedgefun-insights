# Historical Operational Reliability V2: external store, shared lock, journaled atomic
# checkpoints, stale-checkpoint rejection, structured worker failure, prompt termination,
# log isolation, and owner recovery commands. Uses mock-fly only; no network.
$ErrorActionPreference = "Stop"
Remove-Item Env:CATCHUP_TEST_DIR -ErrorAction SilentlyContinue
$here = $PSScriptRoot
$opsRoot = Split-Path -Parent $here
. (Join-Path $opsRoot "catchup-ops.ps1")

$failures = @()
function Assert-True($Condition, $Message) {
  if (-not $Condition) { $script:failures += $Message }
}

$campaign = Join-Path $opsRoot "run-fly-catchup-campaign.ps1"
$recurring = Join-Path $opsRoot "Invoke-RecurringHistoricalCatchup.ps1"
$resolve = Join-Path $opsRoot "Resolve-CatchupFailedExecution.ps1"
$clearHalt = Join-Path $opsRoot "Clear-CatchupCampaignHalt.ps1"
$initStore = Join-Path $opsRoot "Initialize-CatchupCampaignStore.ps1"
$restore = Join-Path $opsRoot "Restore-CatchupCampaignCheckpoint.ps1"
$mockFly = Join-Path $here "mock-fly.ps1"
$repoRunLog = Join-Path $opsRoot "_campaign-nov26.jsonl"
$repoRunLogBefore = if (Test-Path $repoRunLog) { (Get-FileHash $repoRunLog).Hash } else { $null }

function New-TestDir {
  $dir = Join-Path ([System.IO.Path]::GetTempPath()) ("catchup-rv2-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $dir | Out-Null
  Set-Content -Path (Join-Path $dir "machines.json") -Value "[]" -Encoding ascii
  Set-Content -Path (Join-Path $dir "secret-names.txt") -Value "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" -Encoding ascii
  return $dir
}

function Write-StateFile($Path, [hashtable]$Overrides = @{}) {
  $state = [ordered]@{
    campaignId = "nov26-historical-2026-11-25"
    executionsCompleted = 3
    maxExecutions = 20
    providerUsed = 3010
    providerReservedUncertain = 400
    maxProviderRequests = 50000
    queueAfterSymbol = $null
    pendingProviderReservation = 0
    pendingExecutionRun = $null
    pendingExecutionMachineId = $null
    lastReconciledExecutionRun = 3
    pendingRun = $false
    lastEmptyWindowFingerprint = $null
    consecutiveIdenticalEmptyRuns = 0
    campaignHalted = $false
    haltReason = $null
    haltedAt = $null
    entitlementProbeReservationPending = 0
  }
  foreach ($k in $Overrides.Keys) { $state[$k] = $Overrides[$k] }
  $utf8 = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($Path, (($state | ConvertTo-Json -Depth 6) + "`n"), $utf8)
}

function Invoke-Ps([string]$Script, [string[]]$ScriptArgs, [string]$TestDir) {
  if ($TestDir) { $env:CATCHUP_TEST_DIR = $TestDir }
  $all = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $Script) + $ScriptArgs
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $output = & powershell.exe @all 2>&1 | Out-String
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevEap
  }
  return @{ ExitCode = $code; Output = $output }
}

function Invoke-TestCampaign($Dir, [string[]]$ExtraArgs = @(), [switch]$NoLockArg, [switch]$NoLogArg, [int]$MaxWaitMinutes = 0, [int]$PollSeconds = 0) {
  $state = Join-Path $Dir "state.json"
  $args2 = @("-StatePath", $state)
  if (-not $NoLockArg) { $args2 += @("-LockPath", (Join-Path $Dir "catch.lock")) }
  if (-not $NoLogArg) { $args2 += @("-LogOut", (Join-Path $Dir "out.jsonl")) }
  $args2 += @(
    "-FlyExe", $mockFly, "-App", "test-app", "-SingleRun",
    "-MaxWaitMinutes", "$MaxWaitMinutes", "-ScaleSettleSeconds", "0", "-PollSeconds", "$PollSeconds",
    "-LogSettleSeconds", "0", "-ScaleZeroSettleSeconds", "0"
  ) + $ExtraArgs
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $r = Invoke-Ps -Script $campaign -ScriptArgs $args2 -TestDir $Dir
  $sw.Stop()
  $r.ElapsedSeconds = $sw.Elapsed.TotalSeconds
  $r.Calls = Get-Content (Join-Path $Dir "fly-calls.log") -ErrorAction SilentlyContinue
  if (Test-Path $state) { $r.State = Get-Content $state -Raw | ConvertFrom-Json }
  return $r
}

function Get-JournalEvents($StatePath) {
  # Always an array so [-1] works on empty journals.
  return @(Get-CatchupJournalEntries -StatePath $StatePath | ForEach-Object { $_.event })
}

# 1. Campaign refuses a state path inside a Git worktree before touching Fly or the lock.
$dir = New-TestDir
$fakeRepo = Join-Path $dir "repo"
New-Item -ItemType Directory -Path (Join-Path $fakeRepo ".git") -Force | Out-Null
$inRepoState = Join-Path $fakeRepo "campaign-state.json"
Write-StateFile $inRepoState
$r = Invoke-Ps -Script $campaign -ScriptArgs @("-StatePath", $inRepoState, "-FlyExe", $mockFly, "-App", "test-app", "-SingleRun", "-MaxWaitMinutes", "0", "-PollSeconds", "0") -TestDir $dir
Assert-True ($r.ExitCode -eq 64) "worktree state path must exit 64 (got $($r.ExitCode))"
Assert-True (-not (Test-Path (Join-Path $dir "fly-calls.log"))) "worktree state path must not invoke fly"
Assert-True (-not (Test-Path (Join-Path $fakeRepo ".historical-catchup.lock"))) "worktree state path must not create a lock"
$threw = $false
try { Save-CatchupCampaignStateFile -StatePath $inRepoState -State (Get-Content $inRepoState -Raw | ConvertFrom-Json) } catch { $threw = $_.Exception.Message -match "outside any Git worktree" }
Assert-True $threw "Save must refuse a worktree state path"
$threw = $false
try { $null = Acquire-CatchupLock -LockPath (Join-Path $fakeRepo "x.lock") -OwnerId "t" } catch { $threw = $true }
Assert-True $threw "Acquire-CatchupLock must refuse a worktree lock path"
Assert-True (Test-PathInsideGitWorktree -Path (Join-Path $opsRoot "campaign-state.nov26.json")) "repo scripts directory is detected as a worktree"

# 2. -StatePath is required (no in-repo default).
$dir = New-TestDir
$r = Invoke-Ps -Script $campaign -ScriptArgs @("-FlyExe", $mockFly, "-App", "test-app") -TestDir $dir
Assert-True ($r.ExitCode -eq 64) "missing -StatePath must exit 64 (got $($r.ExitCode))"
Assert-True (-not (Test-Path (Join-Path $dir "fly-calls.log"))) "missing -StatePath must not invoke fly"

# 3. Saves are journaled, keep retained backups, and the journal hash matches the file.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath
$s = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
$s.providerUsed = 3011
Save-CatchupCampaignStateFile -StatePath $statePath -State $s
$s = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
$s.providerUsed = 3012
Save-CatchupCampaignStateFile -StatePath $statePath -State $s
$entries = @(Get-CatchupJournalEntries -StatePath $statePath)
Assert-True ($entries.Count -eq 2) "two saves must produce two journal entries (got $($entries.Count))"
Assert-True ($entries[1].seq -eq 2) "journal sequence increments"
Assert-True ($entries[1].previousStateSha256 -eq $entries[0].stateSha256) "journal entries chain by hash"
Assert-True ($entries[1].stateSha256 -eq (Get-CatchupFileSha256 -Path $statePath)) "journal tip hash matches checkpoint bytes"
Assert-True ($entries[1].providerUsed -eq 3012) "journal records counters"
$backups = @(Get-ChildItem -LiteralPath (Get-CatchupBackupDirectory -StatePath $statePath) -Filter "*.json")
Assert-True ($backups.Count -eq 2) "each replace keeps the prior checkpoint as a retained backup (got $($backups.Count))"
$newest = $backups | Sort-Object Name | Select-Object -Last 1
Assert-True ((Get-Content $newest.FullName -Raw | ConvertFrom-Json).providerUsed -eq 3011) "newest backup holds the replaced checkpoint"
Assert-True (@(Get-ChildItem -LiteralPath $dir -Filter "*.tmp").Count -eq 0) "no temp files left behind"
Assert-True (@(Get-ChildItem -LiteralPath $dir -Filter "*.bak").Count -eq 0) "no anonymous .bak files left behind"

# 4. Out-of-band revert (git restore class) is rejected as a stale checkpoint; no Fly, no rewrite.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath -Overrides @{ executionsCompleted = 19; providerUsed = 9071; lastReconciledExecutionRun = 18 }
$s = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
Save-CatchupCampaignStateFile -StatePath $statePath -State $s
Write-StateFile $statePath -Overrides @{ executionsCompleted = 16; providerUsed = 7432; queueAfterSymbol = "BKH" }
$revertedSha = Get-CatchupFileSha256 -Path $statePath
$threw = $false
try { $null = Import-CatchupCampaignStateWithDefaults -StatePath $statePath } catch { $threw = $_.Exception.Message -match "stale_or_modified_checkpoint" }
Assert-True $threw "reverted checkpoint must be rejected as stale_or_modified_checkpoint"
$r = Invoke-TestCampaign $dir
Assert-True ($r.ExitCode -ne 0) "campaign must fail on a stale checkpoint"
Assert-True (-not $r.Calls) "stale checkpoint must not invoke fly"
Assert-True ((Get-CatchupFileSha256 -Path $statePath) -eq $revertedSha) "stale checkpoint is not overwritten or repaired automatically"
Assert-True (-not (Test-Path (Join-Path $dir "catch.lock"))) "lock released after stale rejection"

# 5. Lock and run log default to the state directory (one lock shared by every worktree).
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath
$sharedLock = Get-CatchupDefaultLockPath -StatePath $statePath
Set-Content -Path $sharedLock -Value '{"ownerId":"other-worktree","pid":1,"createdAt":"2026-12-02T00:00:00Z"}' -Encoding ascii
$r = Invoke-TestCampaign $dir -NoLockArg -NoLogArg
Assert-True ($r.ExitCode -ne 0) "campaign must refuse when the shared store lock is held"
Assert-True (-not $r.Calls) "shared-lock refusal must not invoke fly"
Assert-True ((Get-CatchupLockOwner -LockPath $sharedLock) -eq "other-worktree") "foreign shared lock untouched"
Remove-Item $sharedLock -Force
New-Item -ItemType File -Path (Join-Path $dir "success-logs") | Out-Null
$r = Invoke-TestCampaign $dir -NoLockArg -NoLogArg
Assert-True ($r.ExitCode -eq 0) "default-path campaign succeeds (got $($r.ExitCode)): $($r.Output)"
$runLog = Get-CatchupDefaultRunLogPath -StatePath $statePath
Assert-True (Test-Path $runLog) "run log defaults to the state directory"
Assert-True (-not (Test-Path $sharedLock)) "shared lock released after run"

# 6. Structured worker failure: recorded, execution stays pending, campaign halts worker_failed.
$dir = New-TestDir
Write-StateFile (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "worker-failed-logs") | Out-Null
$r = Invoke-TestCampaign $dir -MaxWaitMinutes 1 -PollSeconds 1
Assert-True ($r.ExitCode -eq 2) "worker failure must exit 2 (got $($r.ExitCode))"
Assert-True ($r.State.haltReason -eq "worker_failed") "worker failure halts with worker_failed (got $($r.State.haltReason))"
Assert-True ($r.State.campaignHalted -eq $true) "worker failure persists halt"
Assert-True ($r.State.pendingRun -eq $true) "worker failure keeps the execution pending"
Assert-True ($r.State.pendingExecutionRun -eq 4) "pending execution run recorded"
Assert-True ($r.State.providerReservedUncertain -eq 2900) "full per-run reservation retained (400+2500)"
Assert-True ($r.State.providerUsed -eq 3013) "worker failure does not credit run usage (entitlement probes only)"
Assert-True ($r.State.pendingExecutionFailure.stage -eq "load_completed_symbols") "failure stage recorded in state"
Assert-True ($r.State.pendingExecutionFailure.errorCode -eq "57014") "failure error code recorded"
Assert-True ($r.State.pendingExecutionFailure.writeOperationsAttempted -eq $false) "failure write flag recorded"
Assert-True ($r.State.pendingExecutionFailure.measuredProviderRequests -eq 2) "failure provider counters summarized"
$record = Get-Content (Join-Path $dir "out.jsonl") | ForEach-Object { $_ | ConvertFrom-Json } | Where-Object { $_.run -eq 4 } | Select-Object -Last 1
Assert-True ($record.failure.bridgeAction -eq "historical_rollout_symbols_completed_at_target") "run record carries the failing bridge action"
Assert-True ($record.haltReason -eq "worker_failed") "run record carries haltReason"

# 7. Prompt termination: confirmed worker exit ends the wait (no 1-minute deadline burn).
Assert-True ($record.waitSeconds -lt 20) "recorded wait is short (got $($record.waitSeconds))"
$dir = New-TestDir
Write-StateFile (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "exit-no-terminal-logs") | Out-Null
$r = Invoke-TestCampaign $dir -MaxWaitMinutes 1 -PollSeconds 1
Assert-True ($r.ExitCode -eq 2) "exit without terminal still fails closed (got $($r.ExitCode))"
$record = Get-Content (Join-Path $dir "out.jsonl") | ForEach-Object { $_ | ConvertFrom-Json } | Where-Object { $_.run -eq 4 } | Select-Object -Last 1
Assert-True ($record.waitSeconds -lt 20) "exit without terminal must not wait for MaxWaitMinutes (waited $($record.waitSeconds)s)"
Assert-True ($r.State.haltReason -eq "incomplete_terminal_evidence") "missing terminal stays incomplete_terminal_evidence"

# 8. Evidence-mode retirement of a recorded failure (dry run first, then apply).
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath
New-Item -ItemType File -Path (Join-Path $dir "worker-failed-logs") | Out-Null
$null = Invoke-TestCampaign $dir
$shaBefore = Get-CatchupFileSha256 -Path $statePath
$common = @("-StatePath", $statePath, "-ExecutionRun", "4", "-MachineId", "m1", "-EvidenceRef", "test-bridge-logs")
$r = Invoke-Ps -Script $resolve -ScriptArgs ($common + @("-Mode", "Evidence", "-MeasuredProviderRequests", "2")) -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "evidence dry run succeeds: $($r.Output)"
Assert-True ((Get-CatchupFileSha256 -Path $statePath) -eq $shaBefore) "dry run does not change the checkpoint"
$r = Invoke-Ps -Script $resolve -ScriptArgs ($common + @("-Mode", "Evidence", "-MeasuredProviderRequests", "5", "-Apply")) -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "measured count contradicting catch_up_failed counters is refused"
Assert-True ((Get-CatchupFileSha256 -Path $statePath) -eq $shaBefore) "refused resolution leaves checkpoint unchanged"
$r = Invoke-Ps -Script $resolve -ScriptArgs ($common + @("-Mode", "Evidence", "-MeasuredProviderRequests", "2", "-Apply")) -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "evidence apply succeeds: $($r.Output)"
$after = Get-Content $statePath -Raw | ConvertFrom-Json
Assert-True ($after.providerUsed -eq 3015) "evidence credits measured usage (3013+2)"
Assert-True ($after.providerReservedUncertain -eq 400) "evidence releases the pending reservation (2900-2500)"
Assert-True ($after.lastReconciledExecutionRun -eq 4) "evidence marks the execution reconciled"
Assert-True ($after.pendingRun -eq $false -and $null -eq $after.pendingExecutionRun -and $null -eq $after.pendingExecutionMachineId) "pending fields cleared"
Assert-True ($null -eq $after.pendingExecutionFailure) "pending failure cleared"
Assert-True ($after.campaignHalted -eq $true -and $after.haltReason -eq "worker_failed") "retirement keeps the halt"
Assert-True ($after.executionsCompleted -eq 4) "retirement does not change executionsCompleted"
Assert-True (@($after.retiredExecutions).Count -eq 1 -and $after.retiredExecutions[0].mode -eq "evidence") "retired execution recorded"
Assert-True ($after.retiredExecutions[0].failure.stage -eq "load_completed_symbols") "retired record keeps the worker failure"
Assert-True ((Get-JournalEvents $statePath)[-1] -eq "execution_retired") "retirement is journaled"
$r = Invoke-Ps -Script $resolve -ScriptArgs ($common + @("-Mode", "Evidence", "-MeasuredProviderRequests", "2", "-Apply")) -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "second retirement of the same execution is refused"

# 9. Failure with attempted writes refuses Evidence mode; Conservative keeps the reservation.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath
New-Item -ItemType File -Path (Join-Path $dir "worker-failed-writes-logs") | Out-Null
$null = Invoke-TestCampaign $dir
$common = @("-StatePath", $statePath, "-ExecutionRun", "4", "-MachineId", "m1", "-EvidenceRef", "test")
$r = Invoke-Ps -Script $resolve -ScriptArgs ($common + @("-Mode", "Evidence", "-MeasuredProviderRequests", "46", "-Apply")) -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "evidence mode refused when writes were attempted"
$r = Invoke-Ps -Script $resolve -ScriptArgs ($common + @("-Mode", "Conservative", "-Apply")) -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "conservative retirement succeeds: $($r.Output)"
$after = Get-Content $statePath -Raw | ConvertFrom-Json
Assert-True ($after.providerReservedUncertain -eq 2900) "conservative keeps the reservation uncertain"
Assert-True ($after.providerUsed -eq 3013) "conservative does not credit usage"
Assert-True ($after.lastReconciledExecutionRun -eq 3) "conservative does not mark the run reconciled"
Assert-True ($after.pendingRun -eq $false) "conservative clears the pending execution"
Assert-True ($after.campaignHalted -eq $true) "conservative keeps the halt"

# 10. Run #19-shaped checkpoint: both recovery options produce the documented values.
foreach ($mode in @("Evidence", "Conservative")) {
  $dir = New-TestDir
  $statePath = Join-Path $dir "state.json"
  Write-StateFile $statePath -Overrides @{
    executionsCompleted = 19; lastReconciledExecutionRun = 18; providerUsed = 9071; providerReservedUncertain = 10014
    queueAfterSymbol = "DTCX"; pendingProviderReservation = 2500; pendingExecutionRun = 19
    pendingExecutionMachineId = "827400b7394d58"; pendingRun = $true; campaignHalted = $true
    haltReason = "incomplete_terminal_evidence"; haltedAt = "2026-12-01T20:37:24.9245530Z"
  }
  $modeArgs = @("-StatePath", $statePath, "-ExecutionRun", "19", "-MachineId", "827400b7394d58", "-EvidenceRef", "run19", "-Mode", $mode, "-Apply")
  if ($mode -eq "Evidence") { $modeArgs += @("-MeasuredProviderRequests", "2") }
  $r = Invoke-Ps -Script $resolve -ScriptArgs $modeArgs -TestDir $dir
  Assert-True ($r.ExitCode -eq 0) "run19 $mode retirement succeeds: $($r.Output)"
  $after = Get-Content $statePath -Raw | ConvertFrom-Json
  if ($mode -eq "Evidence") {
    Assert-True ($after.providerUsed -eq 9073 -and $after.providerReservedUncertain -eq 7514 -and $after.lastReconciledExecutionRun -eq 19) "run19 option A values"
  } else {
    Assert-True ($after.providerUsed -eq 9071 -and $after.providerReservedUncertain -eq 10014 -and $after.lastReconciledExecutionRun -eq 18) "run19 option B values"
  }
  Assert-True ($after.executionsCompleted -eq 19 -and $after.queueAfterSymbol -eq "DTCX") "run19 $mode keeps executions and cursor"
  Assert-True ($after.haltReason -eq "incomplete_terminal_evidence" -and $after.haltedAt -eq "2026-12-01T20:37:24.9245530Z") "run19 $mode keeps halt reason and time"
  # Wrong machine id is refused.
  $dir2 = New-TestDir
  $state2 = Join-Path $dir2 "state.json"
  Write-StateFile $state2 -Overrides @{ executionsCompleted = 4; pendingRun = $true; pendingExecutionRun = 4; pendingExecutionMachineId = "m1"; pendingProviderReservation = 2500; providerReservedUncertain = 2900; campaignHalted = $true; haltReason = "worker_failed" }
  $r = Invoke-Ps -Script $resolve -ScriptArgs @("-StatePath", $state2, "-ExecutionRun", "4", "-MachineId", "other", "-EvidenceRef", "x", "-Mode", "Conservative", "-Apply") -TestDir $dir2
  Assert-True ($r.ExitCode -ne 0) "wrong machine id refused"
}

# 11. Halt clear refuses while pending; succeeds after retirement; does not start a run.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath -Overrides @{ executionsCompleted = 4; pendingRun = $true; pendingExecutionRun = 4; pendingExecutionMachineId = "m1"; pendingProviderReservation = 2500; providerReservedUncertain = 2900; campaignHalted = $true; haltReason = "worker_failed" }
$r = Invoke-Ps -Script $clearHalt -ScriptArgs @("-StatePath", $statePath, "-ExpectedHaltReason", "worker_failed", "-Reason", "t", "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "halt clear refused while execution pending"
$null = Invoke-Ps -Script $resolve -ScriptArgs @("-StatePath", $statePath, "-ExecutionRun", "4", "-MachineId", "m1", "-EvidenceRef", "x", "-Mode", "Conservative", "-Apply") -TestDir $dir
$r = Invoke-Ps -Script $clearHalt -ScriptArgs @("-StatePath", $statePath, "-ExpectedHaltReason", "stuck_queue_cursor", "-Reason", "t", "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "halt clear refused on mismatched expected reason"
$r = Invoke-Ps -Script $clearHalt -ScriptArgs @("-StatePath", $statePath, "-ExpectedHaltReason", "worker_failed", "-Reason", "t", "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "halt clear succeeds after retirement: $($r.Output)"
$after = Get-Content $statePath -Raw | ConvertFrom-Json
Assert-True ($after.campaignHalted -eq $false -and $null -eq $after.haltReason) "halt cleared"
Assert-True (-not (Test-Path (Join-Path $dir "fly-calls.log"))) "recovery commands never invoke fly"
Assert-True ((Get-JournalEvents $statePath)[-1] -eq "halt_cleared") "halt clear journaled"

# 12. Store initialization: hash-verified byte copy, genesis journal, refuses overwrite.
$dir = New-TestDir
$source = Join-Path $dir "source.json"
Write-StateFile $source -Overrides @{ executionsCompleted = 19; providerUsed = 9071 }
$sourceSha = Get-CatchupFileSha256 -Path $source
# Verified backups are read-only; the seeded store must still accept saves.
(Get-Item $source).Attributes = (Get-Item $source).Attributes -bor [System.IO.FileAttributes]::ReadOnly
$target = Join-Path $dir "store\nov26\campaign-state.nov26.json"
$r = Invoke-Ps -Script $initStore -ScriptArgs @("-SourcePath", $source, "-ExpectedSha256", ("0" * 64), "-StatePath", $target, "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -ne 0 -and -not (Test-Path $target)) "init refuses a hash mismatch"
$r = Invoke-Ps -Script $initStore -ScriptArgs @("-SourcePath", $source, "-ExpectedSha256", $sourceSha, "-StatePath", $target) -TestDir $dir
Assert-True ($r.ExitCode -eq 0 -and -not (Test-Path $target)) "init dry run writes nothing"
$r = Invoke-Ps -Script $initStore -ScriptArgs @("-SourcePath", $source, "-ExpectedSha256", $sourceSha, "-StatePath", $target, "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "init apply succeeds: $($r.Output)"
Assert-True ((Get-CatchupFileSha256 -Path $target) -eq $sourceSha) "init copies bytes unchanged"
Assert-True ((Get-JournalEvents $target) -join "," -eq "imported") "init writes the genesis journal entry"
$r = Invoke-Ps -Script $initStore -ScriptArgs @("-SourcePath", $source, "-ExpectedSha256", $sourceSha, "-StatePath", $target, "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "init refuses an existing store"
$loaded = Import-CatchupCampaignStateWithDefaults -StatePath $target
Assert-True ($loaded.executionsCompleted -eq 19) "imported checkpoint loads through the journal check"
Assert-True (-not ((Get-Item $target).Attributes -band [System.IO.FileAttributes]::ReadOnly)) "seeded checkpoint is writable even from a read-only backup"
$saveError = $null
try { Save-CatchupCampaignStateFile -StatePath $target -State $loaded } catch { $saveError = $_.Exception.Message }
Assert-True ($null -eq $saveError) "first save after seeding from a read-only backup succeeds ($saveError)"
Assert-True ((Get-Item $source).Attributes -band [System.IO.FileAttributes]::ReadOnly) "source backup stays read-only"
$r = Invoke-Ps -Script $initStore -ScriptArgs @("-SourcePath", $source, "-ExpectedSha256", $sourceSha, "-StatePath", (Join-Path $fakeRepo "s.json"), "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "init refuses a worktree target"

# 13. Restore: counter regression refused by default; explicit restore is journaled and keeps a backup.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
$old = Join-Path $dir "old.json"
Write-StateFile $old -Overrides @{ executionsCompleted = 16; providerUsed = 7432; providerReservedUncertain = 7500; queueAfterSymbol = "BKH" }
Write-StateFile $statePath -Overrides @{ executionsCompleted = 19; providerUsed = 9071; providerReservedUncertain = 10014; queueAfterSymbol = "DTCX" }
$s = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
Save-CatchupCampaignStateFile -StatePath $statePath -State $s
$oldSha = Get-CatchupFileSha256 -Path $old
$tipSha = Get-CatchupFileSha256 -Path $statePath
$r = Invoke-Ps -Script $restore -ScriptArgs @("-StatePath", $statePath, "-BackupPath", $old, "-ExpectedSha256", $oldSha, "-Reason", "t", "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "restore refuses counter regression by default"
Assert-True ((Get-CatchupFileSha256 -Path $statePath) -eq $tipSha) "refused restore leaves checkpoint unchanged"
$r = Invoke-Ps -Script $restore -ScriptArgs @("-StatePath", $statePath, "-BackupPath", $old, "-ExpectedSha256", $oldSha, "-Reason", "t", "-AllowCounterRegression", "-Apply") -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "explicit restore succeeds: $($r.Output)"
Assert-True ((Get-JournalEvents $statePath)[-1] -eq "restored") "restore journaled"
$loaded = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
Assert-True ($loaded.executionsCompleted -eq 16) "restored checkpoint is current after an explicit restore"
$kept = @(Get-ChildItem -LiteralPath (Get-CatchupBackupDirectory -StatePath $statePath) -Filter "*.json" | ForEach-Object { (Get-Content $_.FullName -Raw | ConvertFrom-Json).executionsCompleted })
Assert-True ($kept -contains 19) "restore keeps the replaced checkpoint as a backup"

# 14. Recurring driver passes its run log through; nothing is written to the repository log.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
Write-StateFile $statePath
New-Item -ItemType File -Path (Join-Path $dir "success-logs") | Out-Null
$r = Invoke-Ps -Script $recurring -ScriptArgs @(
  "-Execute", "-SkipTargetResolve", "-TargetSession", "2026-11-25", "-StatePath", $statePath,
  "-FlyExe", $mockFly, "-App", "test-app", "-MaxWaitMinutes", "0",
  "-ScaleSettleSeconds", "0", "-PollSeconds", "0", "-LogSettleSeconds", "0", "-ScaleZeroSettleSeconds", "0"
) -TestDir $dir
Assert-True ($r.ExitCode -eq 0) "recurring with store defaults succeeds: $($r.Output)"
Assert-True (Test-Path (Get-CatchupDefaultRunLogPath -StatePath $statePath)) "recurring run log lands in the store directory"
$r = Invoke-Ps -Script $recurring -ScriptArgs @("-SkipTargetResolve", "-FlyExe", $mockFly, "-App", "test-app") -TestDir $dir
Assert-True ($r.ExitCode -ne 0) "recurring requires -StatePath"
$repoRunLogAfter = if (Test-Path $repoRunLog) { (Get-FileHash $repoRunLog).Hash } else { $null }
Assert-True ($repoRunLogAfter -eq $repoRunLogBefore) "tests never write the repository campaign log"

Remove-Item Env:CATCHUP_TEST_DIR -ErrorAction SilentlyContinue
if ($failures.Count -gt 0) {
  Write-Output ("FAILED:`n - " + ($failures -join "`n - "))
  exit 1
}
Write-Output "PASS: catchup reliability v2"
exit 0
