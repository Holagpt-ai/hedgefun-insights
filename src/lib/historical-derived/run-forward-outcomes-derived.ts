import { recomputeForwardOutcomesForSecurity } from "@/lib/forward-outcomes/recompute-forward-outcomes-for-security";
import {
  nextExclusiveResumeCursor,
  securitiesAttemptedCount,
} from "@/lib/historical-derived/derived-runner-continuation";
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

  let listCursor: string | null = input.config.afterSecurityId;
  let lastCompletedExclusiveCursor: string | null = input.config.afterSecurityId;
  let resumeAfterSecurityId: string | null = input.config.afterSecurityId;
  let retrySecurityId: SecurityId | null = null;
  let done = false;
  let stopReason: HistoricalDerivedStopReason = "exhausted";
  const failedSecurityIds: SecurityId[] = [];
  const failureSamples: Array<{ securityId: SecurityId; error: string }> = [];
  let fatalError: unknown = null;

  const emitSummary = (): ForwardOutcomeDerivedRunResult => {
    const summary = buildHistoricalDerivedSummary({
      runner: "forward_outcomes",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: input.identityVerified ?? true,
      done: fatalError ? false : done,
      stopReason: fatalError ? "fatal" : stopReason,
      resumeAfterSecurityId: done && !fatalError ? null : resumeAfterSecurityId,
      retrySecurityId,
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
    const exitCode = fatalError ? 1 : counters.securitiesFailed > 0 ? 2 : 0;
    return { exitCode, summary };
  };

  try {
    while (counters.batchesCompleted < input.config.maxBatches) {
      const attempted = securitiesAttemptedCount({
        processed: counters.securitiesProcessed,
        skipped: counters.securitiesSkipped,
        failed: counters.securitiesFailed,
      });
      if (input.config.maxSecurities !== null && attempted >= input.config.maxSecurities) {
        stopReason = "max_securities";
        done = false;
        break;
      }

      const batchLimit = input.config.maxSecurities === null
        ? input.config.batchSize
        : Math.min(input.config.batchSize, input.config.maxSecurities - attempted);
      if (batchLimit < 1) {
        stopReason = "max_securities";
        done = false;
        break;
      }

      const candidates = await listCandidates(input.bridge, listCursor, batchLimit);
      if (candidates.length === 0) {
        done = true;
        stopReason = "exhausted";
        resumeAfterSecurityId = null;
        retrySecurityId = null;
        break;
      }

      let stoppedOnFailure = false;
      for (const candidate of candidates) {
        const securityId = candidate.security_id as SecurityId;
        const attemptedInLoop = securitiesAttemptedCount({
          processed: counters.securitiesProcessed,
          skipped: counters.securitiesSkipped,
          failed: counters.securitiesFailed,
        });
        if (input.config.maxSecurities !== null && attemptedInLoop >= input.config.maxSecurities) {
          stopReason = "max_securities";
          done = false;
          break;
        }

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

          lastCompletedExclusiveCursor = securityId;
          listCursor = securityId;
          const cursorUpdate = nextExclusiveResumeCursor(lastCompletedExclusiveCursor, null);
          resumeAfterSecurityId = cursorUpdate.resumeAfterSecurityId;
          retrySecurityId = null;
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
          const cursorUpdate = nextExclusiveResumeCursor(
            lastCompletedExclusiveCursor,
            securityId,
          );
          resumeAfterSecurityId = cursorUpdate.resumeAfterSecurityId;
          retrySecurityId = cursorUpdate.retrySecurityId;
          stopReason = "failed_security";
          done = false;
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
        retrySecurityId = null;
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
    fatalError = error;
    stopReason = "fatal";
    done = false;
  }

  const result = emitSummary();
  if (fatalError) {
    throw fatalError;
  }
  return result;
}