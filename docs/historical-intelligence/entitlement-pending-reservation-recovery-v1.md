# Pending entitlement reservation recovery (v1)

> **Superseded (Dec 2, 2026) for campaign state, lock, logs and recovery:** see `historical-operational-reliability-v2.md`. Campaign state now lives in the external store (`%LOCALAPPDATA%/Stocksist/historical-campaign/<campaignId>/`), not `scripts/historical/campaign-state.nov26.json`. Do **not** restore the 16/BKH checkpoint or hand-edit state JSON; this page is a historical record.

**Checkpoint (operator JSON, not in git):** `providerUsed=9065`, `providerReservedUncertain=7514` (**7500** baseline + **14** pending), `entitlementProbeReservationPending=14`, `executionsCompleted=18`, `campaignHalted=true`, cursor **DTCX**.

## Rule: never double-reserve or cross-reconcile

- `Reserve-EntitlementProbeCampaignBudget` **refuses** a new **+14** while `entitlementProbeReservationPending>0`.
- **Do not** run a **new** Fly entitlement probe and credit its `probesUsed` against the **failed run #19** reservation. A new probe is a **new** execution identity.
- **Preserve** baseline **`providerReservedUncertain=7500`** (excluding the extra **14** hold).

## Operational ledger (no double-count)

| Activity | Provider requests | Campaign JSON |
| --- | ---: | --- |
| Run #18 reconcile | **+1** measured → **9065** | **In** `providerUsed` |
| Manual acceptance (`83d3de2a771678`, 4 probes) | **4** | **Operational** — keep separate unless owner explicitly merges with documented evidence |
| Worker preflight (`8d04d4be941308`) | **0** write probes | **None** |
| Failed integrated gate #19 | **+14** reserve only; **0** reconciled | `entitlementProbeReservationPending=14` |
| Deploy stray (`8744e11a313028`) | **≤1** (exit 1) | **Operational deploy** |

## Phase A — Evidence-backed reconcile (owner, lock held, **before** any new probe)

Prerequisites:

1. Campaign lock held (same lock path as production orchestration).
2. **0** Fly machines on `stocksist-historical-backfill-job`; **abort** if any machine id is listed (do **not** destroy ambiguous machines from this runbook).
3. Archived JSON/log line from the **failed gate attempt** with matching `executionId` and **integer** `probesUsed` (or failure path `probesUsed` if exit 1 policy applies).

From repo root (example — substitute real `executionId` and measured integer from archives, **not** from a new probe):

```powershell
$ErrorActionPreference = "Stop"
. .\scripts\historical\catchup-ops.ps1
. .\scripts\historical\catchup-entitlement.ps1
$statePath = ".\scripts\historical\campaign-state.nov26.json"
$lockPath = ".\scripts\historical\.historical-catchup.lock"
$ownerId = [guid]::NewGuid().ToString("N")
if (-not (Acquire-CatchupLock -LockPath $lockPath -OwnerId $ownerId)) {
  throw "lock not available"
}
try {
  $state = Import-CatchupCampaignStateWithDefaults -StatePath $statePath
  $measured = 4   # ONLY from archived failed-run #19 entitlement logs; must be [int] evidence
  $priorExec = "<run-19-entitlement-executionId-from-archive>"
  Complete-PendingEntitlementProbeReconciliationFromEvidence `
    -State $state -StatePath $statePath `
    -MeasuredProbes $measured `
    -PriorExecutionId $priorExec `
    -EvidenceNotes "Batch 1 run #19 archived Fly logs"
} finally {
  Release-CatchupLock -LockPath $lockPath -OwnerId $ownerId
}
```

**Expected transition (if `measured=4` credited):**

| Field | Before | After Phase A |
| --- | ---: | ---: |
| `providerUsed` | **9065** | **9069** |
| `providerReservedUncertain` | **7514** | **7500** |
| `entitlementProbeReservationPending` | **14** | **0** |

If archived evidence does **not** prove integer `probesUsed`, **stop** — retain **14** pending until owner authorizes conservative release (separate procedure; **not** implemented here).

**Clearing `campaignHalted`** remains a separate owner step after Phase B passes.

## Phase B — Integrated gate-only acceptance (post-merge image, **no write slot**)

Requires `entitlementProbeReservationPending=0`. Uses production orchestration script with **no** preflight unset, **no** scale-up, **no** `executionsCompleted` increment.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\historical\run-fly-catchup-campaign.ps1 `
  -EntitlementGateOnly `
  -SingleRun `
  -StatePath .\scripts\historical\campaign-state.nov26.json `
  -LockPath .\scripts\historical\.historical-catchup.lock `
  -LogOut .\scripts\historical\_campaign-entitlement-gate-only.jsonl `
  -FlyExe fly `
  -App stocksist-historical-backfill-job `
  -ScaleSettleSeconds 0 -PollSeconds 0 -LogSettleSeconds 0 -ScaleZeroSettleSeconds 0
```

**Exit 0** = new integrated entitlement gate succeeded; confirm **0** machines and preflight still **on** before authorizing write runs **#19–#20**.

## Phase C — Write runs (separate owner authorization)

Only after Phase A + B + halt clear — use normal `run-fly-catchup-campaign.ps1` **without** `-EntitlementGateOnly`.