# Final Closeout Batch 2A — report (2026-12-01)

## Confirmed integrated failure root cause

**Classification:** orchestration cleanup / false app-wide zero-machine assertion — **not** a Polygon provider entitlement defect.

**Evidence chain (Batch 1):**

| Path | Probe machine | Resolution | Terminal |
| --- | --- | --- | --- |
| Manual `Resolve-HistoricalEntitlementFloor` | `83d3de2a771678` | `entitlement_floor_resolved`, floor `2021-12-02`, `probesUsed` **4**, exit **0** | Script failed afterward: `expected zero machines on stocksist-historical-backfill-job (found 1)` |
| Integrated run **#19** (`run-fly-catchup-campaign.ps1`, ~20s) | (same class) | Reserve **+14** applied; **no** `probesUsed` reconcile | `provider_entitlement_failure`; **18/20** unchanged |

**Failing stage:** `Invoke-FlyEntitlementFloorResolution` **`finally`** block — unverified `fly machines destroy` (exit ignored via raw call) followed by **`Assert-ZeroFlyMachines`** while the owned probe machine was still listed. Exception bubbled to `Assert-EntitlementFloorBeforeCampaignRun` → campaign halt **`provider_entitlement_failure`** without write slot consumption.

**Corrective theme (PR #291):** verify destroy via `Invoke-FlyNative`; poll **`Wait-FlyMachineAbsent`** for **owned** probe id only; drop app-wide zero assert from probe `finally`; parse release **`ImageRef`** and ANSI Fly logs with regression fixtures.

## Safe deployment procedure

See `docs/historical-intelligence/historical-fly-deploy-safe-v1.md`. Batch 1 unintended machine: deploy-time default entry without preflight enforcement window (`8744e11a313028`, exit **1**).

## Provider accounting reconciliation (proposal — no state mutation in 2A)

Authoritative checkpoint (local, not in git): **9065** measured, **7514** uncertain (**7500** + **14** pending entitlement reserve), **18/20**, halted **`provider_entitlement_failure`**.

| Event | Estimated provider requests | Campaign policy |
| --- | ---: | --- |
| Run **#18** terminal reconcile (+1) | **1** | **In campaign** (`providerUsed`) |
| Manual acceptance entitlement (`83d3…`, 4 probes) | **4** | Operational acceptance — **document separately** unless owner merges into campaign |
| Worker preflight (`8d04d4be941308`, exit 0) | **0** (preflight-only) | **None** |
| Integrated run **#19** entitlement attempt | **0** measured reconcile; **+14** uncertain reserve held | Reserve **pending** — release only after successful gate reconcile or owner evidence |
| Deploy stray machine (`8744e11a313028`) | **≤1** (failed fast) | Operational deploy artifact — **not** a campaign execution |
| Baseline uncertain reservation | **7500** | **Preserve** |

**Proposed transition (owner review):**

| Field | Before (checkpoint) | After successful integrated entitlement + reconcile |
| --- | ---: | ---: |
| `providerUsed` | **9065** | **9069** (+4 probes on success) *or* **9065** if manual 4 kept operational-only |
| `providerReservedUncertain` | **7514** | **7500** (release **14** after measured reconcile) |
| `entitlementProbeReservationPending` | **14** | **0** |
| `campaignHalted` | **true** | **false** (separate authorization) |
| `executionsCompleted` | **18** | **18** until write run completes |

Do **not** release the **14** reservation without successful entitlement reconcile or authoritative owner sign-off.

## Operations provenance (partial)

December 1 ~**11:14 AM ET** operator screenshot (partial runtime acceptance): **106** scanner rows; six tabs healthy; ten consecutive generations published; **7/7** chunks each; **0** stranded finalize jobs; Radar checkpoint age ~**25s**; expected **15-minute** delayed Polygon feed.

| Surface | Source | Runtime identity |
| --- | --- | --- |
| GitHub `main` | Verified SHA **`550bc037…`** | **SOURCE MATCH** |
| PR **#291** branch | Continuity + entitlement fix | **SOURCE** (pending merge) |
| Historical Fly | Batch 1 evidence **v93** / digest `sha256:24c76a02…` | **RUNTIME MATCH** (read-only at batch end; **not re-queried** in 2A deploy) |
| `sync-screener-data` Edge | Last reported fingerprint `e16fba307…` (Nov 18) | **UNKNOWN** current revision |
| Radar Fly worker | Last reported **v50** | **UNKNOWN** current |
| Lovable editor SHA | Not attested this batch | **UNKNOWN** |
| GitHub → Lovable sync | Integration branch contains `main` (reported) | **SOURCE MATCH** (integration); editor **UNKNOWN** |

Attestation stub: `docs/release/manifests/attestations/batch2a.2026-12-01.partial-scanner-radar.v1.json`.

## Remaining unknowns

- Live `sync-screener-data` / Radar Fly version IDs without authenticated platform API.
- Opening-bell / after-hours / multi-day scanner acceptance (screenshot alone insufficient).
- Supabase DB counts (`SUPABASE_DB_URL` unavailable).
- Persisted ops event history / controller activation state.

## Owner authorization for historical runtime recovery

1. Merge PR **#291** and deploy historical image via **safe deploy procedure** (preflight on, zero machines).
2. Re-run integrated entitlement gate (no write) — confirm reconcile releases **14** pending reserve.
3. Authorize runs **#19–#20** with full terminal reconciliation and optional Supabase read-only counts.