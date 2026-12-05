/**
 * Emits the verified bounded historical recomputation sequence (stdout JSON lines).
 * Does not mutate campaign state or call production unless env DATABASE_URL / RADAR_BRIDGE_URL is set by the operator.
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "../..");

const steps = [
  {
    step: "stale_profile_inventory",
    description: "Read-only stale/missing profile inventory (bridge behavior_profile_list_stale or postgres).",
    script: "scripts/historical/list-stale-behavior-profiles-prod.ts",
    exists: existsSync(resolve(repoRoot, "scripts/historical/list-stale-behavior-profiles-prod.ts")),
    env: {
      STALE_PROFILE_LIST_LIMIT: "200",
      STALE_PROFILE_MAX_AGE_DAYS: "45",
      STALE_PROFILE_AFTER_SECURITY_ID: "optional UUID cursor",
      STALE_PROFILE_INCLUDE_MISSING: "optional 1",
    },
    command:
      "STALE_PROFILE_LIST_LIMIT=200 npx tsx scripts/historical/list-stale-behavior-profiles-prod.ts",
  },
  {
    step: "post_market_derived_lifecycle",
    description: "Ordered post-market derived sequence (disabled unless HISTORICAL_POST_MARKET_DERIVED_ENABLED=1).",
    script: "scripts/historical/post-market-derived-lifecycle-prod.ts",
    exists: existsSync(resolve(repoRoot, "scripts/historical/post-market-derived-lifecycle-prod.ts")),
    env: {
      HISTORICAL_POST_MARKET_DERIVED_ENABLED: "0 default",
      HISTORICAL_POST_MARKET_DERIVED_EXECUTE: "required for subprocess execution",
    },
    command: "npx tsx scripts/historical/post-market-derived-lifecycle-prod.ts",
  },
  {
    step: "incremental_profile_recompute",
    description: "Bounded batches via behavior-profile-recompute-prod (same runner; increase PROFILE_MAX_BATCHES when authorized).",
    script: "scripts/historical/behavior-profile-recompute-prod.ts",
    exists: true,
    env: { PROFILE_FORCE: "0 — pilot cap forbids PROFILE_FORCE" },
    command:
      "PROFILE_BATCH_SIZE=100 PROFILE_MAX_BATCHES=20 npx tsx scripts/historical/behavior-profile-recompute-prod.ts",
  },
  {
    step: "forward_outcomes",
    description: "Forward outcome recompute (bridge only).",
    script: "scripts/historical/forward-outcomes-recompute-prod.ts",
    exists: existsSync(resolve(repoRoot, "scripts/historical/forward-outcomes-recompute-prod.ts")),
    env: {
      FORWARD_OUTCOME_BATCH_SIZE: "25",
      FORWARD_OUTCOME_MAX_BATCHES: "10",
      FORWARD_OUTCOME_AFTER_SECURITY_ID: "optional UUID cursor",
      FORWARD_OUTCOME_MAX_SECURITIES: "optional cap",
      HISTORICAL_DERIVED_EXECUTION_ID: "optional run label",
      RADAR_BRIDGE_URL: "required",
      RADAR_WORKER_SECRET: "required",
    },
    command:
      "FORWARD_OUTCOME_BATCH_SIZE=25 FORWARD_OUTCOME_MAX_BATCHES=10 npx tsx scripts/historical/forward-outcomes-recompute-prod.ts",
  },
  {
    step: "episode_event_links",
    description: "Repeat Movers / episode linkage freshness (float_turnover field on episodes).",
    script: "scripts/historical/episode-event-link-prod.ts",
    exists: existsSync(resolve(repoRoot, "scripts/historical/episode-event-link-prod.ts")),
    env: {
      EPISODE_LINK_BATCH_SIZE: "50",
      EPISODE_LINK_CANDIDATE_PAGE: "500",
      EPISODE_LINK_MAX_SECURITIES: "500",
      EPISODE_LINK_AFTER_SECURITY_ID: "optional UUID cursor",
      HISTORICAL_DERIVED_EXECUTION_ID: "optional run label",
    },
    command:
      "$env:EPISODE_LINK_MAX_SECURITIES='500'; $env:EPISODE_LINK_BATCH_SIZE='50'; npx tsx scripts/historical/episode-event-link-prod.ts",
  },
  {
    step: "repeat_movers_context",
    description: "On-read assembly only — verify via Radar bridge repeat_mover_get_context (no batch writer in repo).",
    script: "supabase/functions/radar-worker-bridge/repeat-mover-handlers.ts",
    exists: existsSync(resolve(repoRoot, "supabase/functions/radar-worker-bridge/repeat-mover-handlers.ts")),
    env: {},
    command: "Authenticated Radar Repeat Movers panel + bridge action repeat_mover_get_context",
  },
  {
    step: "coverage_verification",
    description: "After batches: spot-check computed_at on security_behavior_profiles and forward_outcomes tables via bridge/readonly SQL.",
    script: null,
    exists: true,
    env: {},
    command: "Owner readonly SQL or bridge inventory RPCs — compare max(bar_date) vs profile source_as_of",
  },
];

const gaps = [
  {
    id: "missing_intraday_bars",
    plan: "scripts/historical/intraday-reconstruction-prod.ts",
    exists: existsSync(resolve(repoRoot, "scripts/historical/intraday-reconstruction-prod.ts")),
    authorization: "Separate Polygon minute ingestion; does not authorize run #20 or clear campaign halt.",
  },
  {
    id: "missing_daily_history",
    plan: "scripts/run-historical-backfill-pilot.ts + owner campaign",
    exists: existsSync(resolve(repoRoot, "scripts/run-historical-backfill-pilot.ts")),
    authorization: "historical-backfill engine only with explicit owner campaign authorization.",
  },
];

const anomalies = [
  {
    id: "dbi_dt_session_eligibility",
    note: "Use target-session-eligibility-v2 for DBI/DT session row disputes; no standalone DBI acronym reconciler in repo.",
  },
  {
    id: "recompute_anomaly_set",
    note: "Four reported recomputation anomalies: reproduce with PROFILE_AFTER_SECURITY_ID single-security pilot before wide batch.",
  },
];

for (const step of steps) {
  console.log(JSON.stringify({ type: "freshness_step", ...step }));
}
for (const gap of gaps) {
  console.log(JSON.stringify({ type: "coverage_gap", ...gap }));
}
for (const item of anomalies) {
  console.log(JSON.stringify({ type: "deferred_anomaly", ...item }));
}

console.log(
  JSON.stringify({
    type: "policy",
    campaign_halt_preserved: true,
    run_20_authorized: false,
    profiles_preserved: 1147,
  }),
);