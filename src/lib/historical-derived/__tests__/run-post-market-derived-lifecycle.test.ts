import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPostMarketDerivedLifecycle } from "@/lib/historical-derived/run-post-market-derived-lifecycle";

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
        HISTORICAL_DERIVED_LOCK_DIR: lockDir,
        HISTORICAL_DERIVED_STATE_DIR: lockDir,
        HISTORICAL_DERIVED_LOCK_OWNER_ID: `pm-${Date.now()}`,
      },
      stepRunner: ({ script }) => ({
        exitCode: script.includes("behavior-profile-recompute-prod.ts") ? 2 : 0,
        signal: null,
      }),
    });
    expect(result.exitCode).toBe(2);
    expect(result.summary.failedSecurityIds.length).toBeGreaterThan(0);
  });
});