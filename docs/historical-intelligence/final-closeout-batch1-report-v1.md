# Final Closeout Batch 1 — operational report (2026-12-01)

## Verified GitHub `main`

**`550bc037a7f5a2816fd705a8bafb1b90f3215cef`** (PR **#290** merged).

## Gate status summary

| Gate | Status | Notes |
|------|--------|--------|
| **1** Recover run #18 | **PASS** | Evidence archived; local `campaign-state.nov26.json` reconciled (not committed). |
| **2** Activate PR #290 | **PASS** | Fly **v93** deployed with `scripts/historical` in image; resolver acceptance on probe machine **2026-12-01** (`floor` **2021-12-02**, **4** probes, exit **0**). Hotfix: Fly `releases -j` image parse + Dockerfile `COPY scripts/historical`. |
| **3** Preflight | **PASS** | Machine `8d04d4be941308`: `catch_up_preflight_ok`, exit **0**, floor **2021-12-02**, no `catch_up_start`; scaled to **0**. |
| **4** Runs #19–#20 | **FAIL** | Run #19 orchestration halted **`provider_entitlement_failure`** (~20s); **18/20** unchanged; **+14** conservative probe reservation (`7514` uncertain). Run #20 **NOT EXECUTED**. |
| **5** DB counts | **BLOCKED** | `SUPABASE_DB_URL` unavailable in operator environment. |
| **6** Continuity sync | **PASS** | Docs + narrow git fixes on branch `cursor/final-closeout-batch1-continuity-v1` (PR opened; **not merged**). |

## Run #18 reconciliation

**Before (authoritative, from `_campaign-nov26.jsonl`):** `executionsCompleted` **18**, `providerUsed` **9064**, `providerReservedUncertain` **10000**, `pendingRun` **true**, `campaignHalted` **true**, cursor **DTCX**.

**After (local operator checkpoint):** `lastReconciledExecutionRun` **18**, `providerUsed` **9065**, `providerReservedUncertain` **7500**, pending fields cleared, halt cleared → **16565 / 50000**.

## Fly production posture (end of batch)

| Item | Value |
|------|--------|
| Latest release | **v93** |
| Image tag | `deployment-01M8S6EMW7KBFCZNTERZ8DSTCA` |
| Digest | `sha256:24c76a02c5423a147ad0548bcaa6fed33e3eeb984301a1bcee3f73cdff20bbbf` |
| Rollback (preserved) | **v57** `deployment-01M8CCYWZQZHBNJ9FDMAP6N2CK` |
| Machines | **0** |
| Preflight | **on** (`HISTORICAL_CATCHUP_PREFLIGHT_ONLY=1`) |
| Rolling floor secret | `HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE=2021-12-02` |
| Queue cursor secret | `HISTORICAL_CATCHUP_QUEUE_AFTER_SYMBOL=DTCX` |
| Scheduler | **off** (no automation activated) |

## Campaign accounting (post batch)

| Metric | Value |
|--------|--------|
| Executions | **18 / 20** |
| Measured provider | **9065** (run #18 +1 probe reconciled; orchestrated write **not** completed) |
| Uncertain reserved | **7514** (**7500** baseline + **14** unreleased entitlement allowance after failed run #19 gate) |
| Cursor (state file) | **DTCX** |

Manual entitlement acceptance probes (Gate 2/3, **4** requests) were **not** merged into campaign JSON; owner may reconcile separately.

## Final Closeout Batch 2 (remaining)

1. Root-cause and clear run #19 **`provider_entitlement_failure`** (entitlement gate through `run-fly-catchup-campaign.ps1`).
2. Release **14** pending allowance or account measured entitlement probes per safeguards.
3. Clear `campaignHalted` after evidence-backed gate pass; execute runs **#19** and **#20** with full terminal reconciliation.
4. Read-only Supabase counts (jobs, daily rows, episodes, eligible remaining).
5. Optional behavior-profile recompute (separate authorization).
6. Merge continuity PR (Dockerfile + Fly release image parse fix) to `main` and redeploy if image hash unchanged otherwise.