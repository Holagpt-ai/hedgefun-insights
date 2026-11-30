# Execution-level orchestration tests for PR #276 lock, budget, and cleanup.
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
$mockFly = Join-Path $here "mock-fly.ps1"

function New-TestDir {
  $dir = Join-Path ([System.IO.Path]::GetTempPath()) ("catchup-ops-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $dir | Out-Null
  Set-Content -Path (Join-Path $dir "machines.json") -Value "[]" -Encoding ascii
  Set-Content -Path (Join-Path $dir "secret-names.txt") -Value "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" -Encoding ascii
  return $dir
}

function New-CampaignState(
  $Path,
  $Used = 3010,
  $Reserved = 400,
  $Completed = 3,
  $QueueAfter = $null,
  $CampaignHalted = $false,
  $HaltReason = $null,
  $ConsecutiveEmpty = 0,
  $PendingRun = $false,
  $PendingReservation = 0,
  $PendingExecutionRun = "null"
) {
  $queueJson = if ($QueueAfter) { "`"$QueueAfter`"" } else { "null" }
  $haltReasonJson = if ($HaltReason) { "`"$HaltReason`"" } else { "null" }
  $json = @"
{
  "campaignId": "nov26-historical-2026-11-25",
  "executionsCompleted": $Completed,
  "maxExecutions": 20,
  "providerUsed": $Used,
  "providerReservedUncertain": $Reserved,
  "maxProviderRequests": 50000,
  "queueAfterSymbol": $queueJson,
  "pendingProviderReservation": $PendingReservation,
  "pendingExecutionRun": $PendingExecutionRun,
  "pendingExecutionMachineId": null,
  "lastReconciledExecutionRun": null,
  "pendingRun": $($PendingRun.ToString().ToLower()),
  "lastEmptyWindowFingerprint": null,
  "consecutiveIdenticalEmptyRuns": $ConsecutiveEmpty,
  "campaignHalted": $($CampaignHalted.ToString().ToLower()),
  "haltReason": $haltReasonJson,
  "haltedAt": null
}
"@
  Set-Content -Path $Path -Value $json -Encoding utf8
}

function Invoke-Campaign($Dir, $ExtraArgs = @()) {
  $env:CATCHUP_TEST_DIR = $Dir
  $state = Join-Path $Dir "state.json"
  $lock = Join-Path $Dir "catch.lock"
  $log = Join-Path $Dir "out.jsonl"
  $all = @(
    "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $campaign,
    "-StatePath", $state,
    "-LockPath", $lock,
    "-LogOut", $log,
    "-FlyExe", $mockFly,
    "-App", "test-app",
    "-SingleRun",
    "-MaxWaitMinutes", "0",
    "-ScaleSettleSeconds", "0",
    "-PollSeconds", "0",
    "-LogSettleSeconds", "0",
    "-ScaleZeroSettleSeconds", "0"
  ) + $ExtraArgs
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $output = & powershell.exe @all 2>&1 | Out-String
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevEap
  }
  return @{
    ExitCode = $code
    Output = $output
    State = (Get-Content $state -Raw | ConvertFrom-Json)
    Calls = (Get-Content (Join-Path $Dir "fly-calls.log") -ErrorAction SilentlyContinue)
    LockExists = (Test-Path (Join-Path $Dir "catch.lock"))
  }
}

# 1. Rejected campaign must not steal another process's lock or touch Fly.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
$foreign = '{"ownerId":"foreign-owner","pid":1,"createdAt":"2026-11-26T00:00:00Z"}'
Set-Content -Path (Join-Path $dir "catch.lock") -Value $foreign -Encoding ascii
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -ne 0) "rejected campaign should fail"
Assert-True ($result.LockExists) "foreign lock must remain"
$lockOwner = Get-CatchupLockOwner -LockPath (Join-Path $dir "catch.lock")
Assert-True ($lockOwner -eq "foreign-owner") "foreign lock owner must be unchanged"
Assert-True (-not $result.Calls) "rejected campaign must not invoke fly"
Assert-True ($result.State.executionsCompleted -eq 3) "rejected campaign must not mutate budget"
Assert-True ($result.State.providerUsed -eq 3010) "consumed used budget must stay 3010"
Assert-True ($result.State.providerReservedUncertain -eq 400) "consumed reserved budget must stay 400"

# 2. Persist full per-run reservation before scale-up; keep it when launch fails.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "fail-scale-up") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.executionsCompleted -eq 4) "execution count persisted before launch"
Assert-True ($result.State.providerReservedUncertain -ge 2900) "full per-run exposure reserved (2500), not 1"
Assert-True ($result.State.providerUsed -eq 3013) "entitlement probes reconciled before scale-up failure (3010+3)"
$calls = @($result.Calls)
Assert-True (($calls | Where-Object { $_ -match "scale count 1" }).Count -ge 1) "scale-up attempted after reservation"
Assert-True ($result.State.pendingRun -eq $true) "scale-up failure leaves pending execution unreconciled"
Assert-True ($result.State.campaignHalted -eq $true) "scale-up failure must persist campaignHalted"
Assert-True ($result.State.haltReason -eq "scale_up_failed") "scale-up failure haltReason persisted"

# 3. Remaining budget below per-run allowance blocks launch.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -Used 48000 -Reserved 400
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -ne 0) "insufficient remaining budget should fail"
Assert-True ($result.State.executionsCompleted -eq 3) "must not consume an execution when run cannot be authorized"
Assert-True ($result.State.providerUsed -eq 48000) "must not change used when blocked"
$calls = @($result.Calls)
# cleanup still runs because this process owns the lock after passing budget? Wait - budget check is AFTER lock and zero machines.
# So fly IS invoked for machines list / cleanup. Must NOT scale count 1.
Assert-True (($calls | Where-Object { $_ -match "scale count 1" }).Count -eq 0) "must not launch when remaining < per-run allowance"

# 4. Cleanup failure is reported (not swallowed) after a successful lock owner run.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "success-logs") | Out-Null
New-Item -ItemType File -Path (Join-Path $dir "fail-scale-zero") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 3) "cleanup failure should exit 3"
Assert-True ($result.Output -match "cleanup" -or $result.Output -match "scale-down" -or $result.Output -match "failed with exit") "cleanup failure must be reported"

# 5. Nested recurring + campaign share one lock; inner rejection path is unused.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "success-logs") | Out-Null
$env:CATCHUP_TEST_DIR = $dir
$lock = Join-Path $dir "catch.lock"
$state = Join-Path $dir "state.json"
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $recurring `
  -Execute -SkipTargetResolve -TargetSession "2026-11-25" `
  -StatePath $state -LockPath $lock -CampaignScript $campaign `
  -FlyExe $mockFly -App "test-app" -MaxWaitMinutes 0 `
  -ScaleSettleSeconds 0 -PollSeconds 0 -LogSettleSeconds 0 -ScaleZeroSettleSeconds 0
$nestedExit = $LASTEXITCODE
$ErrorActionPreference = $prevEap
Assert-True ($nestedExit -eq 0) "nested recurring execute should succeed (exit $nestedExit)"
Assert-True (-not (Test-Path $lock)) "recurring owner must release lock"
$calls = Get-Content (Join-Path $dir "fly-calls.log")
Assert-True (($calls | Where-Object { $_ -match "scale count 1" }).Count -ge 1) "nested campaign must run"
$after = Get-Content $state -Raw | ConvertFrom-Json
Assert-True ($after.executionsCompleted -eq 4) "nested run counts one execution"
Assert-True ($after.providerUsed -eq 3028) "reliable provider usage reconciled (3010+3+15)"
Assert-True ($after.providerReservedUncertain -eq 400) "reservation released after reliable measurement"

# 6. Recurring must not remove a foreign lock.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
$lock = Join-Path $dir "catch.lock"
Set-Content -Path $lock -Value '{"ownerId":"foreign-owner","pid":9,"createdAt":"2026-11-26T00:00:00Z"}' -Encoding ascii
$env:CATCHUP_TEST_DIR = $dir
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $recurring `
  -SkipTargetResolve -TargetSession "2026-11-25" `
  -StatePath (Join-Path $dir "state.json") -LockPath $lock -CampaignScript $campaign `
  -FlyExe $mockFly -App "test-app"
$recurringRefuse = $LASTEXITCODE
$ErrorActionPreference = $prevEap
Assert-True ($recurringRefuse -ne 0) "recurring should refuse foreign lock"
Assert-True (Test-Path $lock) "foreign lock must survive rejected recurring"
Assert-True ((Get-CatchupLockOwner -LockPath $lock) -eq "foreign-owner") "foreign owner unchanged"
Assert-True (-not (Test-Path (Join-Path $dir "fly-calls.log"))) "rejected recurring must not invoke fly"

# 7. Identical BKH-class empty windows halt with stuck_queue_cursor (no unlimited empty burns).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -Completed 16 -Used 7432 -Reserved 7500
New-Item -ItemType File -Path (Join-Path $dir "stuck-empty-logs") | Out-Null
$env:CATCHUP_TEST_DIR = $dir
$state = Join-Path $dir "state.json"
$lock = Join-Path $dir "catch.lock"
$log = Join-Path $dir "out.jsonl"
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $campaign `
  -StatePath $state -LockPath $lock -LogOut $log `
  -FlyExe $mockFly -App "test-app" -MaxRuns 3 `
  -MaxWaitMinutes 0 -ScaleSettleSeconds 0 -PollSeconds 0 -LogSettleSeconds 0 -ScaleZeroSettleSeconds 0
$stuckExit = $LASTEXITCODE
$ErrorActionPreference = $prevEap
$stuckOut = Get-Content $log -Raw
$stuckState = Get-Content $state -Raw | ConvertFrom-Json
Assert-True ($stuckOut -match "stuck_queue_cursor") "identical empty windows must halt stuck_queue_cursor"
Assert-True ([int]$stuckState.consecutiveIdenticalEmptyRuns -ge 2) "stuck counter must reach halt threshold"
Assert-True ($stuckState.queueAfterSymbol -eq "BKH") "cursor preserved at BKH for resume after fix deploy"
Assert-True ($stuckState.campaignHalted -eq $true) "stuck_queue_cursor must persist campaignHalted in state file"
Assert-True ($stuckState.haltReason -eq "stuck_queue_cursor") "stuck halt reason must persist"
$stuckCalls = @(Get-Content (Join-Path $dir "fly-calls.log"))
Assert-True (($stuckCalls | Where-Object { $_ -match "HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL=" }).Count -ge 2) "queue secret refreshed per run"

# 8. Diagnostic catch_up_stop must not win over authoritative catch_up_partial_stop.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "diagnostic-then-final-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 0) "authoritative terminal after diagnostic stop should succeed"
Assert-True ($result.State.queueAfterSymbol -eq "CUR1") "cursor from catch_up_queue_state not diagnostic stop"
Assert-True ($result.State.providerUsed -eq 3028) "provider totals from authoritative terminal only (incl. entitlement probes)"

# 9. Two-phase logs: continue polling past intermediate catch_up_stop until final summary.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "two-phase-logs") | Out-Null
$state = Join-Path $dir "state.json"
$lock = Join-Path $dir "catch.lock"
$log = Join-Path $dir "out.jsonl"
$env:CATCHUP_TEST_DIR = $dir
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $campaign `
  -StatePath $state -LockPath $lock -LogOut $log `
  -FlyExe $mockFly -App "test-app" -SingleRun `
  -MaxWaitMinutes 1 -ScaleSettleSeconds 0 -PollSeconds 1 -LogSettleSeconds 0 -ScaleZeroSettleSeconds 0
$twoPhaseExit = $LASTEXITCODE
$ErrorActionPreference = $prevEap
$twoPhaseState = Get-Content $state -Raw | ConvertFrom-Json
Assert-True ($twoPhaseExit -eq 0) "two-phase worker completion should succeed (exit $twoPhaseExit)"
Assert-True ($twoPhaseState.queueAfterSymbol -eq "FAIL1") "final queue cursor applied after intermediate stop"
Assert-True ($twoPhaseState.campaignHalted -eq $true) "provider halt persisted in same commit as reconciliation"
Assert-True ($twoPhaseState.haltReason -eq "provider_request_limit") "provider halt reason persisted with reconciliation"
Assert-True ($twoPhaseState.lastReconciledExecutionRun -eq 4) "reconciliation marker committed with provider halt"

# 10. Campaign reloads on-disk state after lock (not a stale pre-lock snapshot).
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
New-CampaignState $statePath -Used 3010 -Completed 3
New-CampaignState $statePath -Used 8000 -Completed 10
New-Item -ItemType File -Path (Join-Path $dir "success-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.executionsCompleted -eq 11) "must advance from reloaded execution count 10"
Assert-True ($result.State.providerUsed -eq 8018) "must reconcile provider from reloaded baseline 8000 (+3 entitlement probes +15 run)"
$campaignText = Get-Content $campaign -Raw
Assert-True ($campaignText -match 'Import-CatchupCampaignStateWithDefaults') "campaign imports authoritative state helper"
Assert-True ($campaignText -match 'Acquire-CatchupLock[\s\S]{0,800}Import-CatchupCampaignStateWithDefaults') "state reload follows lock acquisition"

# 11. Incomplete terminal evidence keeps conservative reservation and fails reconciliation.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "unknown-logs") | Out-Null
$env:CATCHUP_TEST_DIR = $dir
$state = Join-Path $dir "state.json"
$lock = Join-Path $dir "catch.lock"
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $campaign `
  -StatePath $state -LockPath $lock -LogOut (Join-Path $dir "out.jsonl") `
  -FlyExe $mockFly -App "test-app" -SingleRun `
  -MaxWaitMinutes 0 -ScaleSettleSeconds 0 -PollSeconds 0 -LogSettleSeconds 0 -ScaleZeroSettleSeconds 0
$unknownExit = $LASTEXITCODE
$ErrorActionPreference = $prevEap
$unknownState = Get-Content $state -Raw | ConvertFrom-Json
Assert-True ($unknownExit -eq 2) "unknown/incomplete machine outcome must exit 2 (got $unknownExit)"
Assert-True ($unknownState.providerReservedUncertain -ge 2900) "conservative provider reservation preserved when final evidence missing"

# 12. Persisted campaignHalted blocks a separate invocation (no Fly, no execution burn).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -Completed 16 -Used 7432 -Reserved 7500 -QueueAfter "BKH" `
  -CampaignHalted $true -HaltReason "stuck_queue_cursor" -ConsecutiveEmpty 2
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 4) "halted campaign must exit 4 (got $($result.ExitCode))"
Assert-True (-not $result.Calls) "halted campaign must not invoke fly"
Assert-True ($result.State.executionsCompleted -eq 16) "halted invocation must not advance executions"
Assert-True ($result.State.providerUsed -eq 7432) "halted invocation must not change provider used"

# 13. Stuck threshold persisted in state blocks restart without another run.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -Completed 16 -Used 7432 -Reserved 7500 -QueueAfter "BKH" -ConsecutiveEmpty 2
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 4) "pre-threshold stuck counter must block invocation"
Assert-True ($result.State.campaignHalted -eq $true) "stuck threshold must persist campaignHalted"
Assert-True ($result.State.haltReason -eq "stuck_queue_cursor") "stuck threshold must persist haltReason"

# 14. Contradictory worker exit vs authoritative terminal fails closed (exit 2).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "contradictory-exit-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "contradictory terminal evidence must exit 2 (got $($result.ExitCode))"
Assert-True ($result.State.campaignHalted -eq $true) "contradictory outcome must persist halt"
Assert-True ($result.State.providerReservedUncertain -ge 2900) "uncertain reservation kept on contradictory outcome"
Assert-True ($null -eq $result.State.queueAfterSymbol -or $result.State.queueAfterSymbol -ne "BAD1") "incomplete evidence must not advance queue cursor"

# 15. Recurring -Execute refuses halted campaign before Fly.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -CampaignHalted $true -HaltReason "stuck_queue_cursor"
$lock = Join-Path $dir "catch.lock"
if (Test-Path $lock) { Remove-Item $lock -Force }
$env:CATCHUP_TEST_DIR = $dir
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $recurring `
  -Execute -SkipTargetResolve -TargetSession "2026-11-25" `
  -StatePath (Join-Path $dir "state.json") -LockPath $lock -CampaignScript $campaign `
  -FlyExe $mockFly -App "test-app"
$haltedRecurringExit = $LASTEXITCODE
$recurringOut = $_ 2>&1
$ErrorActionPreference = $prevEap
Assert-True ($haltedRecurringExit -ne 0) "recurring -Execute must refuse halted campaign"
Assert-True (-not (Test-Path (Join-Path $dir "fly-calls.log"))) "halted recurring must not invoke fly"

# 16. Terminal JSON without confirmed worker exit is incomplete (no provider release).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "terminal-no-exit-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "terminal without exit must exit 2"
Assert-True ($result.State.pendingRun -eq $true) "pending execution preserved"
Assert-True ($result.State.providerReservedUncertain -ge 2900) "reservation retained"

# 17. Confirmed exit without terminal JSON is incomplete.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "exit-no-terminal-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "exit without terminal must exit 2"
Assert-True ($result.State.pendingRun -eq $true) "pending execution preserved"

# 18. Missing queue-state evidence fails closed.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "missing-queue-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "missing queue evidence must exit 2"
Assert-True ($result.State.queueAfterSymbol -ne "NOQUEUE1") "cursor must not advance without queue evidence"

# 19. Legitimate zero provider usage reconciles once.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -Used 3010 -Reserved 400
New-Item -ItemType File -Path (Join-Path $dir "zero-provider-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 0) "zero provider usage with valid evidence should succeed"
Assert-True ($result.State.pendingRun -eq $false) "pending cleared after reconciliation"
Assert-True ($result.State.providerUsed -eq 3013) "zero run usage still accounts entitlement probes (3010+3)"
Assert-True ($result.State.lastReconciledExecutionRun -eq 4) "execution reconciled exactly once"

# 20. Malformed provider counters fail closed.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "malformed-provider-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "malformed provider counters must exit 2"

# 21. Unresolved pending execution blocks restart (exit 5).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -PendingRun $true -PendingReservation 2500 -PendingExecutionRun 4
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 5) "pending execution must block restart with exit 5"
Assert-True (-not $result.Calls) "blocked restart must not invoke fly"
Assert-True ($result.State.pendingRun -eq $true) "pending state must remain"

# 22. Scale-up failure blocks a subsequent invocation.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
New-CampaignState $statePath
New-Item -ItemType File -Path (Join-Path $dir "fail-scale-up") | Out-Null
$first = Invoke-Campaign $dir
$second = Invoke-Campaign $dir
Assert-True ($first.State.haltReason -eq "scale_up_failed") "first run halts on scale failure"
Assert-True ($second.ExitCode -eq 5) "second run blocked by pending execution"
$firstCallCount = @($first.Calls | Measure-Object).Count
$secondCallCount = @($second.Calls | Measure-Object).Count
Assert-True ($secondCallCount -eq $firstCallCount) "blocked restart must not add fly calls"

# 23. Missing worker exit code keeps pending reservation (no successful reconciliation).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "missing-exit-code-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "missing exit code must exit 2"
Assert-True ($result.State.pendingRun -eq $true) "pending preserved without exit code"
Assert-True ($result.State.providerReservedUncertain -ge 2900) "reservation preserved"

# 24. Terminal evidence while machine remains active is incomplete.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "terminal-active-machine-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "active machine with terminal must exit 2"
Assert-True ($result.State.pendingRun -eq $true) "pending preserved with active machine"

# 25. String provider counters must not coerce into measured usage.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "string-provider-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 2) "string provider counters must exit 2"
Assert-True ($result.State.providerUsed -eq 3013) "terminal failure must not advance run usage beyond entitlement probes"

# 26. Interrupted campaign-state write preserves the last valid checkpoint on disk.
$dir = New-TestDir
$statePath = Join-Path $dir "state.json"
New-CampaignState $statePath -Used 3010 -Completed 3
$before = Get-Content $statePath -Raw
. (Join-Path $opsRoot "catchup-ops.ps1")
$mutated = $before | ConvertFrom-Json
$mutated.providerUsed = 9999
New-Item -ItemType File -Path (Join-Path $dir "fail-state-replace") | Out-Null
$caught = $false
try {
  Save-CatchupCampaignStateFile -StatePath $statePath -State $mutated
} catch {
  $caught = $true
}
Assert-True $caught "simulated save must fail"
$after = Get-Content $statePath -Raw
Assert-True ($after -eq $before) "checkpoint must survive failed save"

# 27. Incomplete reconciliation and persistent halt share one durable save.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "missing-queue-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.campaignHalted -eq $true) "halt persisted with incomplete evidence"
Assert-True ($result.State.haltReason -eq "incomplete_terminal_evidence") "halt reason saved with pending state"
Assert-True ($result.State.pendingRun -eq $true) "pending saved in same payload as halt"

# 28. Restart after required persistent halt (exit 4, no Fly).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -CampaignHalted $true -HaltReason "incomplete_terminal_evidence" -PendingRun $true -PendingReservation 2500 -PendingExecutionRun 4
$result = Invoke-Campaign $dir
Assert-True ($result.ExitCode -eq 5) "pending blocks before halted restart"
Assert-True (-not $result.Calls) "halted/pending restart must not invoke fly"

# 29. Failed entitlement probe accounting (measured probes, no execution burn).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-fail-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "entitlement failure halts campaign"
Assert-True ($result.State.executionsCompleted -eq 3) "failed entitlement must not consume execution slot"
Assert-True ($result.State.providerUsed -eq 3012) "failed entitlement must reconcile probesUsed=2 (3010+2)"
Assert-True ($result.State.providerReservedUncertain -eq 400) "probe allowance reservation released after measured failure"

# 30. Budget exhaustion includes entitlement probe allowance.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -Used 48600 -Reserved 400
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "campaign_provider_budget") "insufficient budget for probes+run must halt"
Assert-True ($result.State.executionsCompleted -eq 3) "budget exhaustion must not burn execution"
$calls = @($result.Calls)
Assert-True (($calls | Where-Object { $_ -match "machine run" }).Count -eq 0) "must not launch entitlement probe when budget exhausted"

# 31. Entitlement probe cleanup destroys only the probe machine.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-fail-logs") | Out-Null
$result = Invoke-Campaign $dir
$calls = @($result.Calls)
Assert-True (($calls | Where-Object { $_ -match "machines destroy ent-probe-1" }).Count -ge 1) "entitlement probe machine must be destroyed"
Assert-True (($calls | Where-Object { $_ -match "machines destroy m1" }).Count -eq 0) "must not destroy unrelated machines"

# 32. Stale entitlement logs (wrong executionId) must not reconcile.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-stale-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "stale entitlement logs must fail closed"
Assert-True ($result.State.providerUsed -eq 3010) "stale logs must not credit probe usage"
Assert-True ($result.State.providerReservedUncertain -eq 414) "conservative probe allowance retained when consumption unknown (400+14)"

# 33. Entitlement failure leaves catch-up machine absent (exact ownership).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-fail-logs") | Out-Null
$result = Invoke-Campaign $dir
$calls = @($result.Calls)
Assert-True (($calls | Where-Object { $_ -match "scale count 1" }).Count -eq 0) "catch-up scale-up must not run after entitlement failure"
Assert-True (($calls | Where-Object { $_ -match "machine run" }).Count -eq 1) "only the entitlement probe machine may be launched"

# 34. Pending-run and persistent halt preserved when entitlement fails (no new pending execution).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json") -CampaignHalted $false
New-Item -ItemType File -Path (Join-Path $dir "entitlement-fail-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.pendingRun -eq $false) "entitlement failure must not create pending catch-up execution"
Assert-True ($result.State.campaignHalted -eq $true) "entitlement failure must persist campaignHalted"
Assert-True ($result.State.pendingProviderReservation -eq 0) "entitlement failure must not reserve per-run write allowance"

# 35. Missing executionId in entitlement JSON must fail closed (conservative reservation).
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-missing-exec-id") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "missing executionId must halt"
Assert-True ($result.State.providerUsed -eq 3010) "missing executionId must not credit probes"
Assert-True ($result.State.providerReservedUncertain -eq 414) "conservative probe reservation retained"

# 36. Resolved JSON with exit 1 is contradictory and must not reconcile.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-resolved-exit1") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "resolved+exit1 must halt"
Assert-True ($result.State.providerUsed -eq 3010) "contradictory exit must not credit probes"

# 37. probesUsed above allowance must retain conservative reservation.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-invalid-probes") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "invalid probe count must halt"
Assert-True ($result.State.providerUsed -eq 3010) "invalid probe count must not credit usage"
Assert-True ($result.State.providerReservedUncertain -eq 414) "invalid probe count retains allowance reservation"

# 38. Both resolved and failed JSON for same execution is contradictory.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-contradictory-events") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "contradictory events must halt"
Assert-True ($result.State.providerUsed -eq 3010) "contradictory events must not credit probes"

# 39. Machine run without authoritative id must not destroy unrelated machines.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-no-machine-id") | Out-Null
$result = Invoke-Campaign $dir
$calls = @($result.Calls)
Assert-True (($calls | Where-Object { $_ -match "machines destroy foreign-owned-9" }).Count -eq 0) "must not destroy foreign machine"
Assert-True (($calls | Where-Object { $_ -match "machines destroy ent-probe" }).Count -eq 0) "must not destroy probe without authoritative machine id"
Assert-True ($result.State.haltReason -eq "provider_entitlement_failure") "missing machine id must halt"

# 40. Successful exit 1 failure JSON still reconciles valid probesUsed.
$dir = New-TestDir
New-CampaignState (Join-Path $dir "state.json")
New-Item -ItemType File -Path (Join-Path $dir "entitlement-fail-logs") | Out-Null
$result = Invoke-Campaign $dir
Assert-True ($result.State.providerUsed -eq 3012) "exit 1 failure with probesUsed=2 must reconcile"

if ($failures.Count -gt 0) {
  Write-Output ("FAILED:`n - " + ($failures -join "`n - "))
  exit 1
}
Write-Output "PASS: catchup orchestration safeguards"
exit 0
