# Invoke-FlyNative stderr + exit-code regression (historical orchestration release).
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$opsRoot = Split-Path -Parent $here
. (Join-Path $opsRoot "catchup-ops.ps1")

$failures = @()
function Assert-True($Condition, $Message) {
  if (-not $Condition) { $script:failures += $Message }
}

$mock = Join-Path $here "fixtures\mock-native-fly.cmd"

# Informational stderr must not terminate under Stop; stdout JSON must remain parseable.
try {
  $out = Invoke-FlyNative -FlyExe $mock -FlyArgs @("machines", "list", "-a", "test-app", "--json")
  Assert-True ($out -match "Searching for image remotely") "stderr progress should appear in captured output"
  Assert-True ($out -match '\[\{.*"id".*\}\]') "stdout JSON should be present"
  $trimmed = $out.Trim()
  if ($trimmed -match '(\[\s*\{[\s\S]*\}\s*\])') { $trimmed = $Matches[1] }
  $parsed = $trimmed | ConvertFrom-Json
  Assert-True ($parsed[0].id -eq "mock-machine-1") "JSON command output must parse"
} catch {
  $failures += "informational stderr must not throw: $($_.Exception.Message)"
}

# Nonzero exit must fail closed with exit code in the error.
$threw = $false
$msg = ""
try {
  $null = Invoke-FlyNative -FlyExe $mock -FlyArgs @("fail", "scale", "count", "1")
} catch {
  $threw = $true
  $msg = $_.Exception.Message
}
Assert-True $threw "nonzero native exit must throw"
Assert-True ($msg -match "exit 7") "native exit code must be captured accurately"
Assert-True ($msg -match "fatal: permission denied") "stderr from failed commands must not be silently swallowed"

# Get-FlyMachines path still works with informational stderr (integration with catchup-ops).
$machines = @(Get-FlyMachines -FlyExe $mock -App "test-app")
Assert-True ($machines.Count -eq 1) "Get-FlyMachines should parse list through Invoke-FlyNative"
Assert-True ($machines[0].id -eq "mock-machine-1") "machine id from JSON list"

if ($failures.Count -gt 0) {
  $failures | ForEach-Object { Write-Host "FAIL: $_" }
  exit 1
}
Write-Host "PASS: Invoke-FlyNative stderr and exit handling"
exit 0