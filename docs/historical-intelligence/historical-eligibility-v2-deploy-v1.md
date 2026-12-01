# Historical eligibility V2 — deployment sequence

**Migration:** `supabase/migrations/20261201210000_historical_target_session_eligibility_v2.sql`  
**Bridge:** deploy `radar-worker-bridge` with action `historical_rollout_symbols_completed_at_target`.  
**Worker/Fly:** deploy historical backfill image built from merged git SHA (uses `loadSymbolsCompletedAtTarget` via persistence).

## Order

1. Apply migration on production (**Lovable Cloud** / service-role path only).
2. Deploy Edge **`radar-worker-bridge`** (new RPC action + filtered list ordering fix).
3. Deploy Fly **`stocksist-historical-backfill-job`** worker image from same git SHA (no SQL in image required beyond migration).

## Rollback

- Worker/bridge can remain on prior revision; legacy RPC `historical_rollout_symbols_current_through` is unchanged.
- Removing the new RPC is safe only when no worker revision calls `loadSymbolsCompletedAtTarget`.

## Verification (post-deploy)

- Catch-up start logs `catch_up_start` without statement timeout in first seconds.
- Eligible remaining count drops from ~4k band without 8s API timeout.