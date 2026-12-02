# Campaign run #18 — manual reconciliation (prepared, not applied)

> **Superseded (Dec 2, 2026) for campaign state, lock, logs and recovery:** see `historical-operational-reliability-v2.md`. Campaign state now lives in the external store (`%LOCALAPPDATA%/Stocksist/historical-campaign/<campaignId>/`), not `scripts/historical/campaign-state.nov26.json`. Do **not** restore the 16/BKH checkpoint or hand-edit state JSON; this page is a historical record.

**Machine:** `8655526f4615e8`  
**Worker exit:** `1`  
**Failure:** entitlement validation before `catch_up_start` (`2021-11-30` timeframe denial on **2026-11-30** execution date)  
**Durable writes:** none  
**Execution slot:** **consumed** (`executionsCompleted` already **18**)

## Authoritative evidence

1. Fly log: `entitlement floor 2021-11-30 is not accessible for probe symbol SPY (http=403, status=NOT_AUTHORIZED)`
2. No `catch_up_partial_stop` / `rollout_complete`, no `batch_complete`, no new `security_backfill_jobs`
3. `_campaign-nov26.jsonl` run **18**: `exitCode=1`, `reconciliationComplete=false`, `terminal=null`, `runProvider=null`
4. Orchestrator: `incomplete_terminal_evidence` → `pending_execution_unreconciled` (PR #285)

## Provider consumption (run #18)

| Component | Conservative accounting |
|-----------|-------------------------|
| Entitlement probe at floor | **1** Polygon daily aggregate request (fails before full `validateProviderEntitlementFloor` completes) |
| Catch-up workload | **0** |
| Measurable terminal `provider` JSON | **none** |

**Mandatory reconciliation:** credit **`providerUsed` + 1** for the confirmed failed entitlement probe (not the full **2500** run reservation). Do **not** omit confirmed provider consumption.

**Reservation release:** release exactly **`pendingProviderReservation` (2500)** only after evidence-backed reconciliation; preserve baseline **`providerReservedUncertain` 7500** (do not zero the uncertain reserve from run #17).

## Safe manual state transition (owner applies once)

After evidence archive, update `scripts/historical/campaign-state.nov26.json`:

| Field | Target |
|--------|--------|
| `lastReconciledExecutionRun` | **18** |
| `executionsCompleted` | **18** (unchanged) |
| `providerUsed` | **9065** (9064 + **1** confirmed probe) |
| `providerReservedUncertain` | **7500** |
| `pendingRun` | **false** |
| `pendingProviderReservation` | **0** |
| `pendingExecutionRun` | **null** |
| `pendingExecutionMachineId` | **null** |
| `campaignHalted` | **false** |
| `haltReason` / `haltedAt` | **null** |
| `queueAfterSymbol` | **`DTCX`** (unchanged) |

## Before run #19

1. Merge and deploy automatic entitlement resolution (see `automatic-entitlement-floor-v1.md`).
2. Apply this reconciliation.
3. Preflight-only machine → `catch_up_preflight_ok`.
4. Resume `run-fly-catchup-campaign.ps1` (≤ **2** slots left in the 20-run campaign).

Do **not** decrement `executionsCompleted`, zero the **7500** uncertain reserve, or advance the queue cursor without terminal evidence.