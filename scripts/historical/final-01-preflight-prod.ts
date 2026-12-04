import { parseBehaviorProfileRunnerConfig } from "@/lib/behavior-profile/behavior-profile-runner-config";
import {
  behaviorProfileConfigMatchesFinal01Caps,
  final01ProfileEnvFromProcess,
} from "@/lib/historical-backfill/final-01-launch-freshness-limits";
import {
  requireHistoricalBridgeConfig,
} from "@/lib/persistence/historical-bridge-client";
import {
  loadDotEnvFiles,
  requireProductionDatabaseUrl,
} from "@/lib/persistence/production-database";
import { resolveHistoricalPersistenceTransport } from "@/lib/persistence/historical-persistence";

loadDotEnvFiles();

const enforceFinal01Caps = process.env.FINAL_01_WRAPPER === "1";

const transport = resolveHistoricalPersistenceTransport();
if (transport === "bridge") {
  requireHistoricalBridgeConfig();
} else {
  requireProductionDatabaseUrl();
}

const profileConfig = parseBehaviorProfileRunnerConfig(final01ProfileEnvFromProcess());
if (enforceFinal01Caps && !behaviorProfileConfigMatchesFinal01Caps(profileConfig)) {
  throw new Error(
    "FINAL-01 wrapper profile caps must match FINAL_01_PROFILE_* limits "
    + `(batch=${profileConfig.batchSize}, maxBatches=${profileConfig.maxBatches}, `
    + `maxSecurities=${profileConfig.maxSecurities ?? "null"})`,
  );
}

console.log(JSON.stringify({
  event: "final_01_preflight_ok",
  transport,
  profile: {
    batchSize: profileConfig.batchSize,
    maxBatches: profileConfig.maxBatches,
    maxSecurities: profileConfig.maxSecurities,
    afterSecurityId: profileConfig.afterSecurityId,
    force: profileConfig.force,
  },
  resumeHint: profileConfig.afterSecurityId
    ? "PROFILE_AFTER_SECURITY_ID is set; runner continues after last successful cursor."
    : "Set PROFILE_AFTER_SECURITY_ID from prior JSON log resumeCursor to skip completed securities.",
}));