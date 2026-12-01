# Provider accounting — reconciliation proposal (v1.1)

**Status:** proposal only — **no** `campaign-state` mutation in Cursor assignments.

## Authoritative checkpoint

- `executionsCompleted`: **18 / 20**
- `providerUsed`: **9065**
- `providerReservedUncertain`: **7514** (**7500** + **14** `entitlementProbeReservationPending`)
- `campaignHalted`: **true** — `provider_entitlement_failure`
- Cursor: **DTCX**

## Activity ledger

| # | Activity | Impact | Bucket |
| --- | --- | ---: | --- |
| A | Run #18 | **+1** → **9065** | Campaign measured |
| B | Manual acceptance | **4** probes | Operational |
| C | Preflight worker | **0** write probes | None |
| D | Failed gate #19 | **+14** reserve, **0** reconcile | Pending hold |
| E | Deploy stray | **≤1** | Operational deploy |

**Never** credit **B** and a **new** probe for **D**. Phase A uses **archived run #19 `executionId` + probesUsed** only — see `entitlement-pending-reservation-recovery-v1.md`.

## Evidence-backed transition (owner, after Phase A with `measured=4` from archive)

| Field | Current | After Phase A |
| --- | ---: | ---: |
| `providerUsed` | **9065** | **9069** |
| `providerReservedUncertain` | **7514** | **7500** |
| `entitlementProbeReservationPending` | **14** | **0** |
| `executionsCompleted` | **18** | **18** (unchanged) |
| Baseline uncertain **7500** | preserved | preserved |

Manual **4** (B) and deploy **≤1** (E) stay **outside** campaign JSON unless separately authorized.

## If evidence insufficient

Retain **7514 / pending 14** until conservative owner release is documented — **do not** start a new integrated probe.