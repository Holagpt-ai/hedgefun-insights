/**
 * Bounded backlog distribution over stored intel events (ISS-067).
 * Read-only unless readiness-persist and public-write env gates are explicitly set.
 * Does not refetch providers and does not schedule itself.
 */

import type { EnvReader } from "./http.ts";
import type { CatalystIntelStore } from "./persistence.ts";
import type { IntelDistributionPublicWriteClient } from "./intel-distribution-public-write.ts";
import { readinessPersistAuthorized } from "./intel-distribution-readiness.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV,
  CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
  runPostCollectorIntelDistribution,
} from "./intel-distribution-post-collector.ts";
import { CATALYST_INTEL_DISTRIBUTION_WRITES_ENV } from "./distribution-bridge.ts";

export const INTEL_DISTRIBUTION_BACKLOG_DEFAULT_LIMIT = 25;
export const INTEL_DISTRIBUTION_BACKLOG_MAX_LIMIT = 100;

export type IntelDistributionBacklogCursor = {
  afterUpdatedAt: string;
  afterId: string;
};

function boundedLimit(limit: number | undefined): number {
  const requested = limit ?? INTEL_DISTRIBUTION_BACKLOG_DEFAULT_LIMIT;
  if (!Number.isFinite(requested) || requested < 1) return INTEL_DISTRIBUTION_BACKLOG_DEFAULT_LIMIT;
  return Math.min(Math.floor(requested), INTEL_DISTRIBUTION_BACKLOG_MAX_LIMIT);
}

export async function runIntelDistributionBacklog(input: {
  store: CatalystIntelStore;
  env: EnvReader;
  now: Date;
  publicWriteClient: IntelDistributionPublicWriteClient | null;
  limit?: number;
  cursor?: IntelDistributionBacklogCursor | null;
}): Promise<Record<string, unknown>> {
  const limit = boundedLimit(input.limit);
  let page: Array<{ id: string; updatedAt: string }>;
  try {
    page = await input.store.listDistributionCandidateIds({
      limit,
      afterUpdatedAt: input.cursor?.afterUpdatedAt ?? null,
      afterId: input.cursor?.afterId ?? null,
    });
  } catch {
    return {
      entrypoint: "runIntelDistributionBacklog",
      stop_reason: "candidate_page_unavailable",
      processed: 0,
      continuation: null,
      readiness_persist_authorized: false,
      public_writes_authorized: false,
    };
  }

  if (page.length === 0) {
    return {
      entrypoint: "runIntelDistributionBacklog",
      stop_reason: "backlog_exhausted",
      processed: 0,
      continuation: null,
      readiness_persist_authorized: readinessPersistAuthorized(input.env),
      public_writes_authorized: false,
    };
  }

  const evaluationEnv: EnvReader = (key) => {
    if (key === CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV) return "true";
    return input.env(key);
  };
  const distribution = await runPostCollectorIntelDistribution({
    store: input.store,
    eventIds: page.map((row) => row.id),
    env: evaluationEnv,
    now: input.now,
    publicWriteClient: input.publicWriteClient,
  });
  const last = page[page.length - 1]!;
  const writes = input.env(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
  const operator = input.env(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
  const publicWrites = (writes === "1" || writes === "true") && (operator === "1" || operator === "true");

  return {
    entrypoint: "runIntelDistributionBacklog",
    stop_reason: page.length < limit ? "page_complete" : "limit_reached",
    processed: page.length,
    limit,
    continuation: { afterUpdatedAt: last.updatedAt, afterId: last.id } satisfies IntelDistributionBacklogCursor,
    readiness_persist_authorized: readinessPersistAuthorized(input.env),
    public_writes_authorized: publicWrites,
    distribution,
  };
}
