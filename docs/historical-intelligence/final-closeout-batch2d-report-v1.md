# Final Closeout Batch 2D — historical campaign completion (2026-12-01)

## Verified GitHub `main`

**`8858e0901fe1d09573a593dcc87951bf9b16fccd`** (PR **#292** merged — `Invoke-FlyNative` stderr).

## Pre-flight

| Check | Result |
| --- | --- |
| Operator `Invoke-FlyNative` fix | **Present** on workspace (`8858e090`) |
| Live checkpoint | Restored from gate-only evidence after stale repo copy (**16/BKH**); authoritative **18/DTCX** |
| Backup | `batch2d-backup-20261201-144322` (agent store) |
| Machines (pre) | **0** |
| Preflight (pre) | **on** |
| Pending entitlement | **0** |
| Budget remaining (pre-write) | **33418** |

## Halt clearance

**PASS** — `provider_entitlement_failure` cleared only (`_campaign-batch2d-halt-clear.jsonl`).

## Run #19

| Field | Value |
| --- | --- |
| Orchestrator exit | **2** (`incomplete_terminal_evidence`) |
| Machine | `827400b7394d58` |
| Entitlement `executionId` | `67c354fe15894c15b8cee77df98a8c4e` (**3** probes) |
| Worker exit | **1** |
| Terminal JSON | **None** — worker failed after `catch_up_start`; log: **statement timeout** |
| Reconciliation | **Incomplete** (`lastReconciledExecutionRun` **18**, `pendingRun` **true**) |
| Write workload | **Not reconciled** (no `catch_up_partial_stop` evidence) |

## Run #20

**NOT STARTED** — policy requires authoritative run **#19** reconciliation first.

## Provider accounting (post run #19)

| Field | Value |
| --- | --- |
| `providerUsed` | **9071** (+**3** entitlement) |
| `providerReservedUncertain` | **10014** (**7514** + **2500** pending write reserve) |
| `entitlementProbeReservationPending` | **0** |

## Campaign state

| Field | Value |
| --- | --- |
| `executionsCompleted` | **19** (slot consumed; **not** reconciled) |
| `lastReconciledExecutionRun` | **18** |
| `campaignHalted` | **true** (`incomplete_terminal_evidence`) |
| `queueAfterSymbol` | **DTCX** (unchanged) |
| Remaining budget (nominal) | **29915** (`50000 − 9071 − 10014`) |

## Posture

| Item | Value |
| --- | --- |
| Fly machines | **0** |
| Preflight | **on** (staged) |
| Scheduler | **off** |
| Image | `deployment-01M8S6EMW7KBFCZNTERZ8DSTCA` (no redeploy) |

## Historical coverage / DB

Job-reported durable writes: **not available** (no terminal worker JSON). Supabase read-only verification: **BLOCKED** (no `SUPABASE_DB_URL`). Repeat Movers activation still depends on reconciled catch-up writes.

## Classification

**BLOCKED** — one execution slot burned without reconciliation; run **#20** not authorized until run **#19** pending state is owner-resolved (reconcile or explicit recovery policy against Fly logs + DB).