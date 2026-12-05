/**
 * Incremental historical observations — plan/preflight by default.
 * Execute requires HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED=1 and does not resume campaign run #20.
 */

import { readCampaignHaltSnapshot } from "@/lib/historical-derived/campaign-halt-snapshot";
import { readHistoricalDerivedExecutionId } from "@/lib/historical-derived/historical-derived-execution-contract";
import { planIncrementalHistoricalObservations } from "@/lib/historical-derived/incremental-observations-plan";
import { loadDotEnvFiles } from "@/lib/persistence/production-database";

loadDotEnvFiles();

const campaign = readCampaignHaltSnapshot();
const targetSession = (process.env.HISTORICAL_INCREMENTAL_TARGET_SESSION ?? "2026-11-25").trim();
const maxSymbols = Number(process.env.HISTORICAL_INCREMENTAL_MAX_SYMBOLS ?? "50");
const executeAuthorized = process.env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED === "1";
const dryRun = !executeAuthorized;

const result = planIncrementalHistoricalObservations({
  targetSession,
  dryRun,
  maxSymbols: Number.isFinite(maxSymbols) ? maxSymbols : 50,
  executionId: readHistoricalDerivedExecutionId(),
  campaignHalted: campaign.campaignHalted,
  campaignHaltReason: campaign.haltReason,
});

console.log(JSON.stringify({ event: "incremental_observations", ok: result.ok, error: result.error, plan: result.plan }));

if (!result.ok) {
  process.exit(dryRun ? 0 : 2);
}