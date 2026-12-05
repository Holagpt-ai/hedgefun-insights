import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  resolveIncrementalTargetSession,
  runIncrementalHistoricalObservations,
} from "@/lib/historical-derived/run-incremental-historical-observations";
import type { ProductionRolloutResult } from "@/lib/historical-backfill/production-rollout";

const CAMPAIGN_OK = {
  campaignId: "nov26-historical-2026-11-25",
  executionsCompleted: 18,
  maxExecutions: 20,
  providerUsed: 1000,
  providerReservedUncertain: 0,
  maxProviderRequests: 50000,
  pendingRun: false,
  pendingProviderReservation: 0,
  campaignHalted: false,
};

describe("runIncrementalHistoricalObservations", () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    process.env = { ...envBackup };
  });

  afterEach(() => {
    process.env = envBackup;
  });

  it("resolves latest completed session when target unset", () => {
    const resolved = resolveIncrementalTargetSession({
      explicitTarget: null,
      now: new Date("2026-12-05T22:00:00.000Z"),
    });
    expect(resolved.ok).toBe(true);
    if (resolved.ok) {
      expect(resolved.targetSession).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("refuses execute when campaign authorization fails", async () => {
    const result = await runIncrementalHistoricalObservations({
      config: {
        mode: "execute",
        targetSession: "2026-11-25",
        maxSymbolsPerRun: 10,
        now: new Date("2026-12-05T22:00:00.000Z"),
        executionId: "test",
        lockOwnerId: "lock-1",
      },
      rolloutFn: vi.fn(),
    });
    expect(result.exitCode).toBe(2);
    expect(result.summary.stopReason).toBe("campaign_ingestion_blocked");
    expect(result.rollout).toBeNull();
  });

  it("runs rollout when authorization passes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "stocksist-inc-"));
    const campaignPath = join(dir, "campaign-state.json");
    writeFileSync(campaignPath, JSON.stringify(CAMPAIGN_OK));
    process.env.HISTORICAL_CAMPAIGN_STATE_PATH = campaignPath;
    process.env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED = "1";
    process.env.HISTORICAL_DERIVED_LOCK_DIR = dir;
    process.env.HISTORICAL_DERIVED_STATE_DIR = dir;

    const rollout: ProductionRolloutResult = {
      batchesRun: 1,
      symbolsAttempted: 2,
      symbolsResolved: 2,
      symbolsSkipped: 0,
      provider: { dailyRequests: 1, referenceRequests: 1, http403: 0, http429: 0, nextPages: 0 },
      runtimeMs: 10,
      outcome: "complete",
      stopReason: "none",
      eligibleSymbolsRemaining: 0,
    };

    const result = await runIncrementalHistoricalObservations({
      config: {
        mode: "execute",
        targetSession: "2026-11-25",
        maxSymbolsPerRun: 10,
        now: new Date("2026-12-05T22:00:00.000Z"),
        executionId: "test",
        lockOwnerId: `lock-${Date.now()}`,
      },
      rolloutFn: vi.fn(async () => rollout),
      preflightFn: vi.fn(),
    });

    expect(result.exitCode).toBe(0);
    expect(result.rollout?.symbolsAttempted).toBe(2);
    expect(result.summary.done).toBe(true);
  });
});