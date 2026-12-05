import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { resolvePostMarketAutomationDecision } from "@/lib/historical-derived/automation-gate";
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
  type HistoricalDerivedRunCounters,
} from "@/lib/historical-derived/historical-derived-execution-contract";
import {
  POST_MARKET_DERIVED_STEPS,
  buildPostMarketDerivedPlan,
  type PostMarketDerivedStepId,
} from "@/lib/historical-derived/post-market-derived-lifecycle";
import { resolvePostMarketTargetTradingSession } from "@/lib/historical-derived/post-market-target-session";
import { validateStepTerminalEvidence } from "@/lib/historical-derived/post-market-step-terminal";

export type StepRunnerResult = {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
};

export type StepRunner = (input: {
  repoRoot: string;
  script: string;
  env: NodeJS.ProcessEnv;
}) => StepRunnerResult;

export function defaultStepRunner(input: {
  repoRoot: string;
  script: string;
  env: NodeJS.ProcessEnv;
}): StepRunnerResult {
  const scriptPath = resolve(input.repoRoot, input.script);
  const result = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["tsx", scriptPath],
    {
      cwd: input.repoRoot,
      env: input.env,
      encoding: "utf8",
      shell: process.platform === "win32",
    },
  );
  const stdout = typeof result.stdout === "string" ? result.stdout : "";
  const stderr = typeof result.stderr === "string" ? result.stderr : "";
  return {
    exitCode: result.status,
    signal: result.signal,
    stdout: `${stdout}\n${stderr}`,
  };
}

export interface PostMarketLifecycleState {
  executionId: string;
  targetTradingSession: string;
  lastCompletedStepId: PostMarketDerivedStepId | null;
  updatedAt: string;
}

export interface PostMarketLifecycleRunResult {
  exitCode: number;
  plan: ReturnType<typeof buildPostMarketDerivedPlan>;
  summary: ReturnType<typeof buildHistoricalDerivedSummary>;
}

export function buildPostMarketStepEnv(
  baseEnv: NodeJS.ProcessEnv,
  stepEnv: Record<string, string>,
  executionId: string,
): NodeJS.ProcessEnv {
  const env = { ...baseEnv };
  for (const [key, value] of Object.entries(stepEnv)) {
    if (value.startsWith("required")) continue;
    env[key] = value;
  }
  if (stepEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED?.startsWith("required")) {
    if (baseEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED !== undefined) {
      env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED =
        baseEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED;
    } else {
      delete env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED;
    }
  }
  env.HISTORICAL_DERIVED_EXECUTION_ID = executionId;
  return env;
}

function resolveResumeStepId(input: {
  priorState: PostMarketLifecycleState | null;
  executionId: string;
  targetTradingSession: string;
  explicitResume: PostMarketDerivedStepId | null | undefined;
}): PostMarketDerivedStepId | null {
  if (input.explicitResume) return input.explicitResume;
  if (!input.priorState) return null;
  if (input.priorState.executionId !== input.executionId) return null;
  if (input.priorState.targetTradingSession !== input.targetTradingSession) return null;
  return input.priorState.lastCompletedStepId;
}

export async function runPostMarketDerivedLifecycle(input: {
  repoRoot: string;
  env?: NodeJS.ProcessEnv;
  stepRunner?: StepRunner;
  resumeAfterStepId?: PostMarketDerivedStepId | null;
  now?: Date;
}): Promise<PostMarketLifecycleRunResult> {
  const env = input.env ?? process.env;
  const decision = resolvePostMarketAutomationDecision(env);
  const plan = buildPostMarketDerivedPlan(decision);
  const executionId = readHistoricalDerivedExecutionId(env);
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

  if (decision.mode !== "execute") {
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId,
      transport: decision.mode === "preflight" ? "dry_run" : "dry_run",
      identityVerified: false,
      done: true,
      stopReason: decision.mode === "disabled" ? "disabled" : "preflight_only",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [],
      campaignHaltObserved: decision.campaignHalted,
      campaignHaltReason: decision.haltReason,
      runtimeSeconds: 0,
      limits: { mode: decision.mode, reasons: decision.reasons.join(",") },
    });
    logDerivedEvent({ event: "post_market_derived_lifecycle", decision, plan });
    logDerivedEvent(summary);
    return { exitCode: 0, plan, summary };
  }

  const executionIdRequired = (executionId ?? "").trim();
  if (!executionIdRequired) {
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId: null,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "fatal",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [{ securityId: "execution", error: "HISTORICAL_DERIVED_EXECUTION_ID required" }],
      campaignHaltObserved: decision.campaignHalted,
      campaignHaltReason: decision.haltReason,
      runtimeSeconds: 0,
      limits: { mode: "execute" },
    });
    logDerivedEvent(summary);
    return { exitCode: 2, plan, summary };
  }

  const targetResolved = resolvePostMarketTargetTradingSession(env, input.now ?? new Date());
  if (targetResolved.ok === false) {
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId: executionIdRequired,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "fatal",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [{ securityId: "target_session", error: targetResolved.error }],
      campaignHaltObserved: decision.campaignHalted,
      campaignHaltReason: decision.haltReason,
      runtimeSeconds: 0,
      limits: { mode: "execute" },
    });
    logDerivedEvent(summary);
    return { exitCode: 2, plan, summary };
  }

  const lockOwnerId = (env.HISTORICAL_DERIVED_LOCK_OWNER_ID ?? "").trim() || `post-market-${Date.now()}`;
  const lock = acquireDerivedExecutionLock({
    name: "post-market-derived-lifecycle",
    ownerId: lockOwnerId,
    env,
  });
  if ("conflict" in lock) {
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId: executionIdRequired,
      transport: "bridge",
      identityVerified: false,
      done: false,
      stopReason: "fatal",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: [],
      failureSamples: [{ securityId: "lock", error: `overlap ${lock.holder ?? "unknown"}` }],
      campaignHaltObserved: decision.campaignHalted,
      campaignHaltReason: decision.haltReason,
      runtimeSeconds: 0,
      limits: { lockPath: lock.path },
    });
    logDerivedEvent(summary);
    return { exitCode: 2, plan, summary };
  }

  const statePath = defaultDerivedStatePath("post-market-derived-lifecycle", env);
  const priorState = readDerivedExecutionState<PostMarketLifecycleState>(statePath);
  const runner = input.stepRunner ?? defaultStepRunner;
  const startedAt = Date.now();
  const targetTradingSession = targetResolved.targetSession;
  let lastCompletedStepId = resolveResumeStepId({
    priorState,
    executionId: executionIdRequired,
    targetTradingSession,
    explicitResume: input.resumeAfterStepId,
  });
  let resumeStepId: PostMarketDerivedStepId | null = null;
  let failedStepId: PostMarketDerivedStepId | null = null;

  try {
    logDerivedEvent({
      event: "post_market_derived_lifecycle",
      decision,
      plan,
      executionId: executionIdRequired,
      targetTradingSession,
      resumeFrom: lastCompletedStepId,
      priorCheckpointDiscarded: priorState != null && (
        priorState.executionId !== executionIdRequired
        || priorState.targetTradingSession !== targetTradingSession
      ),
    });

    let resumeReached = lastCompletedStepId === null;
    for (const step of plan.steps) {
      if (!resumeReached) {
        if (step.id === lastCompletedStepId) resumeReached = true;
        continue;
      }
      if (step.skipped) {
        counters.securitiesSkipped += 1;
        continue;
      }

      const stepEnv = buildPostMarketStepEnv(env, step.defaultEnv, executionIdRequired);
      stepEnv.HISTORICAL_POST_MARKET_DERIVED_ENABLED = "1";
      stepEnv.HISTORICAL_POST_MARKET_DERIVED_EXECUTE = "1";

      const result = runner({ repoRoot: input.repoRoot, script: step.script, env: stepEnv });
      counters.batchesCompleted += 1;

      const evidence = validateStepTerminalEvidence({
        stepId: step.id,
        stdout: result.stdout,
        executionId: executionIdRequired,
        exitCode: result.exitCode,
      });

      if (evidence.ok === false) {
        failedStepId = step.id;
        resumeStepId = step.id;
        counters.securitiesFailed += 1;
        logDerivedEvent({
          event: "post_market_step_rejected",
          step_id: step.id,
          reason: evidence.error,
          executionId: executionIdRequired,
        });
        break;
      }

      lastCompletedStepId = step.id;
      counters.securitiesProcessed += 1;
      writeDerivedExecutionState(statePath, {
        executionId: executionIdRequired,
        targetTradingSession,
        lastCompletedStepId,
        updatedAt: new Date().toISOString(),
      } satisfies PostMarketLifecycleState);
    }

    const done = failedStepId === null && counters.securitiesProcessed > 0;
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId: executionIdRequired,
      transport: "bridge",
      identityVerified: true,
      done,
      stopReason: failedStepId
        ? "failed_security"
        : counters.securitiesProcessed === 0
          ? "preflight_only"
          : "exhausted",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: failedStepId ? [failedStepId] : [],
      failureSamples: failedStepId
        ? [{ securityId: failedStepId, error: "step_terminal_evidence_rejected" }]
        : [],
      campaignHaltObserved: decision.campaignHalted,
      campaignHaltReason: decision.haltReason,
      runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      limits: {
        targetTradingSession,
        lastCompletedStepId,
        resumeStepId,
        failedStepId,
      },
    });
    logDerivedEvent(summary);
    const exitCode = failedStepId ? 2 : counters.securitiesProcessed === 0 ? 0 : 0;
    return { exitCode, plan, summary };
  } finally {
    lock.release();
  }
}

/** Scheduler foundation metadata — recurring execution remains disabled in source. */
export const POST_MARKET_RECURRING_SCHEDULE_FOUNDATION = {
  enabled: false,
  timezone: "America/New_York",
  intendedLocalTime: "16:30",
  note: "Wire to external scheduler only after owner enablement; no cron installed from repo.",
  driverScript: "scripts/historical/post-market-derived-lifecycle-prod.ts",
  recurringCatchupReference: "scripts/historical/Invoke-RecurringHistoricalCatchup.ps1",
} as const;