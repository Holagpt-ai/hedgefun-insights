# FINAL-04 — Historical Intelligence completion (source)

**Status:** Implementation in git on `cursor/final-04-historical-intelligence-completion`. **No production writes, campaign changes, or run #20** from this batch.

## Continuation env (machine-readable `event: summary`)

| Runner | Resume input | Limits |
| --- | --- | --- |
| Forward outcomes | `FORWARD_OUTCOME_AFTER_SECURITY_ID` | `FORWARD_OUTCOME_BATCH_SIZE`, `FORWARD_OUTCOME_MAX_BATCHES`, `FORWARD_OUTCOME_MAX_SECURITIES` |
| Episode-event links | `EPISODE_LINK_AFTER_SECURITY_ID` | `EPISODE_LINK_CANDIDATE_PAGE`, `EPISODE_LINK_MAX_CANDIDATE_PAGES`, `EPISODE_LINK_MAX_SECURITIES`, `EPISODE_LINK_BATCH_SIZE` |
| Stale-profile inventory | `STALE_PROFILE_AFTER_SECURITY_ID` | `STALE_PROFILE_LIST_LIMIT`, `STALE_PROFILE_MAX_AGE_DAYS` |
| Behavior profiles (existing) | `PROFILE_AFTER_SECURITY_ID` | `PROFILE_BATCH_SIZE`, `PROFILE_MAX_BATCHES`, `PROFILE_MAX_SECURITIES` |

Optional execution label: `HISTORICAL_DERIVED_EXECUTION_ID`.

Failures set `stopReason: failed_security` and `resumeAfterSecurityId` to the failed security (no silent skip past failures).

## Bridge activation (owner / Lovable)

1. Apply SQL migration `supabase/migrations/20261205140000_behavior_profile_list_stale_v1.sql` via Lovable Cloud (**next production ledger after owner-record 85** — do not assume Drizzle sequence index).
2. Deploy `radar-worker-bridge` with action `behavior_profile_list_stale`.
3. Verify read-only inventory: `npx tsx scripts/historical/list-stale-behavior-profiles-prod.ts`.

## Post-market automation (not activated)

- `HISTORICAL_POST_MARKET_DERIVED_ENABLED=1` — plan only unless execute flag set.
- `HISTORICAL_POST_MARKET_DERIVED_EXECUTE=1` — authorizes ordered subprocess execution (still respects campaign halt for incremental ingestion).
- Planner: `npx tsx scripts/historical/post-market-derived-lifecycle-prod.ts`.

## Campaign preserved

External store only; runners read halt snapshot and never mutate `campaign-state.nov26.json`. Run **#20** remains unauthorized.