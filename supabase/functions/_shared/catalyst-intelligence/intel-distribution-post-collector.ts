/**
 * Optional post-collector intel → public catalyst_events distribution (ISS-006).
 * Dry-run by default; writes require operator authorization + env write gate.
 */

import type { CatalystEventRow } from "../catalyst/contract.ts";
import type { EnvReader } from "./http.ts";
import type { CatalystIntelStore } from "./persistence.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_WRITES_ENV,
  loadIntelDistributionBundle,
  runIntelDistributionBatch,
} from "./distribution-bridge.ts";
import {
  loadIntelDistributionPublicDedupeKeys,
  upsertIntelDistributionPublicRows,
  type IntelDistributionPublicWriteClient,
} from "./intel-distribution-public-write.ts";
import {
  projectIntelDistributionBundleReadiness,
  readinessPersistAuthorized,
  runIntelDistributionReadinessBatch,
} from "./intel-distribution-readiness.ts";
import type { CatalystSourceType } from "./types.ts";

export const CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV =
  "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED";

export const CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV =
  "CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED";

/** Bounded batch size per bridge invocation (Batch 176). */
export const INTEL_DISTRIBUTION_BATCH_SIZE = 25;

export type IntelDistributionPostCollectorDeps = {
  store: CatalystIntelStore;
  eventIds: readonly string[];
  env: EnvReader;
  now: Date;
  publicWriteClient?: IntelDistributionPublicWriteClient | null;
  /** Collector source type — SEC promotions are frozen. */
  sourceType?: CatalystSourceType;
};

function integrationEnabled(env: EnvReader): boolean {
  const dry = env(CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV);
  const writes = env(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
  const operator = env(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
  return dry === "1" || dry === "true" || writes === "1" || writes === "true" ||
    operator === "1" || operator === "true";
}

function operatorAuthorized(env: EnvReader): boolean {
  const raw = env(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
  return raw === "1" || raw === "true";
}

function writesRequested(env: EnvReader): boolean {
  const raw = env(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
  return raw === "1" || raw === "true";
}

export async function runPostCollectorIntelDistribution(
  input: IntelDistributionPostCollectorDeps,
): Promise<Record<string, unknown> | null> {
  if (!integrationEnabled(input.env)) return null;

  const unique = [...new Set(
    input.eventIds.filter((id) => typeof id === "string" && id.length > 0),
  )];
  if (unique.length === 0) {
    return {
      mode: "dry_run",
      entrypoint: "runPostCollectorIntelDistribution",
      eligible: 0,
      projected: 0,
      rejected: 0,
      event_ids: [],
      batches: [],
    };
  }

  const enableWrites = operatorAuthorized(input.env) && writesRequested(input.env);
  const persistReadiness = readinessPersistAuthorized(input.env);
  const readiness = await runIntelDistributionReadinessBatch({
    store: input.store,
    eventIds: unique,
    now: input.now,
    sourceType: input.sourceType,
    dryRun: !persistReadiness,
  });
  const batchSummaries: Record<string, unknown>[] = [];
  const aggregated = {
    eligible: 0,
    projected: 0,
    rejected: 0,
    skipped_collision: 0,
    upserted: 0,
    dry_run: 0,
  };
  let existingKeys: ReadonlySet<string> = new Set<string>();

  for (let offset = 0; offset < unique.length; offset += INTEL_DISTRIBUTION_BATCH_SIZE) {
    const batchIds = unique.slice(offset, offset + INTEL_DISTRIBUTION_BATCH_SIZE);
    const bundles = [];
    for (const eventId of batchIds) {
      const bundle = await loadIntelDistributionBundle(input.store, eventId);
      if (!bundle) continue;
      bundles.push(
        projectIntelDistributionBundleReadiness(bundle, {
          sourceType: input.sourceType,
          now: input.now,
        }),
      );
    }

    const result = await runIntelDistributionBatch({
      bundles,
      now: input.now,
      authorization: {
        operatorAuthorized: operatorAuthorized(input.env),
        enableWrites,
      },
      existingPublicDedupeKeys: existingKeys,
      upsert: enableWrites && input.publicWriteClient
        ? async (rows) =>
          upsertIntelDistributionPublicRows(input.publicWriteClient!, rows)
        : undefined,
    });

    if (enableWrites && input.publicWriteClient) {
      const projectedKeys = result.items
        .map((item) => ("dedupe_key" in item ? item.dedupe_key : null))
        .filter((k): k is string => typeof k === "string" && k.length > 0);
      const loaded = await loadIntelDistributionPublicDedupeKeys(
        input.publicWriteClient,
        projectedKeys,
      );
      existingKeys = new Set([...existingKeys, ...loaded]);
    }

    aggregated.eligible += result.summary.eligible;
    aggregated.projected += result.summary.projected;
    aggregated.rejected += result.summary.rejected;
    aggregated.skipped_collision += result.summary.skipped_collision;
    aggregated.upserted += result.summary.upserted;
    aggregated.dry_run += result.items.filter((i) => i.status === "dry_run").length;

    batchSummaries.push({
      offset,
      count: batchIds.length,
      mode: result.mode,
      summary: result.summary,
    });
  }

  return {
    mode: enableWrites ? "write" : "dry_run",
    entrypoint: "runPostCollectorIntelDistribution",
    readiness,
    bridge: "distribution-bridge.ts#runIntelDistributionBatch",
    write_gate_env: CATALYST_INTEL_DISTRIBUTION_WRITES_ENV,
    operator_authorization_env: CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
    total_event_ids: unique.length,
    batch_size: INTEL_DISTRIBUTION_BATCH_SIZE,
    batches: batchSummaries,
    ...aggregated,
    event_ids_processed: unique.length,
    deferred_event_ids: [],
  };
}

/** @deprecated Use runPostCollectorIntelDistribution */
export async function runPostCollectorIntelDistributionDryRun(input: {
  store: CatalystIntelStore;
  eventIds: readonly string[];
  env: EnvReader;
  now: Date;
}): Promise<Record<string, unknown> | null> {
  return await runPostCollectorIntelDistribution(input);
}

export type { CatalystEventRow };