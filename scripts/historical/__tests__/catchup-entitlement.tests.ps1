# Focused unit/regression tests for catchup-entitlement.ps1 safeguards.
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$opsRoot = Split-Path -Parent $here
. (Join-Path $opsRoot "catchup-ops.ps1")
. (Join-Path $opsRoot "catchup-entitlement.ps1")

$failures = @()
function Assert-True($Condition, $Message) {
  if (-not $Condition) { $script:failures += $Message }
}

# 1. Missing executionId must not match resolved JSON.
$logsMissing = @"
ent-probe-1 {"event":"entitlement_floor_resolved","floor":"2021-11-29","probesUsed":3}
ent-probe-1 Main child exited normally with code: 0
"@
$parsedMissing = Get-EntitlementJsonFromMachineLogs -LogsRaw $logsMissing -MachineId "ent-probe-1" -ExecutionId "expected-exec"
Assert-True ($null -eq $parsedMissing.Resolved) "missing executionId must not be accepted"

# 2. Exact executionId required on success path.
$logsOk = @"
ent-probe-1 {"event":"entitlement_floor_resolved","executionId":"expected-exec","floor":"2021-11-29","probesUsed":3}
"@
$parsedOk = Get-EntitlementJsonFromMachineLogs -LogsRaw $logsOk -MachineId "ent-probe-1" -ExecutionId "expected-exec"
Assert-True ($null -ne $parsedOk.Resolved) "matching executionId must be accepted"

# 3. Exit code parsing returns actual integer.
$logsExit = "ent-probe-1 Main child exited normally with code: 1"
Assert-True ((Get-EntitlementProbeMachineExitCode -LogsRaw $logsExit -MachineId "ent-probe-1") -eq 1) "exit code 1 must be parsed"

# 4. Probe counts above allowance are invalid.
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes 99 -ProbeAllowance 14)) "probesUsed above allowance rejected"
Assert-True (Test-EntitlementProbeMeasuredCount -MeasuredProbes 3 -ProbeAllowance 14) "valid int probe count accepted"
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes "3" -ProbeAllowance 14)) "digit string probes rejected"
$jsonLong = '{"probesUsed":3}' | ConvertFrom-Json
Assert-True (Test-EntitlementProbeMeasuredCount -MeasuredProbes $jsonLong.probesUsed -ProbeAllowance 14) "JSON integer probes accepted"
$jsonDbl = '{"probesUsed":3.0}' | ConvertFrom-Json
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes $jsonDbl.probesUsed -ProbeAllowance 14)) "JSON fractional probes rejected"

# 5. Failed reconcile save must not double-account or double-release.
$dir = Join-Path ([System.IO.Path]::GetTempPath()) ("ent-accounting-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir | Out-Null
$env:CATCHUP_TEST_DIR = $dir
$statePath = Join-Path $dir "state.json"
$json = @"
{
  "campaignId": "test",
  "executionsCompleted": 0,
  "maxExecutions": 20,
  "providerUsed": 100,
  "providerReservedUncertain": 0,
  "maxProviderRequests": 50000,
  "queueAfterSymbol": null,
  "pendingProviderReservation": 0,
  "pendingExecutionRun": null,
  "pendingExecutionMachineId": null,
  "lastReconciledExecutionRun": null,
  "pendingRun": false,
  "campaignHalted": false,
  "haltReason": null
}
"@
Set-Content -Path $statePath -Value $json -Encoding utf8
$state = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
$allowance = 14
Reserve-EntitlementProbeCampaignBudget -State $state -ProbeAllowance $allowance
Save-CatchupCampaignStateFile -StatePath $statePath -State $state
New-Item -ItemType File -Path (Join-Path $dir "fail-state-replace") | Out-Null
$applied = $false
try {
  $applied = Apply-EntitlementProbeAccountingSafe -State $state -StatePath $statePath -ProbeAllowance $allowance -MeasuredProbes 3
} catch {
  $applied = $false
}
$onDisk = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
Assert-True (-not $applied) "reconcile save failure must not report success"
Assert-True ([int]$onDisk.providerUsed -eq 100) "failed save must not persist providerUsed increment"
Assert-True ([int]$onDisk.providerReservedUncertain -eq 14) "failed save must retain probe reservation"
Assert-True ([int]$onDisk.entitlementProbeReservationPending -eq 14) "failed save must retain pending marker"

# 6. Successful idempotent reconcile only once.
Remove-Item (Join-Path $dir "fail-state-replace") -Force -ErrorAction SilentlyContinue
$state = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
$first = Apply-EntitlementProbeAccountingSafe -State $state -StatePath $statePath -ProbeAllowance $allowance -MeasuredProbes 3
$state2 = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
$second = Apply-EntitlementProbeAccountingSafe -State $state2 -StatePath $statePath -ProbeAllowance $allowance -MeasuredProbes 3
$final = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
Assert-True $first "first reconcile must succeed"
Assert-True (-not $second) "second reconcile must refuse (no pending reservation)"
Assert-True ([int]$final.providerUsed -eq 103) "providerUsed credited once (100+3)"

# 7. Release image resolution from real-shaped releases JSON fixture.
$fixtureRoot = $here
$releasesPath = Join-Path $fixtureRoot "fixtures\fly-releases-head.json"
$releasesRaw = Get-Content -LiteralPath $releasesPath -Raw
$image = Get-LatestFlyReleaseImageRef -ReleaseJsonRaw $releasesRaw
Assert-True ($image -eq "registry.fly.io/stocksist-historical-backfill-job:deployment-01M8S6EMW7KBFCZNTERZ8DSTCA") "latest release ImageRef must be first array element"

# 8. ANSI-stripped Fly logs + app[id] prefix (production sample).
$samplePath = Join-Path $fixtureRoot "fixtures\fly-log-entitlement-resolved.sample.txt"
$sampleRaw = Get-Content -LiteralPath $samplePath -Raw
$parsedSample = Get-EntitlementJsonFromMachineLogs -LogsRaw $sampleRaw -MachineId "83d3de2a771678" -ExecutionId "fb64ad8f262b4e779f0ed53ce6a4dd6e"
Assert-True ($null -ne $parsedSample.Resolved) "ANSI Fly log sample must yield resolved JSON"
Assert-True ((Get-EntitlementProbeMachineExitCode -LogsRaw $sampleRaw -MachineId "83d3de2a771678") -eq 0) "ANSI Fly log sample must yield exit 0"

# 9. Machine run output patterns (authoritative id).
Assert-True ((Parse-FlyMachineRunMachineId -Output 'Success! A Machine has been launched, machine ID: 83d3de2a771678') -eq "83d3de2a771678") "machine ID: pattern parsed"
Assert-True ((Parse-FlyMachineRunMachineId -Output '{"id":"83d3de2a771678"}') -eq "83d3de2a771678") "json id pattern parsed"

# 10. Malformed probe counters rejected.
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes $true -ProbeAllowance 14)) "boolean probes rejected"
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes "3.5" -ProbeAllowance 14)) "fractional string probes rejected"
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes 3.5 -ProbeAllowance 14)) "fractional numeric probes rejected"
Assert-True (-not (Test-EntitlementProbeMeasuredCount -MeasuredProbes "four" -ProbeAllowance 14)) "non-numeric string probes rejected"

# 11. Owned probe cleanup tolerates unrelated machines (resolution only — not app-wide zero assert).
$dir2 = Join-Path ([System.IO.Path]::GetTempPath()) ("ent-fly-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir2 | Out-Null
$env:CATCHUP_TEST_DIR = $dir2
Set-Content -Path (Join-Path $dir2 "machines.json") -Value "[]" -Encoding ascii
Set-Content -Path (Join-Path $dir2 "secret-names.txt") -Value "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" -Encoding ascii
New-Item -ItemType File -Path (Join-Path $dir2 "entitlement-foreign-machine") | Out-Null
$mockFly = Join-Path $here "mock-fly.ps1"
$res = Invoke-FlyEntitlementFloorResolution -FlyExe $mockFly -App "test-app" -ExecutionId "iso-exec-1" -MaxWaitSeconds 5 -PollSeconds 0
Assert-True ($null -ne $res.floor) "foreign machine must not block entitlement resolution"
$callsRaw = Get-Content -LiteralPath (Join-Path $dir2 "fly-calls.log") -ErrorAction SilentlyContinue
$destroyForeign = @($callsRaw | Where-Object { $_ -match "machines destroy foreign-owned-9" })
Assert-True ($destroyForeign.Count -eq 0) "must not destroy foreign machine during probe cleanup"

# 12. Pending reservation blocks a new integrated probe.
$dir4 = Join-Path ([System.IO.Path]::GetTempPath()) ("ent-pend-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir4 | Out-Null
$statePath4 = Join-Path $dir4 "state.json"
@'
{"campaignId":"t","executionsCompleted":18,"maxExecutions":20,"providerUsed":9065,"providerReservedUncertain":7514,"maxProviderRequests":50000,"queueAfterSymbol":"DTCX","pendingProviderReservation":0,"pendingExecutionRun":null,"pendingExecutionMachineId":null,"lastReconciledExecutionRun":18,"pendingRun":false,"campaignHalted":true,"haltReason":"provider_entitlement_failure","entitlementProbeReservationPending":14}
'@ | Set-Content -Path $statePath4 -Encoding utf8
$st4 = Import-CatchupCampaignStateWithDefaults -StatePath $statePath4
$blocked = $false
try {
  Assert-EntitlementFloorBeforeCampaignRun -FlyExe $mockFly -App "test-app" -State $st4 -StatePath $statePath4 -MaxProviderPerRun 2500 -MaxCumulativeProvider 50000
} catch {
  $blocked = ($_.Exception.Message -match "entitlement_probe_reservation_pending")
}
Assert-True $blocked "pending reservation must block new probe before reserve"

# 13. Evidence-backed reconcile (no new Fly probe).
$dir5 = Join-Path ([System.IO.Path]::GetTempPath()) ("ent-ev-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir5 | Out-Null
$statePath5 = Join-Path $dir5 "state.json"
@'
{"campaignId":"t","executionsCompleted":18,"maxExecutions":20,"providerUsed":9065,"providerReservedUncertain":7514,"maxProviderRequests":50000,"queueAfterSymbol":"DTCX","pendingProviderReservation":0,"pendingExecutionRun":null,"pendingExecutionMachineId":null,"lastReconciledExecutionRun":18,"pendingRun":false,"campaignHalted":true,"haltReason":"provider_entitlement_failure","entitlementProbeReservationPending":14}
'@ | Set-Content -Path $statePath5 -Encoding utf8
$st5 = Import-CatchupCampaignStateWithDefaults -StatePath $statePath5
$measured5 = Complete-PendingEntitlementProbeReconciliationFromEvidence `
  -State $st5 -StatePath $statePath5 -MeasuredProbes 4 -PriorExecutionId "run19-archive-exec-id"
Assert-True ($measured5 -eq 4) "evidence reconcile returns measured int"
$onDisk5 = Import-CatchupCampaignStateWithDefaults -StatePath $statePath5
Assert-True ([int]$onDisk5.providerUsed -eq 9069) "evidence reconcile credits providerUsed once"
Assert-True ([int]$onDisk5.providerReservedUncertain -eq 7500) "evidence reconcile releases 14 hold to baseline 7500"
Assert-True ([int]$onDisk5.entitlementProbeReservationPending -eq 0) "pending marker cleared"

# 14. Foreign machine after owned-probe cleanup must abort before floor secret or scale.
$dir6 = Join-Path ([System.IO.Path]::GetTempPath()) ("ent-for-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir6 | Out-Null
$env:CATCHUP_TEST_DIR = $dir6
Set-Content -Path (Join-Path $dir6 "machines.json") -Value "[]" -Encoding ascii
Set-Content -Path (Join-Path $dir6 "secret-names.txt") -Value "HISTORICAL_CATCHUP_PREFLIGHT_ONLY" -Encoding ascii
New-Item -ItemType File -Path (Join-Path $dir6 "entitlement-foreign-machine") | Out-Null
$statePath6 = Join-Path $dir6 "state.json"
@'
{"campaignId":"t","executionsCompleted":3,"maxExecutions":20,"providerUsed":3010,"providerReservedUncertain":400,"maxProviderRequests":50000,"queueAfterSymbol":null,"pendingProviderReservation":0,"pendingExecutionRun":null,"pendingExecutionMachineId":null,"lastReconciledExecutionRun":3,"pendingRun":false,"campaignHalted":false,"haltReason":null,"entitlementProbeReservationPending":0}
'@ | Set-Content -Path $statePath6 -Encoding utf8
$st6 = Import-CatchupCampaignStateWithDefaults -StatePath $statePath6
$aborted = $false
try {
  $null = Assert-EntitlementFloorBeforeCampaignRun `
    -FlyExe $mockFly -App "test-app" -State $st6 -StatePath $statePath6 `
    -MaxProviderPerRun 2500 -MaxCumulativeProvider 50000
} catch {
  $aborted = ($_.Exception.Message -match "expected zero machines")
}
Assert-True $aborted "foreign overlap must abort before post-probe secret/scale"
$calls6 = @(Get-Content -LiteralPath (Join-Path $dir6 "fly-calls.log") -ErrorAction SilentlyContinue)
Assert-True (($calls6 | Where-Object { $_ -match "secrets set.*HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE" }).Count -eq 0) "must not set floor secret after overlap"
Assert-True (($calls6 | Where-Object { $_ -match "^scale count" }).Count -eq 0) "must not scale after overlap"

if ($failures.Count -gt 0) {
  Write-Output ("FAILED:`n - " + ($failures -join "`n - "))
  exit 1
}
Write-Output "PASS: catchup entitlement safeguards"
exit 0