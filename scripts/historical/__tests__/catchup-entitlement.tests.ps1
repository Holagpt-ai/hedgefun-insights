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
Assert-True (Test-EntitlementProbeMeasuredCount -MeasuredProbes 3 -ProbeAllowance 14) "valid probe count accepted"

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

if ($failures.Count -gt 0) {
  Write-Output ("FAILED:`n - " + ($failures -join "`n - "))
  exit 1
}
Write-Output "PASS: catchup entitlement safeguards"
exit 0