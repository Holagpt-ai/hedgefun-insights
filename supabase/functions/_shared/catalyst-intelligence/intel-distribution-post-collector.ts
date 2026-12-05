/**
 * Optional post-collector intel → public catalyst_events distribution dry-run (ISS-006).
 * Writes stay disabled unless operator enables CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED.
 */

import type { EnvReader } from "./http.ts";
import type { CatalystIntelStore } from "./persistence.ts";
import {
  loadIntelDistributionBundle,
  runIntelDistributionBatch,
} from "./distribution-bridge.ts";

export const CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV =
  "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED";

export const INTEL_DISTRIBUTION_MAX_EVENTS_PER_RUN = 25;

function dryRunEnabled(env: EnvReader): boolean {
  const raw = env(CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV);
  return raw === "1" || raw === "true";
}

export async function runPostCollectorIntelDistributionDryRun(input: {
  store: CatalystIntelStore;
  eventIds: readonly string[];
  env: EnvReader;
  now: Date;
}): Promise<Record<string, unknown> | null> {
  if (!dryRunEnabled(input.env)) return null;
  const unique = [...new Set(input.eventIds.filter((id) => typeof id === "string" && id.length > 0))]
    .slice(0, INTEL_DISTRIBUTION_MAX_EVENTS_PER_RUN);
  if (unique.length === 0) {
    return { mode: "dry_run", eligible: 0, projected: 0, rejected: 0, event_ids: [] };
  }

  const bundles = [];
  for (const eventId of unique) {
    const bundle = await loadIntelDistributionBundle(input.store, eventId);
    if (bundle) bundles.push(bundle);
  }

  const result = await runIntelDistributionBatch({
    bundles,
    now: input.now,
    authorization: { operatorAuthorized: true, enableWrites: false },
  });

  return {
    mode: result.mode,
    eligible: result.summary.eligible,
    projected: result.summary.projected,
    rejected: result.summary.rejected,
    skipped_collision: result.summary.skipped_collision,
    event_ids: unique,
  };
}