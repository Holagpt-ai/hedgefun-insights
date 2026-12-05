import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { POST_MARKET_DERIVED_STEPS } from "@/lib/historical-derived/post-market-derived-lifecycle";
import {
  buildPostMarketStepEnv,
  runPostMarketDerivedLifecycle,
} from "@/lib/historical-derived/run-post-market-derived-lifecycle";

describe("runPostMarketDerivedLifecycle", () => {
  it("returns preflight plan without executing steps by default", async () => {
    const result = await runPostMarketDerivedLifecycle({
      repoRoot: process.cwd(),
      env: {},
    });
    expect(result.exitCode).toBe(0);
    expect(result.summary.stopReason).toBe("disabled");
    expect(result.plan.steps.every((step) => step.skipped)).toBe(true);
  });

  it("fail-fast when a step subprocess returns nonzero", async () => {
    const lockDir = mkdtempSync(join(tmpdir(), "stocksist-pm-"));
    const result = await runPostMarketDerivedLifecycle({
      repoRoot: process.cwd(),
      env: {
        HISTORICAL_POST_MARKET_DERIVED_ENABLED: "1",
        HISTORICAL_POST_MARKET_DERIVED_EXECUTE: "1",
        HISTORICAL_DERIVED_EXECUTION_ID: "pm-test-exec",
        HISTORICAL_POST_MARKET_TARGET_SESSION: "2026-11-25",
        HISTORICAL_DERIVED_LOCK_DIR: lockDir,
        HISTORICAL_DERIVED_STATE_DIR: lockDir,
        HISTORICAL_DERIVED_LOCK_OWNER_ID: `pm-${Date.now()}`,
      },
      stepRunner: ({ script }) => ({
        exitCode: script.includes("behavior-profile-recompute-prod.ts") ? 2 : 0,
        signal: null,
        stdout: script.includes("intraday-reconstruction-prod.ts")
          ? JSON.stringify({ msg: "intraday_reconstruction_complete" })
          : "",
      }),
    });
    expect(result.exitCode).toBe(2);
    expect(result.summary.failedSecurityIds.length).toBeGreaterThan(0);
  });
});

describe("buildPostMarketStepEnv", () => {
  it("never synthesizes incremental ingestion authorization", () => {
    const incrementalStep = POST_MARKET_DERIVED_STEPS.find((s) => s.id === "incremental_observations")!;
    const env = buildPostMarketStepEnv({}, incrementalStep.defaultEnv, "exec-1");
    expect(env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED).toBeUndefined();
    expect(env.HISTORICAL_DERIVED_EXECUTION_ID).toBe("exec-1");
  });
});