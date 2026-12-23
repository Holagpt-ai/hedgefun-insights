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
  type IntelDistributionBundle,
  type IntelDistributionItemOutcome,
} from "./distribution-bridge.ts";
import {
  loadIntelDistributionPublicDedupeKeys,
  upsertIntelDistributionPublicRows,
  type IntelDistributionPublicWriteClient,
} from "./intel-distribution-public-write.ts";
import {
  classifyEvidenceProvenance,
  loadEvidenceSourceTypeMap,
} from "./intel-distribution-sec-provenance.ts";
import {
  projectIntelDistributionBundleReadiness,
  readinessPersistAuthorized,
  runIntelDistributionReadinessBatch,
} from "./intel-distribution-readiness.ts";
import { collectIntelDistributionProspectiveDedupeKeys } from "./intel-distribution-prospective-dedupe.ts";
import type { CatalystSourceType } from "./types.ts";

export const CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV =
  "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED";

export const CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV =
  "CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED";

/** Bounded batch size per bridge invocation (Batch 176). */
export const INTEL_DISTRIBUTION_BATCH_SIZE = 25;

const POLYGON_NEWS_SOURCE_KEY = "polygon-globenewswire-news";
const POLYGON_NEWS_PUBLICATION_ENV = "CATALYST_POLYGON_NEWS_PUBLICATION_ENABLED";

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

function writeStopFor(item: IntelDistributionItemOutcome): "write_failed" | "write_unconfirmed" | null {
  if (item.status === "write_failed") return "write_failed";
  if (item.status === "write_uncertain" || item.status === "projected") return "write_unconfirmed";
  return null;
}

/** Completed ids are a prefix that stops at the first unresolved candidate. */
function resolvedWritePrefix(
  batchIds: readonly string[],
  bundles: readonly IntelDistributionBundle[],
  items: readonly IntelDistributionItemOutcome[],
): {
  completed: string[];
  retry: string[];
  stopReason: "write_failed" | "write_unconfirmed" | null;
} {
  const byEventId = new Map<string, IntelDistributionItemOutcome>();
  for (let i = 0; i < bundles.length; i++) {
    const item = items[i];
    const bundle = bundles[i];
    if (item && bundle) byEventId.set(bundle.event.id, item);
  }
  const completed: string[] = [];
  for (let i = 0; i < batchIds.length; i++) {
    const eventId = batchIds[i]!;
    const item = byEventId.get(eventId);
    if (!item) {
      completed.push(eventId);
      continue;
    }
    const stopReason = writeStopFor(item);
    if (stopReason) {
      return { completed, retry: batchIds.slice(i), stopReason };
    }
    completed.push(eventId);
  }
  return { completed, retry: [], stopReason: null };
}

export async function runPostCollectorIntelDistribution(
  input: IntelDistributionPostCollectorDeps,
): Promise<Record<string, unknown> | null> {
  const globalDistributionEnabled = integrationEnabled(input.env);
  const polygonPublicationRequested = input.sourceType === "NEWS_PR"
    && input.env(POLYGON_NEWS_PUBLICATION_ENV) === "true";
  if (!globalDistributionEnabled && !polygonPublicationRequested) return null;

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

  const globalWrites = operatorAuthorized(input.env) && writesRequested(input.env);
  let polygonSourceId: string | undefined;
  if (polygonPublicationRequested && !globalWrites) {
    try {
      const sources = await input.store.listSources({ sourceKeys: [POLYGON_NEWS_SOURCE_KEY] });
      const source = sources.find((entry) =>
        entry.sourceKey === POLYGON_NEWS_SOURCE_KEY && entry.sourceType === "NEWS_PR" && entry.enabled
      );
      polygonSourceId = source?.id;
    } catch {
      return { stop_reason: "polygon_source_lookup_failed", upserted: 0 };
    }
    if (!polygonSourceId) return { stop_reason: "polygon_source_inactive", upserted: 0 };
  }
  const enableWrites = globalWrites || polygonSourceId !== undefined;
  const persistReadiness = globalDistributionEnabled && readinessPersistAuthorized(input.env);
  const sourceTypeById = await loadEvidenceSourceTypeMap(input.store);
  if (!input.publicWriteClient || !sourceTypeById) {
    return {
      mode: "dry_run",
      entrypoint: "runPostCollectorIntelDistribution",
      stop_reason: !sourceTypeById ? "evidence_provenance_unavailable" : "dedupe_unavailable",
      eligible: 0,
      projected: 0,
      duplicate: 0,
      rejected: 0,
      upserted: 0,
      readiness_persisted: false,
    };
  }
  const readiness = await runIntelDistributionReadinessBatch({
    store: input.store,
    eventIds: unique,
    now: input.now,
    sourceType: input.sourceType,
    dryRun: !persistReadiness,
    sourceTypeById,
  });
  const batchSummaries: Record<string, unknown>[] = [];
  const aggregated = {
    eligible: 0,
    projected: 0,
    rejected: 0,
    skipped_collision: 0,
    duplicate: 0,
    upserted: 0,
    dry_run: 0,
  };
  const existingKeys = new Set<string>();
  const completedEventIds: string[] = [];
  const preparedBatches: Array<{
    offset: number;
    batchIds: string[];
    bundles: NonNullable<Awaited<ReturnType<typeof loadIntelDistributionBundle>>>[];
    prospectiveKeys: string[];
  }> = [];

  for (let offset = 0; offset < unique.length; offset += INTEL_DISTRIBUTION_BATCH_SIZE) {
    const batchIds = unique.slice(offset, offset + INTEL_DISTRIBUTION_BATCH_SIZE);
    const bundles = [];
    for (const eventId of batchIds) {
      const bundle = await loadIntelDistributionBundle(input.store, eventId);
      if (!bundle) continue;
      if (polygonSourceId && (bundle.evidence.length === 0 ||
        bundle.evidence.some((evidence) => evidence.sourceId !== polygonSourceId))) continue;
      const evidenceProvenance = classifyEvidenceProvenance(bundle.evidence, sourceTypeById);
      bundles.push(
        projectIntelDistributionBundleReadiness(bundle, {
          sourceType: input.sourceType,
          now: input.now,
          evidenceProvenance,
        }),
      );
    }

    const prospectiveKeys = new Set<string>();
    for (const bundle of bundles) {
      for (const key of collectIntelDistributionProspectiveDedupeKeys(bundle)) {
        prospectiveKeys.add(key);
      }
    }
    preparedBatches.push({
      offset,
      batchIds,
      bundles,
      prospectiveKeys: [...prospectiveKeys],
    });
  }

  const resolvedBatches: Array<(typeof preparedBatches)[number] & { loaded: ReadonlySet<string> }> = [];
  for (const batch of preparedBatches) {
    const loaded = await loadIntelDistributionPublicDedupeKeys(
      input.publicWriteClient,
      batch.prospectiveKeys,
    );
    if (!loaded) {
      return {
        mode: enableWrites ? "write" : "dry_run",
        entrypoint: "runPostCollectorIntelDistribution",
        stop_reason: "dedupe_lookup_failed",
        readiness,
        eligible: aggregated.eligible,
        projected: aggregated.projected,
        duplicate: aggregated.duplicate,
        rejected: aggregated.rejected,
        skipped_collision: aggregated.skipped_collision,
        upserted: aggregated.upserted,
        readiness_persisted: persistReadiness,
        partial_completion: completedEventIds.length > 0,
        failed_batch_offset: batch.offset,
        resume_offset: completedEventIds.length,
        completed_event_ids: [...completedEventIds],
        retry_event_ids: unique.slice(completedEventIds.length),
        batches: batchSummaries,
      };
    }
    resolvedBatches.push({ ...batch, loaded });
  }

  for (const batch of resolvedBatches) {
    for (const key of batch.loaded) existingKeys.add(key);

    const result = await runIntelDistributionBatch({
      bundles: batch.bundles,
      now: input.now,
      authorization: {
        operatorAuthorized: operatorAuthorized(input.env) || polygonSourceId !== undefined,
        enableWrites,
        polygonSourceId,
      },
      existingPublicDedupeKeys: existingKeys,
      evidenceProvenanceFor: (bundle) => classifyEvidenceProvenance(bundle.evidence, sourceTypeById),
      upsert: enableWrites
        ? async (rows) => upsertIntelDistributionPublicRows(input.publicWriteClient!, rows)
        : undefined,
    });

    aggregated.eligible += result.summary.eligible;
    aggregated.projected += result.summary.projected;
    aggregated.rejected += result.summary.rejected;
    aggregated.skipped_collision += result.summary.skipped_collision;
    aggregated.duplicate += result.summary.duplicate ?? 0;
    aggregated.upserted += result.summary.upserted;
    aggregated.dry_run += result.items.filter((i) => i.status === "dry_run").length;

    const resolved = resolvedWritePrefix(batch.batchIds, batch.bundles, result.items);
    if (resolved.stopReason) {
      completedEventIds.push(...resolved.completed);
      const laterIds = resolvedBatches
        .slice(resolvedBatches.indexOf(batch) + 1)
        .flatMap((later) => later.batchIds);
      return {
        mode: "write",
        entrypoint: "runPostCollectorIntelDistribution",
        stop_reason: resolved.stopReason,
        readiness,
        eligible: aggregated.eligible,
        projected: aggregated.projected,
        duplicate: aggregated.duplicate,
        rejected: aggregated.rejected,
        skipped_collision: aggregated.skipped_collision,
        upserted: aggregated.upserted,
        readiness_persisted: persistReadiness,
        partial_completion: completedEventIds.length > 0 || aggregated.upserted > 0,
        resume_offset: completedEventIds.length,
        completed_event_ids: [...completedEventIds],
        retry_event_ids: [...resolved.retry, ...laterIds],
        batches: batchSummaries,
      };
    }

    completedEventIds.push(...resolved.completed);
    batchSummaries.push({
      offset: batch.offset,
      count: batch.batchIds.length,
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
    readiness_persisted: persistReadiness,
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