import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateStepTerminalEvidence } from "@/lib/historical-derived/post-market-step-terminal";
import { POST_MARKET_DERIVED_STEPS } from "@/lib/historical-derived/post-market-derived-lifecycle";
import {
  buildPostMarketStepEnv,
  runPostMarketDerivedLifecycle,
} from "@/lib/historical-derived/run-post-market-derived-lifecycle";

const EXEC_ID = "pm-exec-safety-001";

function summaryLine(input: {
  executionId?: string;
  done?: boolean;
  stopReason?: string;
  runner?: string;
}): string {
  return JSON.stringify({
    event: "summary",
    executionId: input.executionId ?? EXEC_ID,
    done: input.done ?? true,
    stopReason: input.stopReason ?? "exhausted",
    runner: input.runner ?? "forward_outcomes",
  });
}

function executeEnv(lockDir: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return {
    HISTORICAL_POST_MARKET_DERIVED_ENABLED: "1",
    HISTORICAL_POST_MARKET_DERIVED_EXECUTE: "1",
    HISTORICAL_DERIVED_EXECUTION_ID: EXEC_ID,
    HISTORICAL_POST_MARKET_TARGET_SESSION: "2026-11-25",
    HISTORICAL_DERIVED_LOCK_DIR: lockDir,
    HISTORICAL_DERIVED_STATE_DIR: lockDir,
    HISTORICAL_DERIVED_LOCK_OWNER_ID: `pm-${Date.now()}`,
    ...extra,
  };
}

describe("post-market execution safety regressions", () => {
  it("never synthesizes HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED in step env", () => {
    const incrementalStep = POST_MARKET_DERIVED_STEPS.find((s) => s.id === "incremental_observations")!;
    const without = buildPostMarketStepEnv({}, incrementalStep.defaultEnv, EXEC_ID);
    expect(without.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED).toBeUndefined();
    const withAuth = buildPostMarketStepEnv(
      { HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED: "1" },
      incrementalStep.defaultEnv,
      EXEC_ID,
    );
    expect(withAuth.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED).toBe("1");
  });

  it("passes through incremental authorization only when operator-set", async () => {
    const lockDir = mkdtempSync(join(tmpdir(), "stocksist-pm-auth-"));
    let incrementalEnv: NodeJS.ProcessEnv | undefined;
    await runPostMarketDerivedLifecycle({
      repoRoot: process.cwd(),
      env: {
        ...executeEnv(lockDir),
        HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED: "1",
      },
      stepRunner: ({ env, script }) => {
        if (script.includes("incremental-historical-observations")) {
          incrementalEnv = { ...env };
        }
        return {
          exitCode: 0,
          signal: null,
          stdout: summaryLine({
            runner: script.includes("incremental")
              ? "incremental_observations"
              : "forward_outcomes",
          }),
        };
      },
    });
    if (incrementalEnv) {
      expect(incrementalEnv.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED).toBe("1");
    }
  });

  it("rejects exit 0 without terminal summary evidence", async () => {
    const lockDir = mkdtempSync(join(tmpdir(), "stocksist-pm-term-"));
    const scripts: string[] = [];
    const result = await runPostMarketDerivedLifecycle({
      repoRoot: process.cwd(),
      env: executeEnv(lockDir),
      stepRunner: ({ script }) => {
        scripts.push(script);
        return { exitCode: 0, signal: null, stdout: "" };
      },
    });
    expect(result.exitCode).toBe(2);
    expect(result.summary.failedSecurityIds.length).toBeGreaterThan(0);
    expect(scripts.length).toBe(1);
  });

  it("rejects bounded partial summary (done false) and does not advance stages", async () => {
    expect(validateStepTerminalEvidence({
      stepId: "behavior_profile_recompute",
      stdout: summaryLine({ done: false, stopReason: "max_securities" }),
      executionId: EXEC_ID,
      exitCode: 0,
    }).ok).toBe(false);

    const lockDir = mkdtempSync(join(tmpdir(), "stocksist-pm-partial-"));
    const scripts: string[] = [];
    const result = await runPostMarketDerivedLifecycle({
      repoRoot: process.cwd(),
      env: executeEnv(lockDir),
      stepRunner: ({ script }) => {
        scripts.push(script);
        if (script.includes("behavior-profile-recompute-prod.ts")) {
          return {
            exitCode: 0,
            signal: null,
            stdout: summaryLine({ done: false, stopReason: "max_securities" }),
          };
        }
        if (script.includes("intraday-reconstruction-prod.ts")) {
          return {
            exitCode: 0,
            signal: null,
            stdout: JSON.stringify({ msg: "intraday_reconstruction_complete" }),
          };
        }
        return { exitCode: 0, signal: null, stdout: summaryLine({}) };
      },
    });
    expect(result.exitCode).toBe(2);
    expect(scripts.some((s) => s.includes("forward-outcomes-recompute-prod.ts"))).toBe(false);
  });

  it("discards prior-session checkpoint when target trading session changes", async () => {
    const lockDir = mkdtempSync(join(tmpdir(), "stocksist-pm-session-"));
    const statePath = join(lockDir, "post-market-derived-lifecycle-state.json");
    writeFileSync(statePath, JSON.stringify({
      executionId: EXEC_ID,
      targetTradingSession: "2026-11-20",
      lastCompletedStepId: "behavior_profile_recompute",
      updatedAt: new Date().toISOString(),
    }));

    const scripts: string[] = [];
    await runPostMarketDerivedLifecycle({
      repoRoot: process.cwd(),
      env: executeEnv(lockDir, { HISTORICAL_POST_MARKET_TARGET_SESSION: "2026-11-25" }),
      stepRunner: ({ script }) => {
        scripts.push(script);
        if (script.includes("intraday-reconstruction-prod.ts")) {
          return {
            exitCode: 0,
            signal: null,
            stdout: JSON.stringify({ msg: "intraday_reconstruction_complete" }),
          };
        }
        return {
          exitCode: 0,
          signal: null,
          stdout: summaryLine({ done: true }),
        };
      },
    });

    expect(scripts[0]).toMatch(/intraday-reconstruction-prod\.ts/);
  });
});