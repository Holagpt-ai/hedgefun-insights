/**
 * Post-market derived lifecycle planner (disabled by default).
 * Emits ordered steps; does not subprocess or mutate campaign state.
 */

import { resolvePostMarketAutomationDecision } from "@/lib/historical-derived/automation-gate";
import { buildPostMarketDerivedPlan } from "@/lib/historical-derived/post-market-derived-lifecycle";
import { loadDotEnvFiles } from "@/lib/persistence/production-database";

loadDotEnvFiles();

const decision = resolvePostMarketAutomationDecision();
const plan = buildPostMarketDerivedPlan(decision);

console.log(JSON.stringify({
  event: "post_market_derived_lifecycle",
  decision,
  plan,
  campaign_halt_preserved: true,
  run_20_authorized: false,
}));