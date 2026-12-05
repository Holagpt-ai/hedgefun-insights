import { recomputeForwardOutcomesForSecurity } from "@/lib/forward-outcomes/recompute-forward-outcomes-for-security";
import type { ForwardOutcomeRunnerConfig } from "@/lib/historical-derived/forward-outcome-runner-config";
import {
  buildHistoricalDerivedSummary,
  logDerivedEvent,
  sanitizeDerivedError,
  type HistoricalDerivedRunCounters,
  type HistoricalDerivedStopReason,
} from "@/lib/historical-derived/historical-derived-execution-contract";
import type { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";
import type { SecurityId } from "@/types/security-identity";

export interface ForwardOutcomeSecurityOutcome {
  securityId: SecurityId;
  status: "completed" | "skipped" | "failed";
  generated: number;
  applied: number;
  skippedExisting: number;
  error?: string;
}

export interface ForwardOutcomeDerivedRunResult {
  exitCode: number;
  summary: ReturnType<typeof buildHistoricalDerivedSummary>;
}

async function listCandidates(
  bridge: HistoricalBridgeClient,
  after: string | null,
  limit: number,
): Promise<Array<{ security_id: string }>> {
  const result = await bridge.call("forward_outcome_list_candidates", {
    after_security_id: after,
    limit,
  });
  const rows = Array.isArray(result.result) ? result.result as Record<string, unknown>[] : [];
  return rows.map((row) => ({ security_id: String(row.security_id) }));
}

export async function runForwardOutcomesDerived(input: {
  bridge: HistoricalBridgeClient;
  config: ForwardOutcomeRunnerConfig;
  startedAt?: number;
  identityVerified?: boolean;
  campaignHaltObserved?: boolean | null;
  campaignHaltReason?: string | null;
}): Promise<ForwardOutcomeDerivedRunResult> {
  const startedAt = input.startedAt ?? Date.now();
  const counters: HistoricalDerivedRunCounters = {
    batchesCompleted: 0,
    securitiesProcessed: 0,
    securitiesSkipped: 0,
    securitiesFailed: 0,
    recordsApplied: 0,
    recordsSkipped: 0,
    recordsGenerated: 0,
    recordsUnavailable: 0,
  };

  let cursor: string | null = input.config.afterSecurityId;
  let resumeAfterSecurityId: string | null = input.config.afterSecurityId;
  let done = false;
  let stopReason: HistoricalDerivedStopReason = "exhausted";
  const failedSecurityIds: SecurityId[] = [];
  const failureSamples: Array<{ securityId: SecurityId; error: string }> = [];

  try {
    while (counters.batchesCompleted < input.config.maxBatches) {
      if (
        input.config.maxSecurities !== null
        && counters.securitiesProcessed >= input.config.maxSecurities
      ) {
        stopReason = "max_securities";
        done = false;
        break;
      }

      const batchLimit = input.config.maxSecurities === null
        ? input.config.batchSize
        : Math.min(
          input.config.batchSize,
          input.config.maxSecurities - counters.securitiesProcessed,
        );
      if (batchLimit < 1) {
        stopReason = "max_securities";
        done = false;
        break;
      }

      const candidates = await listCandidates(input.bridge, cursor, batchLimit);
      if (candidates.length === 0) {
        done = true;
        stopReason = "exhausted";
        resumeAfterSecurityId = null;
        break;
      }

      let stoppedOnFailure = false;
      for (const candidate of candidates) {
        if (
          input.config.maxSecurities !== null
          && counters.securitiesProcessed >= input.config.maxSecurities
        ) {
          stopReason = "max_securities";
          done = false;
          break;
        }

        const securityId = candidate.security_id as SecurityId;
        try {
          const outcome = await recomputeForwardOutcomesForSecurity({
            bridge: input.bridge,
            securityId,
            refreshUnavailable: input.config.refreshUnavailable,
          });
          counters.securitiesProcessed += 1;
          counters.recordsApplied += outcome.applied;
          counters.recordsGenerated += outcome.generated;
          counters.recordsSkipped += outcome.skippedExisting;
          if (outcome.applied === 0 && outcome.generated === 0) {
            counters.securitiesSkipped += 1;
          }

          logDerivedEvent({
            event: "forward_outcome_security_done",
            executionId: input.config.executionId,
            security_id: securityId,
            generated: outcome.generated,
            applied: outcome.applied,
            skipped_existing: outcome.skippedExisting,
            status: outcome.applied > 0 ? "completed" : "skipped",
          });

          cursor = securityId;
          resumeAfterSecurityId = securityId;
        } catch (error) {
          counters.securitiesFailed += 1;
          const message = sanitizeDerivedError(error);
          if (!failedSecurityIds.includes(securityId)) {
            failedSecurityIds.push(securityId);
          }
          if (failureSamples.length < 25) {
            failureSamples.push({ securityId, error: message });
          }
          logDerivedEvent({
            event: "forward_outcome_security_failed",
            executionId: input.config.executionId,
            security_id: securityId,
            error: message,
          });
          stopReason = "failed_security";
          done = false;
          resumeAfterSecurityId = securityId;
          stoppedOnFailure = true;
          break;
        }
      }

      counters.batchesCompleted += 1;

      if (stoppedOnFailure) break;
      if (stopReason === "max_securities") break;
      if (candidates.length < batchLimit) {
        done = true;
        stopReason = "exhausted";
        resumeAfterSecurityId = null;
        break;
      }
    }

    if (
      counters.batchesCompleted >= input.config.maxBatches
      && !done
      && stopReason !== "failed_security"
      && stopReason !== "max_securities"
    ) {
      stopReason = "max_batches";
      done = false;
    }
  } catch (error) {
    stopReason = "fatal";
    done = false;
    throw error;
  }

  const summary = buildHistoricalDerivedSummary({
    runner: "forward_outcomes",
    executionId: input.config.executionId,
    transport: "bridge",
    identityVerified: input.identityVerified ?? true,
    done,
    stopReason,
    resumeAfterSecurityId: done ? null : resumeAfterSecurityId,
    counters,
    failedSecurityIds,
    failureSamples,
    campaignHaltObserved: input.campaignHaltObserved ?? null,
    campaignHaltReason: input.campaignHaltReason ?? null,
    runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    limits: {
      batchSize: input.config.batchSize,
      maxBatches: input.config.maxBatches,
      maxSecurities: input.config.maxSecurities,
      afterSecurityId: input.config.afterSecurityId,
      refreshUnavailable: input.config.refreshUnavailable,
    },
  });

  logDerivedEvent(summary);

  const exitCode = counters.securitiesFailed > 0 ? 2 : 0;
  return { exitCode, summary };
}