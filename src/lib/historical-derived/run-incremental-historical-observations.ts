import { readHistoricalCatchupLimitsFromEnv } from "@/config/historical-catchup.config";
import { evaluateProviderIngestionAuthorization } from "@/lib/historical-derived/campaign-ingestion-authorization";
import {
  acquireDerivedExecutionLock,
  defaultDerivedStatePath,
  readDerivedExecutionState,
  writeDerivedExecutionState,
} from "@/lib/historical-derived/derived-execution-lock";
import {
  buildHistoricalDerivedSummary,
  logDerivedEvent,
  readHistoricalDerivedExecutionId,
  sanitizeDerivedError,
  type HistoricalDerivedRunCounters,
} from "@/lib/historical-derived/historical-derived-execution-contract";
import { resolveLatestCompletedTradingSession } from "@/lib/historical-backfill/catch-up-schedule";
import {
  runHistoricalCatchUpPreflight,
  runHistoricalCatchUpRollout,
  type HistoricalCatchUpRolloutOptions,
  type ProductionRolloutResult,
} from "@/lib/historical-backfill/production-rollout";
import { validateHistoricalCatchUpTargetSession } from "@/lib/historical-backfill/production-target-date";

export type IncrementalObservationsMode = "preflight" | "execute";

export interface IncrementalObservationsConfig {
  mode: IncrementalObservationsMode;
  targetSession: string | null;
  maxSymbolsPerRun: number | null;
  now: Date;
  executionId: string | null;
  lockOwnerId: string;
}

export function resolveIncrementalObservationsConfig(
  env: NodeJS.Dict<string> = process.env,
): IncrementalObservationsConfig {
  const execute = env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED === "1"
    || env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED === "true";
  const explicitTarget = (env.HISTORICAL_INCREMENTAL_TARGET_SESSION ?? env.HISTORICAL_CATCHUP_TARGET_SESSION ?? "").trim();
  const maxRaw = (env.HISTORICAL_INCREMENTAL_MAX_SYMBOLS ?? "").trim();
  const maxSymbolsPerRun = maxRaw ? Number(maxRaw) : null;
  return {
    mode: execute ? "execute" : "preflight",
    targetSession: explicitTarget || null,
    maxSymbolsPerRun: Number.isFinite(maxSymbolsPerRun) ? maxSymbolsPerRun : null,
    now: new Date(),
    executionId: readHistoricalDerivedExecutionId(env),
    lockOwnerId: (env.HISTORICAL_DERIVED_LOCK_OWNER_ID ?? "").trim()
      || `incremental-${Date.now()}`,
  };
}

export function resolveIncrementalTargetSession(input: {
  explicitTarget: string | null;
  now: Date;
}): { ok: true; targetSession: string; completedSession: string } | { ok: false; error: string } {
  if (input.explicitTarget) {
    const validated = validateHistoricalCatchUpTargetSession({
      raw: input.explicitTarget,
      now: input.now,
    });
    if (validated.ok === false) {
      return { ok: false, error: `${validated.reason}: ${validated.detail}` };
    }
    return validated;
  }
  const latest = resolveLatestCompletedTradingSession(input.now);
  const validated = validateHistoricalCatchUpTargetSession({
    raw: latest,
    now: input.now,
  });
  if (validated.ok === false) {
    return { ok: false, error: `${validated.reason}: ${validated.detail}` };
  }
  return validated;
}

export interface IncrementalObservationsRunResult {
  exitCode: number;
  summary: ReturnType<typeof buildHistoricalDerivedSummary>;
  rollout: ProductionRolloutResult | null;
}

export async function runIncrementalHistoricalObservations(input: {
  config: IncrementalObservationsConfig;
  rolloutFn?: (options: HistoricalCatchUpRolloutOptions) => Promise<ProductionRolloutResult>;
  preflightFn?: (options: HistoricalCatchUpRolloutOptions) => Promise<{
    targetSession: string;
    completedSession: string;
  }>;
}): Promise<IncrementalObservationsRunResult> {
  const startedAt = Date.now();
  const rolloutFn = input.rolloutFn ?? runHistoricalCatchUpRollout;
  const preflightFn = input.preflightFn ?? runHistoricalCatchUpPreflight;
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

  const targetResolved = resolveIncrementalTargetSession({
    explicitTarget: input.config.targetSession,
    now: input.config.now,
  });

  const auth = evaluateProviderIngestionAuthorization();

  if (input.config.mode === "preflight") {
    if (targetResolved.ok === false) {
      const summary = buildHistoricalDerivedSummary({
        runner: "incremental_observations",
        executionId: input.config.executionId,
        transport: "dry_run",
        identityVerified: false,
        done: true,
        stopReason: "preflight_only",
        resumeAfterSecurityId: null,
        retrySecurityId: null,
        counters,
        failedSecurityIds: [],
        failureSamples: [],
        campaignHaltObserved: auth.campaignHalted,
        campaignHaltReason: auth.haltReason,
        runtimeSeconds: 0,
        limits: { mode: "preflight", targetError: targetResolved.error },
        notes: ["preflight_only"],
      });
      logDerivedEvent({ event: "incremental_observations_preflight", auth, targetError: targetResolved.error });
      logDerivedEvent(summary);
      return { exitCode: targetResolved.ok === false ? 2 : 0, summary, rollout: null };
    }
    await preflightFn({
      loadLocalEnv: true,
      targetSession: targetResolved.targetSession,
      now: input.config.now,
      limits: input.config.maxSymbolsPerRun === null
        ? undefined
        : {
          ...readHistoricalCatchupLimitsFromEnv(),
          maxSymbolsPerRun: input.config.maxSymbolsPerRun,
        },
    });
    const summary = buildHistoricalDerivedSummary({
      runner: "incremental_observations",
      executionId: input.config.executionId,
      transport: "dry_run",
      identityVerified: true,
      done: true,
      stopReason: "preflight_only",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [],
      campaignHaltObserved: auth.campaignHalted,
      campaignHaltReason: auth.haltReason,
      runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      limits: {
        mode: "preflight",
        targetSession: targetResolved.targetSession,
        authAllowed: auth.allowed,
        authBlockReason: auth.blockReason,
      },
    });
    logDerivedEvent({ event: "incremental_observations_preflight", auth, targetSession: targetResolved.targetSession });
    logDerivedEvent(summary);
    return { exitCode: 0, summary, rollout: null };
  }

  if (targetResolved.ok === false) {
    const summary = buildHistoricalDerivedSummary({
      runner: "incremental_observations",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "fatal",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [{ securityId: "target", error: targetResolved.error }],
      campaignHaltObserved: auth.campaignHalted,
      campaignHaltReason: auth.haltReason,
      runtimeSeconds: 0,
      limits: { mode: "execute" },
    });
    logDerivedEvent(summary);
    return { exitCode: 2, summary, rollout: null };
  }

  if (!auth.allowed) {
    const summary = buildHistoricalDerivedSummary({
      runner: "incremental_observations",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "campaign_ingestion_blocked",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [],
      campaignHaltObserved: auth.campaignHalted,
      campaignHaltReason: auth.haltReason,
      runtimeSeconds: 0,
      limits: {
        mode: "execute",
        blockReason: auth.blockReason,
        detail: auth.detail,
      },
    });
    logDerivedEvent(summary);
    return { exitCode: 2, summary, rollout: null };
  }

  const lock = acquireDerivedExecutionLock({
    name: "incremental-historical-observations",
    ownerId: input.config.lockOwnerId,
  });
  if ("conflict" in lock) {
    const summary = buildHistoricalDerivedSummary({
      runner: "incremental_observations",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "fatal",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [{ securityId: "lock", error: `overlap: ${lock.holder ?? "unknown"}` }],
      campaignHaltObserved: auth.campaignHalted,
      campaignHaltReason: auth.haltReason,
      runtimeSeconds: 0,
      limits: { lockPath: lock.path },
    });
    logDerivedEvent(summary);
    return { exitCode: 2, summary, rollout: null };
  }

  const statePath = defaultDerivedStatePath("incremental-historical-observations");
  try {
    const rollout = await rolloutFn({
      loadLocalEnv: true,
      targetSession: targetResolved.targetSession,
      now: input.config.now,
      limits: input.config.maxSymbolsPerRun === null
        ? readHistoricalCatchupLimitsFromEnv()
        : {
          ...readHistoricalCatchupLimitsFromEnv(),
          maxSymbolsPerRun: input.config.maxSymbolsPerRun,
        },
    });

    counters.securitiesProcessed = rollout.symbolsAttempted;
    counters.securitiesSkipped = rollout.symbolsSkipped;
    counters.recordsApplied = rollout.symbolsResolved;
    counters.batchesCompleted = rollout.batchesRun;

    const attemptedWork = rollout.symbolsAttempted > 0 || rollout.symbolsResolved > 0;
    const done = rollout.outcome === "complete" && rollout.stopReason === "none";
    writeDerivedExecutionState(statePath, {
      executionId: input.config.executionId,
      targetSession: targetResolved.targetSession,
      completedAt: new Date().toISOString(),
      rollout,
    });

    const summary = buildHistoricalDerivedSummary({
      runner: "incremental_observations",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: true,
      done: attemptedWork && done,
      stopReason: attemptedWork
        ? done ? "exhausted" : "max_securities"
        : "preflight_only",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [],
      campaignHaltObserved: auth.campaignHalted,
      campaignHaltReason: auth.haltReason,
      runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      limits: {
        targetSession: targetResolved.targetSession,
        stopReason: rollout.stopReason,
        outcome: rollout.outcome,
        eligibleRemaining: rollout.eligibleSymbolsRemaining,
      },
      notes: attemptedWork ? undefined : ["no_authorized_processing_occurred"],
    });
    logDerivedEvent(summary);
    const exitCode = rollout.symbolsAttempted > 0 ? (rollout.outcome === "complete" ? 0 : 2) : 2;
    return { exitCode, summary, rollout };
  } catch (error) {
    const summary = buildHistoricalDerivedSummary({
      runner: "incremental_observations",
      executionId: input.config.executionId,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "fatal",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [{ securityId: "rollout", error: sanitizeDerivedError(error) }],
      campaignHaltObserved: auth.campaignHalted,
      campaignHaltReason: auth.haltReason,
      runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      limits: { mode: "execute" },
    });
    logDerivedEvent(summary);
    return { exitCode: 1, summary, rollout: null };
  } finally {
    lock.release();
  }
}