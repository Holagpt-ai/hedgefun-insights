# Historical Operational Reliability V2

**Status:** Source complete in git (PR on branch `claude/historical-operational-reliability-v2`). **Not deployed.** No campaign run is authorized by this document.
**Supersedes** the campaign-state, lock and recovery instructions in:
`historical-catchup-activation-procedure-v1.md`, `recurring-catchup-operations-v1.md`, `campaign-run-18-reconciliation-v1.md`, `entitlement-pending-reservation-recovery-v1.md`. Those files remain as historical records.

## Why

Run #19 (Dec 1, machine `827400b7394d58`) exposed eight operational defects:

| # | Defect | V2 fix |
| --- | --- | --- |
| 1 | Campaign state lived in `scripts/historical/campaign-state.nov26.json`, a tracked file. `git restore` (Dec 1 ~14:18) and the Dec 2 09:16 worktree reset reverted it to 16/BKH. | State lives in an **external store** outside every worktree. Scripts refuse any state, lock or log path inside a Git worktree (exit 64). The in-repo file is untracked and ignored. |
| 2 | Lock defaulted to `$PSScriptRoot`, so each of the 60+ worktrees had its own lock. | Lock defaults to `.historical-catchup.lock` **beside the state file**. Every worktree contends for one lock. |
| 3 | The atomic save deleted the `.bak` after every replace. | Every replace keeps the prior checkpoint in `<state>.backups/` (last 200 kept). |
| 4 | Nothing detected a checkpoint reverted or edited out of band. | Every save appends to `<state>.journal.jsonl` (seq, SHA-256, counters). Load and save refuse a file whose hash differs from the journal tip: `stale_or_modified_checkpoint`. No automatic reset. |
| 5 | A worker that threw printed only a message and exit 1. | Worker emits one sanitized **`catch_up_failed`** JSON event: stage, `writeOperationsAttempted`, bridge action, DB error code (e.g. `57014`), provider counters. |
| 6 | The orchestrator waited the full `MaxWaitMinutes` (52) when no terminal line arrived. | The wait ends as soon as **worker exit is confirmed** (one settle + log refetch). |
| 7 | `Invoke-RecurringHistoricalCatchup.ps1` did not pass `-LogOut`; tests appended mock `m1` records to the live `_campaign-nov26.jsonl`. | Run log defaults to `<state>.runs.jsonl` in the store and is passed through. Tests use temp directories only and assert the repo log is untouched. |
| 8 | No safe, journaled way to retire a failed execution. | Owner commands below, dry run by default, under the shared lock. |

## Store layout

Default root: `%LOCALAPPDATA%\Stocksist\historical-campaign\<campaignId>\`

```
campaign-state.nov26.json            checkpoint (only written by Save / owner commands)
campaign-state.nov26.journal.jsonl   append-only journal, one JSON line per save
campaign-state.nov26.backups\        retained prior checkpoints
campaign-state.nov26.runs.jsonl      per-run records + campaign_summary
.historical-catchup.lock             shared lock (ownerId, pid, host, cwd)
```

`-StatePath` is now **required** for `run-fly-catchup-campaign.ps1` and `Invoke-RecurringHistoricalCatchup.ps1`.

## Worker failure semantics

| Evidence | Halt reason | Pending execution | Exit |
| --- | --- | --- | --- |
| Exit confirmed + `catch_up_failed`, no terminal | `worker_failed` (new, persistent) | kept, full reservation retained, `pendingExecutionFailure` recorded | 2 |
| Exit confirmed + `catch_up_failed` + terminal | `contradictory_terminal_evidence` | kept | 2 |
| Exit confirmed, no terminal, no failure event (pre-V2 worker) | `incomplete_terminal_evidence` | kept | 2 |

A failure is **never** reconciled automatically. Provider usage in `catch_up_failed` includes entitlement-validation probes.

`catch_up_failed` appears only after the worker image is redeployed with this source. Until then, prompt termination, the store, the journal and the owner commands all still apply; a failing worker is classified `incomplete_terminal_evidence`.

## Owner commands

All run under the shared lock, print a field-level diff, and change nothing without `-Apply`. None touches Fly, Supabase, `executionsCompleted` or `queueAfterSymbol`.

### 1. Seed the store from the verified run #19 backup (one time)

Backup (read-only): `%LOCALAPPDATA%\Stocksist\historical-campaign\nov26-historical-2026-11-25\backups\run19-halted-20261201T205436Z\campaign-state.nov26.json`
SHA-256: `086d0dc5570706daba807ecb7061da2b4178096ee3eaf77fbaec6d46031c3378`

```powershell
$store = "$env:LOCALAPPDATA\Stocksist\historical-campaign\nov26-historical-2026-11-25\campaign-state.nov26.json"
$backup = "$env:LOCALAPPDATA\Stocksist\historical-campaign\nov26-historical-2026-11-25\backups\run19-halted-20261201T205436Z\campaign-state.nov26.json"
.\scripts\historical\Initialize-CatchupCampaignStore.ps1 -SourcePath $backup -StatePath $store `
  -ExpectedSha256 086d0dc5570706daba807ecb7061da2b4178096ee3eaf77fbaec6d46031c3378          # dry run
# add -Apply to write
```

Refuses a hash mismatch, an existing target or journal, and a worktree path. Copies bytes unchanged and journals `imported`.

### 2. Retire the failed execution (run #19)

Precondition checks: `pendingRun` true; run and machine id match; campaign halted; run not already reconciled or retired; reservation positive.

**Option A: Evidence.** Measured provider usage is proven (Lovable Cloud bridge / Fly log evidence). Refused if the recorded failure attempted writes, or if the measured count contradicts the worker's `catch_up_failed` counters.

```powershell
.\scripts\historical\Resolve-CatchupFailedExecution.ps1 -StatePath $store -Mode Evidence `
  -ExecutionRun 19 -MachineId 827400b7394d58 -MeasuredProviderRequests 2 `
  -EvidenceRef "<Lovable log reference>"
```

Result: `providerUsed` 9071 → **9073**, `providerReservedUncertain` 10014 → **7514**, `lastReconciledExecutionRun` 18 → **19**.

**Option B: Conservative.** Usage unproven.

```powershell
.\scripts\historical\Resolve-CatchupFailedExecution.ps1 -StatePath $store -Mode Conservative `
  -ExecutionRun 19 -MachineId 827400b7394d58 -EvidenceRef "<reason>"
```

Result: `providerUsed` **9071** and `providerReservedUncertain` **10014** unchanged; `lastReconciledExecutionRun` stays **18**.

Both options clear the `pending*` fields, append to `retiredExecutions`, journal `execution_retired`, and **keep the halt** (`incomplete_terminal_evidence`, `haltedAt` unchanged). `executionsCompleted` stays **19**, cursor stays **DTCX**.

### 3. Clear the halt (separate owner decision)

```powershell
.\scripts\historical\Clear-CatchupCampaignHalt.ps1 -StatePath $store `
  -ExpectedHaltReason incomplete_terminal_evidence -Reason "<owner decision>"
```

Refuses while an execution or entitlement probe reservation is pending, or when the halt reason differs. Clearing does **not** start a run. Run #20 still needs separate owner authorization.

### 4. Restore a checkpoint (only for a damaged store)

```powershell
.\scripts\historical\Restore-CatchupCampaignCheckpoint.ps1 -StatePath $store -BackupPath <file> `
  -ExpectedSha256 <sha> -Reason "<why>"
```

Crash window: the journal entry is appended right after the atomic replace. If the process dies between the two, the next load reports `stale_or_modified_checkpoint` (fail closed). Inspect the newest file in `.backups\` and the journal tip, then restore the intended checkpoint explicitly; the current file can be its own `-BackupPath` once its contents are verified.

A backup whose `executionsCompleted` or `providerUsed + providerReservedUncertain` is behind the journal tip (the 16/BKH revert class) is refused unless `-AllowCounterRegression` is passed with owner evidence. The replaced checkpoint is kept in `.backups\` and the restore is journaled `restored`.

## Deployables touched (none deployed)

| Change | Deploy owner | Needed for |
| --- | --- | --- |
| `scripts/historical/*.ps1` | operator workstation (git pull) | store, lock, journal, prompt termination, recovery |
| `src/lib/historical-backfill/production-rollout.ts`, `historical-bridge-client.ts` | Fly worker image `stocksist-historical-backfill-job` | `catch_up_failed` events |
| `supabase/functions/radar-worker-bridge/historical-handlers.ts` | Lovable Cloud Edge `radar-worker-bridge` | `code` / `detail` on table `persist_failed` responses |

## Tests

- `scripts/historical/__tests__/catchup-reliability-v2.tests.ps1`: 14 groups covering worktree rejection, required `-StatePath`, journal and backups, stale rejection, shared default lock, `worker_failed`, prompt termination, Evidence and Conservative retirement, run #19 option values, halt clear, store init, restore, and log isolation. Run from Vitest `catchup-ops` via `run-catchup-orchestration-vitest.mjs`.
- `src/lib/historical-backfill/__tests__/historical-catchup-failure-reporting.test.ts`: event shape and redaction, a single emit and a single close on throw, the write flag, and bridge action/code stamping.
