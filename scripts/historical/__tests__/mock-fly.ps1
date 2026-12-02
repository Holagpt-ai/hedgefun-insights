# Test double for flyctl. Records argv and returns fixture JSON from CATCHUP_TEST_DIR.
$ErrorActionPreference = "Stop"
if (-not $env:CATCHUP_TEST_DIR) { throw "CATCHUP_TEST_DIR is required" }
$dir = $env:CATCHUP_TEST_DIR
$callsPath = Join-Path $dir "fly-calls.log"
$machinesPath = Join-Path $dir "machines.json"
$secretNamesPath = Join-Path $dir "secret-names.txt"
$failScaleZero = Join-Path $dir "fail-scale-zero"
$failScaleUp = Join-Path $dir "fail-scale-up"
$failPreflight = Join-Path $dir "fail-preflight"
$successLogs = Join-Path $dir "success-logs"
$workerFailedLogs = Join-Path $dir "worker-failed-logs"
$workerFailedWritesLogs = Join-Path $dir "worker-failed-writes-logs"
$stuckEmptyLogs = Join-Path $dir "stuck-empty-logs"
$contradictoryLogs = Join-Path $dir "contradictory-exit-logs"
$terminalNoExitLogs = Join-Path $dir "terminal-no-exit-logs"
$exitNoTerminalLogs = Join-Path $dir "exit-no-terminal-logs"
$missingQueueLogs = Join-Path $dir "missing-queue-logs"
$zeroProviderLogs = Join-Path $dir "zero-provider-logs"
$malformedProviderLogs = Join-Path $dir "malformed-provider-logs"
$missingExitCodeLogs = Join-Path $dir "missing-exit-code-logs"
$terminalActiveMachineLogs = Join-Path $dir "terminal-active-machine-logs"
$stringProviderLogs = Join-Path $dir "string-provider-logs"
$unknownLogs = Join-Path $dir "unknown-logs"
$diagnosticThenFinalLogs = Join-Path $dir "diagnostic-then-final-logs"
$twoPhaseLogs = Join-Path $dir "two-phase-logs"
$twoPhaseMarker = Join-Path $dir "two-phase-marker.txt"
$entitlementProbeIdPath = Join-Path $dir "entitlement-probe-machine-id.txt"
$entitlementExecutionIdPath = Join-Path $dir "entitlement-execution-id.txt"
$entitlementProbeCompletePath = Join-Path $dir "entitlement-probe-complete.txt"
$entitlementFailLogs = Join-Path $dir "entitlement-fail-logs"
$entitlementStaleLogs = Join-Path $dir "entitlement-stale-logs"
$entitlementBudgetExhausted = Join-Path $dir "entitlement-budget-exhausted"
$failEntitlementProbeDestroy = Join-Path $dir "fail-entitlement-probe-destroy"
$entitlementNoMachineId = Join-Path $dir "entitlement-no-machine-id"
$entitlementMissingExecId = Join-Path $dir "entitlement-missing-exec-id"
$entitlementResolvedExit1 = Join-Path $dir "entitlement-resolved-exit1"
$entitlementInvalidProbes = Join-Path $dir "entitlement-invalid-probes"
$entitlementContradictoryEvents = Join-Path $dir "entitlement-contradictory-events"
$failEntitlementReconcileSave = Join-Path $dir "fail-entitlement-reconcile-save"
$entitlementForeignMachine = Join-Path $dir "entitlement-foreign-machine"
$entitlementSlowAbsent = Join-Path $dir "entitlement-slow-absent"
$entitlementSlowAbsentRemain = Join-Path $dir "entitlement-slow-absent-remain"
$entitlementSlowAbsentCount = Join-Path $dir "entitlement-slow-absent-count.txt"

if (-not (Test-Path $machinesPath)) { Set-Content -Path $machinesPath -Value "[]" -Encoding ascii }
if (-not (Test-Path $secretNamesPath)) {
  Set-Content -Path $secretNamesPath -Value "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" -Encoding ascii
}

function Get-SecretNames {
  if (-not (Test-Path $secretNamesPath)) { return @() }
  return @(Get-Content -LiteralPath $secretNamesPath | Where-Object { $_.Trim() -ne "" })
}

function Write-SecretNames([string[]]$Names) {
  if (-not $Names -or $Names.Count -eq 0) {
    Set-Content -Path $secretNamesPath -Value "" -Encoding ascii
    return
  }
  Set-Content -Path $secretNamesPath -Value ($Names -join "`n") -Encoding ascii
}

function Write-SecretsJson {
  $names = Get-SecretNames
  $items = @($names | ForEach-Object { '{"Name":"' + $_ + '"}' })
  if ($items.Count -eq 0) {
    Write-Output "[]"
  } else {
    Write-Output ("[" + ($items -join ",") + "]")
  }
}

$joinedArgs = ($args | ForEach-Object { "$_" }) -join " "
Add-Content -Path $callsPath -Value $joinedArgs

function Read-JsonFile([string]$Path) {
  return Get-Content -LiteralPath $Path -Raw
}

if ($joinedArgs -match '^releases\b') {
  Write-Output '[{"ImageRef":"registry.fly.io/test-app:deployment-test"}]'
  exit 0
}

if ($joinedArgs -match '^machine run\b') {
  if ($joinedArgs -notmatch 'resolve-entitlement-floor') {
    Write-Output "unhandled machine run (no entitlement script)"
    exit 0
  }
  if (Test-Path $entitlementBudgetExhausted) {
    Write-Output "machine run blocked (budget exhausted fixture)"
    exit 1
  }
  if (Test-Path $entitlementNoMachineId) {
    Set-Content -Path $machinesPath -Value '[{"id":"foreign-owned-9","state":"started"}]' -Encoding ascii
    Write-Output "machine started without id in output"
    exit 0
  }
  $execId = "fixture-exec"
  if ($joinedArgs -match 'HISTORICAL_ENTITLEMENT_EXECUTION_ID=([^\s]+)') {
    $execId = $Matches[1]
  }
  $probeId = "ent-probe-1"
  Set-Content -Path $entitlementProbeIdPath -Value $probeId -Encoding ascii
  Set-Content -Path $entitlementExecutionIdPath -Value $execId -Encoding ascii
  if (Test-Path $entitlementProbeCompletePath) { Remove-Item $entitlementProbeCompletePath -Force }
  if (Test-Path $entitlementForeignMachine) {
    Set-Content -Path $machinesPath -Value ('[{"id":"' + $probeId + '","state":"started"},{"id":"foreign-owned-9","state":"started"}]') -Encoding ascii
  } else {
    Set-Content -Path $machinesPath -Value ('[{"id":"' + $probeId + '","state":"started"}]') -Encoding ascii
  }
  Write-Output ('{"id":"' + $probeId + '","state":"started"}')
  exit 0
}

if ($joinedArgs -match '^machines destroy\b') {
  if (Test-Path $failEntitlementProbeDestroy) {
    Write-Output "machines destroy failed (fixture)"
    exit 1
  }
  $destroyId = $null
  if ($joinedArgs -match 'machines destroy\s+(\S+)') { $destroyId = $Matches[1] }
  if (-not $destroyId -and $args.Count -ge 3) { $destroyId = [string]$args[2] }
  $raw = (Read-JsonFile $machinesPath).Trim()
  if (Test-Path $entitlementSlowAbsent) {
    if ($destroyId) {
      Set-Content -Path $entitlementSlowAbsentRemain -Value $destroyId -Encoding ascii
      Remove-Item $entitlementSlowAbsent -Force -ErrorAction SilentlyContinue
    }
    Write-Output "machine destroyed"
    exit 0
  }
  if ($raw -and $raw -ne "[]") {
    $machines = @($raw | ConvertFrom-Json)
    $machines = @($machines | Where-Object { [string]$_.id -ne $destroyId })
    if ($machines.Count -eq 0) {
      Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
    } else {
      Set-Content -Path $machinesPath -Value ($machines | ConvertTo-Json -Compress) -Encoding ascii
    }
  }
  Write-Output "machine destroyed"
  exit 0
}

if ($joinedArgs -match '^machines list\b') {
  if (Test-Path $entitlementSlowAbsentRemain) {
    $lingerId = (Get-Content -LiteralPath $entitlementSlowAbsentRemain -Raw).Trim()
    $n = 0
    if (Test-Path $entitlementSlowAbsentCount) {
      $n = [int](Get-Content -LiteralPath $entitlementSlowAbsentCount -Raw).Trim()
    }
    $n++
    Set-Content -Path $entitlementSlowAbsentCount -Value ([string]$n) -Encoding ascii
    $raw = (Read-JsonFile $machinesPath).Trim()
    $machines = @()
    if ($raw -and $raw -ne "[]") { $machines = @($raw | ConvertFrom-Json) }
    if ($n -lt 3) {
      if (@($machines | Where-Object { [string]$_.id -eq $lingerId }).Count -eq 0) {
        $machines += [pscustomobject]@{ id = $lingerId; state = "stopped" }
      }
    } else {
      $machines = @($machines | Where-Object { [string]$_.id -ne $lingerId })
      Remove-Item $entitlementSlowAbsentRemain -Force -ErrorAction SilentlyContinue
      Remove-Item $entitlementSlowAbsentCount -Force -ErrorAction SilentlyContinue
    }
    if ($machines.Count -eq 0) {
      Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
      Write-Output "[]"
    } else {
      Set-Content -Path $machinesPath -Value ($machines | ConvertTo-Json -Compress) -Encoding ascii
      Write-Output ($machines | ConvertTo-Json -Compress)
    }
    exit 0
  }
  if (Test-Path $terminalActiveMachineLogs) {
    $rawMachines = (Read-JsonFile $machinesPath).Trim()
    if ($rawMachines -ne "[]" -and $rawMachines -ne "") {
      Write-Output '[{"id":"m1"}]'
      exit 0
    }
  }
  Write-Output (Read-JsonFile $machinesPath)
  exit 0
}

if ($joinedArgs -match '^scale count 1\b') {
  if (Test-Path $failScaleUp) {
    Write-Output "scale up failed"
    exit 1
  }
  Set-Content -Path $machinesPath -Value '[{"id":"m1"}]' -Encoding ascii
  Write-Output "scaled 1"
  exit 0
}

if ($joinedArgs -match '^scale count 0\b') {
  if (Test-Path $failScaleZero) {
    Write-Output "scale zero failed"
    exit 1
  }
  Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
  Write-Output "scaled 0"
  exit 0
}

if ($args.Count -ge 2 -and $args[0] -eq "secrets" -and $args[1] -eq "list") {
  if (Test-Path $failPreflight) {
    Write-SecretNames @()
  }
  Write-SecretsJson
  exit 0
}

if ($args.Count -ge 2 -and $args[0] -eq "secrets" -and $args[1] -eq "set") {
  $joined = $args -join " "
  $names = @(Get-SecretNames)
  if ($joined -match "HISTORICAL_CATCHUP_PREFLIGHT_ONLY=") {
    if ($names -notcontains "HISTORICAL_CATCHUP_PREFLIGHT_ONLY") { $names += "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" }
  }
  if ($joined -match "HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL=") {
    if ($names -notcontains "HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL") { $names += "HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL" }
  }
  if ($joined -match "HISTORICAL_CATCHUP_TARGET_SESSION=") {
    if ($names -notcontains "HISTORICAL_CATCHUP_TARGET_SESSION") { $names += "HISTORICAL_CATCHUP_TARGET_SESSION" }
  }
  Write-SecretNames $names
  Write-Output "secret set"
  exit 0
}

if ($args.Count -ge 2 -and $args[0] -eq "secrets" -and $args[1] -eq "unset") {
  $names = @((Get-SecretNames) | Where-Object { $_ -ne "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" })
  Write-SecretNames $names
  Write-Output "secret unset"
  exit 0
}

if ($args.Count -ge 1 -and $args[0] -eq "logs") {
  if ((Test-Path $entitlementProbeIdPath) -and (-not (Test-Path $entitlementProbeCompletePath))) {
    $probeId = (Get-Content -LiteralPath $entitlementProbeIdPath -Raw).Trim()
    $execId = "fixture-exec"
    if (Test-Path $entitlementExecutionIdPath) {
      $execId = (Get-Content -LiteralPath $entitlementExecutionIdPath -Raw).Trim()
    }
    if (Test-Path $entitlementStaleLogs) {
      Write-Output ('stale-probe {"event":"entitlement_floor_resolved","executionId":"stale-other","floor":"2021-11-29","probesUsed":99}')
      Write-Output "$probeId Main child exited normally with code: 0"
      exit 0
    }
    if (Test-Path $entitlementMissingExecId) {
      Write-Output ('{0} {{"event":"entitlement_floor_resolved","floor":"2021-11-29","probesUsed":3}}' -f $probeId)
      Write-Output "$probeId Main child exited normally with code: 0"
      exit 0
    }
    if (Test-Path $entitlementResolvedExit1) {
      Write-Output ('{0} {{"event":"entitlement_floor_resolved","executionId":"{1}","floor":"2021-11-29","probesUsed":3}}' -f $probeId, $execId)
      Write-Output "$probeId Main child exited normally with code: 1"
      exit 0
    }
    if (Test-Path $entitlementInvalidProbes) {
      Write-Output ('{0} {{"event":"entitlement_floor_resolved","executionId":"{1}","floor":"2021-11-29","probesUsed":99}}' -f $probeId, $execId)
      Write-Output "$probeId Main child exited normally with code: 0"
      Set-Content -Path $entitlementProbeCompletePath -Value "1" -Encoding ascii
      Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
      exit 0
    }
    if (Test-Path $entitlementContradictoryEvents) {
      Write-Output ('{0} {{"event":"entitlement_floor_resolved","executionId":"{1}","floor":"2021-11-29","probesUsed":3}}' -f $probeId, $execId)
      Write-Output ('{0} {{"event":"entitlement_floor_resolve_failed","executionId":"{1}","probesUsed":2,"error":"fixture contradictory","kind":"validation_failed"}}' -f $probeId, $execId)
      Write-Output "$probeId Main child exited normally with code: 0"
      exit 0
    }
    if (Test-Path $entitlementFailLogs) {
      Write-Output ('{0} {{"event":"entitlement_floor_resolve_failed","executionId":"{1}","probesUsed":2,"error":"fixture entitlement failure","kind":"validation_failed"}}' -f $probeId, $execId)
      Write-Output "$probeId Main child exited normally with code: 1"
      Set-Content -Path $entitlementProbeCompletePath -Value "1" -Encoding ascii
      Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
      exit 0
    }
    Write-Output ('{0} {{"event":"entitlement_floor_resolved","executionId":"{1}","floor":"2021-11-29","probesUsed":3}}' -f $probeId, $execId)
    Write-Output "$probeId Main child exited normally with code: 0"
    Set-Content -Path $entitlementProbeCompletePath -Value "1" -Encoding ascii
    if (Test-Path $entitlementSlowAbsent) {
      # Keep probe machine listed until destroy + poll (see machines destroy/list handlers).
    } elseif (Test-Path $entitlementForeignMachine) {
      Set-Content -Path $machinesPath -Value '[{"id":"foreign-owned-9","state":"started"}]' -Encoding ascii
    } else {
      Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
    }
    exit 0
  }
  if (Test-Path $unknownLogs) {
    Write-Output "m1 still running"
    exit 0
  }
  if (Test-Path $twoPhaseLogs) {
    if (-not (Test-Path $twoPhaseMarker)) {
      Set-Content -Path $twoPhaseMarker -Value "1" -Encoding ascii
      Write-Output 'm1 {"event":"catch_up_stop","reason":"provider_request_limit","phase":"symbol_resolution"}'
      Write-Output "m1 still running"
      exit 0
    }
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","stopReason":"provider_request_limit","batchesRun":0,"symbolsAttempted":3,"symbolsResolved":0,"eligibleSymbolsRemaining":10,"provider":{"dailyRequests":2,"referenceRequests":1,"nextPages":0},"queueAfterSymbol":"FAIL1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"FAIL1"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $diagnosticThenFinalLogs) {
    Write-Output 'm1 {"event":"catch_up_stop","reason":"queue_cycle_exhausted","queueAfterSymbol":"BKH"}'
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","stopReason":"provider_request_limit","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"CUR1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"CUR1"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $terminalNoExitLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"NOEXIT1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"NOEXIT1"}'
    Write-Output "m1 still running"
    exit 0
  }
  if (Test-Path $exitNoTerminalLogs) {
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $workerFailedLogs) {
    Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
    Write-Output 'm1 {"event":"catch_up_failed","stage":"load_completed_symbols","writeOperationsAttempted":false,"errorName":"HistoricalBridgeError","errorCode":"57014","bridgeAction":"historical_rollout_symbols_completed_at_target","bridgeStatus":502,"message":"canceling statement due to statement timeout","provider":{"dailyRequests":0,"referenceRequests":2,"http403":0,"http429":0,"nextPages":0}}'
    Write-Output "m1 canceling statement due to statement timeout"
    Write-Output "m1 Main child exited normally with code: 1"
    exit 0
  }
  if (Test-Path $workerFailedWritesLogs) {
    Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
    Write-Output 'm1 {"event":"catch_up_failed","stage":"advance_job","writeOperationsAttempted":true,"errorName":"Error","errorCode":null,"bridgeAction":null,"bridgeStatus":null,"message":"batch 1 failed","provider":{"dailyRequests":40,"referenceRequests":5,"http403":0,"http429":0,"nextPages":1}}'
    Write-Output "m1 Main child exited normally with code: 1"
    exit 0
  }
  if (Test-Path $missingQueueLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"NOQUEUE1"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $zeroProviderLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":0,"symbolsResolved":0,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":0,"referenceRequests":0,"nextPages":0},"queueAfterSymbol":"ZERO1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"ZERO1"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $missingExitCodeLogs) {
    Set-Content -Path $machinesPath -Value "[]" -Encoding ascii
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"NOEXITCODE1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"NOEXITCODE1"}'
    Write-Output "m1 Main child exited without exit code"
    exit 0
  }
  if (Test-Path $terminalActiveMachineLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"ACTIVE1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"ACTIVE1"}'
    Write-Output "m1 still running"
    exit 0
  }
  if (Test-Path $stringProviderLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":"10","referenceRequests":5,"nextPages":0},"queueAfterSymbol":"STRPROV1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"STRPROV1"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $malformedProviderLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":-1,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"BADPROV1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"BADPROV1"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $contradictoryLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","batchesRun":1,"symbolsResolved":1,"symbolsAttempted":5,"eligibleSymbolsRemaining":4000,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"BAD1"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"BAD1"}'
    Write-Output "m1 Main child exited normally with code: 1"
    exit 0
  }
  if (Test-Path $stuckEmptyLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","stopReason":"unresolvable_queue_window","batchesRun":0,"symbolsAttempted":200,"symbolsResolved":0,"symbolsSkipped":200,"eligibleSymbolsRemaining":4735,"provider":{"dailyRequests":2,"referenceRequests":400,"nextPages":0},"unresolvedDeferred":{"ambiguous_identity":149,"unsupported_ticker":51},"queueAfterSymbol":"BKH","emptyWindowFingerprint":"BKH|200|4735|ambiguous_identity:149,unsupported_ticker:51"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"BKH","emptyWindowFingerprint":"BKH|200|4735|ambiguous_identity:149,unsupported_ticker:51"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  if (Test-Path $successLogs) {
    Write-Output 'm1 {"event":"catch_up_partial_stop","outcome":"partial","eligibleSymbolsRemaining":4000,"symbolsResolved":1,"symbolsAttempted":5,"batchesRun":1,"provider":{"dailyRequests":10,"referenceRequests":5,"nextPages":0},"queueAfterSymbol":"ABC"}'
    Write-Output 'm1 {"event":"catch_up_queue_state","queueAfterSymbol":"ABC"}'
    Write-Output "m1 Main child exited normally with code: 0"
    exit 0
  }
  Write-Output "m1 still running"
  exit 0
}

Write-Output ("unhandled fly args: " + $joinedArgs)
exit 0
