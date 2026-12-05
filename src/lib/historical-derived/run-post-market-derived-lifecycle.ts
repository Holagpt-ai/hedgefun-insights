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

export type StepRunner = (input: {
  repoRoot: string;
  script: string;
  env: NodeJS.ProcessEnv;
}) => { exitCode: number | null; signal: NodeJS.Signals | null };

export function defaultStepRunner(input: {
  repoRoot: string;
  script: string;
  env: NodeJS.ProcessEnv;
}): { exitCode: number | null; signal: NodeJS.Signals | null } {
  const scriptPath = resolve(input.repoRoot, input.script);
  const result = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["tsx", scriptPath],
    {
      cwd: input.repoRoot,
      env: input.env,
      stdio: "inherit",
      shell: process.platform === "win32",
    },
  );
  return { exitCode: result.status, signal: result.signal };
}

export interface PostMarketLifecycleState {
  executionId: string | null;
  lastCompletedStepId: PostMarketDerivedStepId | null;
  updatedAt: string;
}

export interface PostMarketLifecycleRunResult {
  exitCode: number;
  plan: ReturnType<typeof buildPostMarketDerivedPlan>;
  summary: ReturnType<typeof buildHistoricalDerivedSummary>;
}

function buildEnvForStep(
  baseEnv: NodeJS.ProcessEnv,
  stepEnv: Record<string, string>,
): NodeJS.ProcessEnv {
  const env = { ...baseEnv };
  for (const [key, value] of Object.entries(stepEnv)) {
    if (value.startsWith("required")) continue;
    env[key] = value;
  }
  if (stepEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED?.startsWith("required")) {
    env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED = baseEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED ?? "";
  }
  return env;
}

export async function runPostMarketDerivedLifecycle(input: {
  repoRoot: string;
  env?: NodeJS.ProcessEnv;
  stepRunner?: StepRunner;
  resumeAfterStepId?: PostMarketDerivedStepId | null;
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

  const lockOwnerId = (env.HISTORICAL_DERIVED_LOCK_OWNER_ID ?? "").trim() || `post-market-${Date.now()}`;
  const lock = acquireDerivedExecutionLock({
    name: "post-market-derived-lifecycle",
    ownerId: lockOwnerId,
    env,
  });
  if ("conflict" in lock) {
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId,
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
  let lastCompletedStepId = input.resumeAfterStepId ?? priorState?.lastCompletedStepId ?? null;
  let resumeStepId: PostMarketDerivedStepId | null = null;
  let failedStepId: PostMarketDerivedStepId | null = null;

  try {
    logDerivedEvent({ event: "post_market_derived_lifecycle", decision, plan, resumeFrom: lastCompletedStepId });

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

      const stepEnv = buildEnvForStep(env, step.defaultEnv);
      stepEnv.HISTORICAL_POST_MARKET_DERIVED_ENABLED = "1";
      stepEnv.HISTORICAL_POST_MARKET_DERIVED_EXECUTE = "1";
      if (step.id === "incremental_observations") {
        stepEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED =
          env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED ?? "1";
      }

      const result = runner({ repoRoot: input.repoRoot, script: step.script, env: stepEnv });
      counters.batchesCompleted += 1;
      if (result.exitCode !== 0) {
        failedStepId = step.id;
        resumeStepId = step.id;
        counters.securitiesFailed += 1;
        break;
      }
      lastCompletedStepId = step.id;
      counters.securitiesProcessed += 1;
      writeDerivedExecutionState(statePath, {
        executionId,
        lastCompletedStepId,
        updatedAt: new Date().toISOString(),
      } satisfies PostMarketLifecycleState);
    }

    const done = failedStepId === null;
    const summary = buildHistoricalDerivedSummary({
      runner: "post_market_lifecycle",
      executionId,
      transport: "bridge",
      identityVerified: true,
      done,
      stopReason: failedStepId ? "failed_security" : counters.batchesCompleted === 0 ? "preflight_only" : "exhausted",
      resumeAfterSecurityId: null,
      retrySecurityId: null,
      counters,
      failedSecurityIds: failedStepId ? [failedStepId] : [],
      failureSamples: failedStepId ? [{ securityId: failedStepId, error: "subprocess_nonzero_exit" }] : [],
      campaignHaltObserved: decision.campaignHalted,
      campaignHaltReason: decision.haltReason,
      runtimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      limits: {
        lastCompletedStepId,
        resumeStepId,
        failedStepId,
      },
    });
    logDerivedEvent(summary);
    const exitCode = failedStepId ? 2 : counters.batchesCompleted === 0 ? 0 : 0;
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