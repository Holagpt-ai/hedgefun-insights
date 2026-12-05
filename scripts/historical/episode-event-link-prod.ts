/**
 * Episode ↔ corporate event linker (bridge only).
 *
 * Continuation: EPISODE_LINK_AFTER_SECURITY_ID
 */

import { readCampaignHaltSnapshot } from "@/lib/historical-derived/campaign-halt-snapshot";
import { parseEpisodeEventLinkRunnerConfig } from "@/lib/historical-derived/episode-event-link-runner-config";
import { runEpisodeEventLinkDerived } from "@/lib/historical-derived/run-episode-event-link-derived";
import { sanitizeDerivedError } from "@/lib/historical-derived/historical-derived-execution-contract";
import {
  HistoricalBridgeClient,
  requireHistoricalBridgeConfig,
} from "@/lib/persistence/historical-bridge-client";
import { loadDotEnvFiles } from "@/lib/persistence/production-database";

loadDotEnvFiles();

const config = parseEpisodeEventLinkRunnerConfig();
const campaign = readCampaignHaltSnapshot();

async function main(): Promise<number> {
  const bridge = new HistoricalBridgeClient(requireHistoricalBridgeConfig());
  const result = await runEpisodeEventLinkDerived({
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