# Automatic rolling entitlement floor (Batch follow-up — git)

## Problem

Massive five-year rolling access moves one calendar day at a time. A static Fly secret `HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE` drifts daily and can consume a campaign execution slot on worker failure (run **#18**).

## Solution

Before each campaign write iteration (before `executionsCompleted` increments):

1. **`Assert-EntitlementFloorBeforeCampaignRun`** (`scripts/historical/catchup-entitlement.ps1`)
   - Requires **zero** Fly machines (overlap guard).
   - Resolves floor via `scripts/historical/resolve-entitlement-floor.ts`:
     - Local `POLYGON_API_KEY` when present, else one-shot Fly machine with app secrets.
   - Sets `HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE` per run (existing mechanism).
   - Adds `probesUsed` to `campaign-state` `providerUsed` (bounded SPY probes).
   - Destroys ephemeral probe machines; returns to zero machines.

2. **Resolver** (`src/lib/historical-backfill/resolve-provider-entitlement-floor.ts`)
   - Reference session = **ET execution date** (`entitlementReferenceSessionForExecution`).
   - Calendar cap = `rollingFiveYearEntitlementFloorCap(referenceSession)`.
   - First U.S. **trading** day on or after cap (weekends/holidays).
   - Bounded walk forward on **timeframe** denials; fail closed on auth / 429 / 5xx.
   - Final gate: existing `validateProviderEntitlementFloor` (floor OK + prior session denied).

3. **Worker** unchanged contract: still validates env floor at `catch_up_start` (now fresh per run).

## Operational notes

- **Recurring scheduler remains off** — only manual `run-fly-catchup-campaign.ps1` / `-Execute` recurring driver.
- Stored rows before the rolling floor remain preserved (`entitlement-segments`, coverage gaps).
- Failed resolution sets `provider_entitlement_failure` halt **without** consuming a new execution slot.

## Production activation (after merge)

1. Deploy worker image only if resolver CLI must run inside image (already in repo Dockerfile context).
2. Reconcile run **#18** per `campaign-run-18-reconciliation-v1.md`.
3. Preflight, then resume campaign writes.