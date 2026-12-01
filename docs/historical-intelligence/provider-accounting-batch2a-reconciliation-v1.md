# Provider accounting — Batch 2A reconciliation proposal

**Status:** proposal only — **no** `campaign-state` mutation in Batch 2A.

## Authoritative checkpoint (2026-12-01)

- `executionsCompleted`: **18 / 20**
- `providerUsed`: **9065**
- `providerReservedUncertain`: **7514** (= **7500** baseline + **14** `entitlementProbeReservationPending`)
- `campaignHalted`: **true** — `provider_entitlement_failure`
- `queueAfterSymbol`: **DTCX**

## Activity ledger (avoid double-count)

| # | Activity | Machine / run | Provider impact | Campaign bucket |
| --- | --- | --- | ---: | --- |
| A | Run #18 terminal evidence | Campaign write | **+1** reconciled → **9065** | **Campaign measured** |
| B | Gate 2 manual entitlement acceptance | `83d3de2a771678` | **4** probes, exit 0 | **Operational** (not in JSON) |
| C | Gate 3 preflight | `8d04d4be941308` | **0** write probes | **None** |
| D | Gate 4 integrated entitlement (failed cleanup) | Run #19 gate | **0** reconciled; **+14** reserve | **Uncertain hold** |
| E | Deploy stray worker | `8744e11a313028` | **≤1** (exit 1, stale floor) | **Operational deploy** |

**Double-count guard:** B and D must not both credit **4** measured probes unless owner explicitly folds B into campaign JSON. D currently holds **14** allowance without measured reconcile.

## Policy interpretation

1. **Preserve** baseline **7500** uncertain reservation.
2. **Hold** additional **14** until integrated entitlement succeeds and `Apply-EntitlementProbeAccountingSafe` runs, or owner provides alternate evidence.
3. **Separate tracker** recommended for operational probes (B, E) if not merged into campaign.

## Proposed states

### State S0 (current)

```
providerUsed=9065, providerReservedUncertain=7514, entitlementProbeReservationPending=14, halted=true
```

### State S1 (after successful integrated entitlement only)

```
providerUsed=9069  // assumes 4 probes reconciled on success path
providerReservedUncertain=7500
entitlementProbeReservationPending=0
halted=false  // requires separate owner clear
```

### State S2 (operational probes kept separate)

```
providerUsed=9065  // manual 4 not merged
providerReservedUncertain=7500  // after successful gate reconcile of integrated attempt only
```

Owner chooses S1 vs S2 before clearing halt and resuming writes.