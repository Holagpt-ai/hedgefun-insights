# Run #18 reconciliation — evidence archive (2026-12-01)

**Status:** Applied once per `campaign-run-18-reconciliation-v1.md` (Final Closeout Batch 1, Gate 1).

## Authoritative Fly evidence

| Item | Value |
|------|--------|
| App | `stocksist-historical-backfill-job` |
| Machine | `8655526f4615e8` |
| Image (at failure) | `registry.fly.io/stocksist-historical-backfill-job@sha256:f5ad8a684213ccae8519408876bed43f9edd0952b26254d61cd8a506e8ca1a70` |
| Timestamp (UTC) | **2026-11-30T16:52:49Z** |
| Worker exit | **1** (`Main child exited normally with code: 1`) |
| Failure line | `entitlement floor 2021-11-30 is not accessible for probe symbol SPY (http=403, status=NOT_AUTHORIZED)` |
| `catch_up_start` | **Absent** on machine `8655526f4615e8` (log search) |
| Terminal catch-up JSON | **None** (`terminal=null` in orchestrator log) |

## Orchestrator evidence

Source: operator log `scripts/historical/_campaign-nov26.jsonl` (local; not committed).

- Run **#17:** reconciled; cursor **DTCX**; `providerUsed` **9064**; uncertain **7500**.
- Run **#18:** `exitCode=1`, `reconciliationComplete=false`, `runProvider=null`.
- Post-run halt: `pending_execution_unreconciled` → `providerUsed` **9064**, `providerReservedUncertain` **10000** (`7500` + **2500** pending write reservation).

## Provider accounting decision

- **+1** measured request (failed entitlement validation probe).
- Release **2500** pending reservation only; retain **7500** uncertain from run #17.
- **9065 + 7500 = 16565** / 50000 budget envelope.

## Post-reconciliation campaign fields

Applied to operator `campaign-state.nov26.json` on **2026-12-01** (local checkpoint; excluded from git).