/**
 * Historical Forward Outcomes V1 — production batch runner (bridge only).
 *
 * Continuation: FORWARD_OUTCOME_AFTER_SECURITY_ID
 * Requires RADAR_BRIDGE_URL + RADAR_WORKER_SECRET. Never prints secrets.
 */

import { readCampaignHaltSnapshot } from "@/lib/historical-derived/campaign-halt-snapshot";
import { parseForwardOutcomeRunnerConfig } from "@/lib/historical-derived/forward-outcome-runner-config";
import { runForwardOutcomesDerived } from "@/lib/historical-derived/run-forward-outcomes-derived";
import { sanitizeDerivedError } from "@/lib/historical-derived/historical-derived-execution-contract";
import {
  HistoricalBridgeClient,
  requireHistoricalBridgeConfig,
} from "@/lib/persistence/historical-bridge-client";
import { loadDotEnvFiles } from "@/lib/persistence/production-database";

loadDotEnvFiles();

const config = parseForwardOutcomeRunnerConfig();
const campaign = readCampaignHaltSnapshot();

async function main(): Promise<number> {
  const bridge = new HistoricalBridgeClient(requireHistoricalBridgeConfig());
  const result = await runForwardOutcomesDerived({
    bridge,
    config,
    campaignHaltObserved: campaign.campaignHalted,
    campaignHaltReason: campaign.haltReason,
  });
  return result.exitCode;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(JSON.stringify({ event: "fatal", error: sanitizeDerivedError(error) }));
    process.exit(1);
  });