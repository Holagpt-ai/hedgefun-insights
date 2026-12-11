# R07 — Real-time & 23×5 managed production activation (execution-ready)

**Engineering only until owner steps below.** Production remains on intentional **15-minute delayed** feed until verified activation.

## Preconditions (owner)

1. **Provider entitlement (contractual):** Massive/Polygon account documentation must confirm consolidated **real-time trades** (not FMV-only), quotes, second/minute aggregates, and **overnight 21:00–04:00 ET** coverage. The bounded REST snapshot probe (`runBoundedMassiveEntitlementProbe`) returns **observational latency only** — it does **not** establish `account_entitled`, `not_entitled`, or delayed tier by itself.
2. **Commercial licensing:** Display/redistribution rights for any non-delayed customer-facing market-data labels.
3. **Exchange readiness:** `CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE` = `2026-12-07` (Sun Dec 6, 2026 21:00 ET open).
4. **Production verification:** Real-time service classification requires **all** of: verified provider entitlement, applicable commercial rights, **observation-level** latency during a valid active trading session, appropriate feed/venue coverage, and explicit customer-facing freshness semantics aligned with Stocksist publication cadence. A ten-minute-old snapshot print is **not** sufficient evidence of real-time delivery.

## Remaining provider-dependent work (not complete in R07)

- Overnight **cumulative volume** semantics and `OVERNIGHT_PROVIDER_SESSION_VOLUME_VERIFIED`
- Session-aligned qualification, comparable overnight RVOL baselines
- End-to-end overnight scanner + Radar publication acceptance
- Cross-surface observation-session accuracy
- Production overnight UAT

Keep **`OVERNIGHT_SCANNER_PIPELINE_READY=false`** and **`OVERNIGHT_PROVIDER_SESSION_VOLUME_VERIFIED=false`** until owner attestation.

**Massive snapshot note (Dec 2026):** Consult [full-market snapshot](https://massive.com/docs/rest/stocks/snapshots/full-market-snapshot) and [single-ticker snapshot](https://massive.com/docs/rest/stocks/snapshots/single-ticker-snapshot) for documented session reset semantics — for volume interpretation only, not subscription tier inference.

## Activation sequence

1. **Lovable secrets (Edge + worker):** `STOCKSIST_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE=2026-12-07`; `STOCKSIST_EQUITY_23X5_PROVIDER_OVERNIGHT_CONFIRMED=true` only after provider proof; `STOCKSIST_EQUITY_23X5_OWNER_AUTHORIZED=true`.
2. **Code gate:** Merge R07 PR; flip `OVERNIGHT_SCANNER_PIPELINE_READY` to `true` only in a follow-up owner-approved release (Batch 221 policy).
3. **Fly `stocksist-radar-v22-worker`:** Deploy image from merge SHA. **Before deploy:** record current approved worker **image digest, version, and configuration** (last attested **v52** — do not assume v51 is the rollback target). Set `MARKET_DATA_FEED_MODE` per verified entitlement (`delayed` until production verification completes).
4. **Edge:** Deploy `sync-screener-data`, `radar-worker-bridge` when import closures change (URC verify at merge SHA). `market-data` only if its closure changes.
5. **Feed mode & UI:** Preserve delayed-data customer copy until activation is verified. Distinguish **provider feed latency** from **Stocksist scanner/Radar publication cadence**. Keep delayed WebSocket fallback in `auto`.
6. **Bounded validation:** WebSocket latency samples during active RTH + one overnight transport log; no full-market regeneration campaigns.
7. **Rollback:** Restore the **captured pre-R07** worker image/config and `MARKET_DATA_FEED_MODE=delayed`; clear 23×5 owner flags; keep cron job **25** enabled for cleanup/reconcile.

## Capacity note

At unchanged publication cadence, scan-eligible hours rise ~16h → ~23h (**~43.75%** scheduler exposure). WebSocket + aggregate history load scales with symbol count and sentinel cap — no automatic Fly scale-up from engineering.

## Protected state

Ledger **92**, jobs **36**, MCP undeployed, catalyst distribution OFF, no Lovable frontend publish.