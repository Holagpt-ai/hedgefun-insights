# Final Closeout Batch 2C — historical orchestration release (2026-12-01)

## Verified GitHub `main` (baseline)

**`ba8669d449a2fccb4f7aa5e8b78f7c3533098a5e`** — PR **#291** merged (entitlement orchestration on `main`).

**This release (PR pending):** operator-only `Invoke-FlyNative` stderr fix + continuity; **no** worker image change; **no** production probes from git.

## Production recovery — final state

| Item | Value |
| --- | --- |
| Conservative pending retirement | **PASS** (14 retained in **7514** uncertain; **no** budget refund) |
| Integrated `-EntitlementGateOnly` | **PASS** |
| First gate attempt | **FAIL** before worker (Fly CLI stderr under `Stop`; reserve released **7528 → 7514**) |
| Successful retry | Orchestrator exit **0**; worker exit **0** |
| Machine | `0803429ad94458` |
| `executionId` | `c1e008e7606842189b011302888ca6c8` |
| `probesUsed` | **3** |
| Resolved floor | **`2021-12-02`** |
| `providerUsed` | **9068** |
| `providerReservedUncertain` | **7514** (includes permanently retained unrecoverable **14**) |
| `entitlementProbeReservationPending` | **0** |
| `executionsCompleted` | **18/20** |
| `campaignHalted` | **unchanged** (`provider_entitlement_failure`) |
| Historical writes | **none** |
| Remaining campaign budget | **33418** (`50000 − 9068 − 7514`) |
| Fly machines | **0** |
| Preflight | **on** |

Operator evidence (local, not in git): `_campaign-conservative-recovery.jsonl`, `_campaign-entitlement-gate-only.jsonl` (two `campaign_summary` lines: failed reserve at **7528/pending 14**, success at **9068/7514/pending 0**).

## Phase A (initial 2C) — evidence reconcile

**Superseded** by owner conservative retirement (no archived integrated **#19** `probesUsed`). Manual acceptance `fb64ad8f…` / **4** probes **not** credited to run **#19** reservation.

## Image compatibility (unchanged)

| Field | Value |
| --- | --- |
| Worker image | `deployment-01M8S6EMW7KBFCZNTERZ8DSTCA` |
| Digest (Batch 1) | `sha256:24c76a02c5423a147ad0548bcaa6fed33e3eeb984301a1bcee3f73cdff20bbbf` |
| Redeploy for orchestration fix | **No** — PowerShell runs on operator host |

## Git fix — `Invoke-FlyNative`

Native Fly progress on **stderr** must not terminate under `$ErrorActionPreference = 'Stop'`. Nonzero **exit codes** must still throw with stderr context preserved.

## Runs #19–#20

| Gate | Status |
| --- | --- |
| Integrated entitlement | **READY** (gate-only **PASS**) |
| Write runs | **BLOCKED** until owner clears `campaignHalted` and authorizes writes |