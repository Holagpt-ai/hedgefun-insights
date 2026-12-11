# R07 — Real-time & 23×5 managed production activation (execution-ready)

**Engineering only until owner steps below.** Production remains on intentional **15-minute delayed** feed until verified activation.

## Preconditions (owner)

1. **Provider entitlement:** Massive/Polygon plan includes consolidated **real-time trades** (not FMV-only), quotes/aggregates as required, and **overnight 21:00–04:00 ET** session data. Run bounded probe: `runBoundedMassiveEntitlementProbe` (one REST snapshot); confirm latency during live RTH before `production_verified`.
2. **Commercial licensing:** Display/redistribution rights for customer-facing “live” labels.
3. **Exchange readiness:** `CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE` = `2026-12-07` (Sun Dec 6, 2026 21:00 ET open).

## Activation sequence

1. **Lovable secrets (Edge + shared):** `STOCKSIST_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE=2026-12-07`; `STOCKSIST_EQUITY_23X5_PROVIDER_OVERNIGHT_CONFIRMED=true` only after provider proof; `STOCKSIST_EQUITY_23X5_OWNER_AUTHORIZED=true`.
2. **Code gate:** Merge R07 PR; flip `OVERNIGHT_SCANNER_PIPELINE_READY` to `true` only in a follow-up owner-approved release (Batch 221 policy).
3. **Fly `stocksist-radar-v22-worker`:** Deploy image from merge SHA; set `MARKET_DATA_FEED_MODE` per entitlement (`delayed` until RTH latency verified, then `auto` or `realtime`); mirror 23×5 env flags on worker. Rollback **v51** / last delayed-known-good.
4. **Edge:** Deploy `sync-screener-data`, `market-data`, `radar-worker-bridge` when import closures change (URC verify at merge SHA).
5. **Feed mode:** Do not claim realtime in UI until `market_feed` telemetry shows sub-15m latency in session. Keep delayed fallback (`wss://delayed.massive.com/stocks`) in `auto`.
6. **Bounded validation:** One overnight window observation log + one RTH latency sample; no full-market regeneration campaigns.
7. **Rollback:** `MARKET_DATA_FEED_MODE=delayed`; clear 23×5 owner flags; redeploy worker **v51**; keep cron job **25** enabled for cleanup/reconcile.

## Capacity note

At unchanged publication cadence, scan-eligible hours rise ~16h → ~23h (**~43.75%** scheduler exposure). WebSocket + aggregate history load scales with symbol count and sentinel cap — no automatic Fly scale-up from engineering.

## Protected state

Ledger **92**, jobs **36**, MCP undeployed, catalyst distribution OFF, no Lovable frontend publish.