import { describe, expect, it, vi, beforeEach } from "vitest";
import type { SecurityId } from "@/types/security-identity";

const SEC_A = "00000000-0000-4000-8000-000000000001" as SecurityId;
const SEC_B = "00000000-0000-4000-8000-000000000002" as SecurityId;
const SEC_C = "00000000-0000-4000-8000-000000000003" as SecurityId;

const recomputeMock = vi.fn();

vi.mock("@/lib/forward-outcomes/recompute-forward-outcomes-for-security", () => ({
  recomputeForwardOutcomesForSecurity: (...args: unknown[]) => recomputeMock(...args),
}));

import { parseForwardOutcomeRunnerConfig } from "@/lib/historical-derived/forward-outcome-runner-config";
import { runForwardOutcomesDerived } from "@/lib/historical-derived/run-forward-outcomes-derived";
import type { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";

describe("runForwardOutcomesDerived", () => {
  beforeEach(() => {
    recomputeMock.mockReset();
  });

  it("stops on failure and retries failed security without skipping it", async () => {
    recomputeMock
      .mockResolvedValueOnce({ applied: 1, generated: 1, skippedExisting: 0 })
      .mockRejectedValueOnce(new Error("persist_failed"));

    const bridge = {
      call: vi.fn(async () => ({
        result: [{ security_id: SEC_A }, { security_id: SEC_B }],
      })),
      fetchAllRows: vi.fn(),
    } as unknown as HistoricalBridgeClient;

    const config = parseForwardOutcomeRunnerConfig({
      FORWARD_OUTCOME_BATCH_SIZE: "10",
      FORWARD_OUTCOME_MAX_BATCHES: "1",
    });

    const result = await runForwardOutcomesDerived({ bridge, config, startedAt: Date.now() });
    expect(result.exitCode).toBe(2);
    expect(result.summary.stopReason).toBe("failed_security");
    expect(result.summary.resumeAfterSecurityId).toBe(SEC_A);
    expect(result.summary.retrySecurityId).toBe(SEC_B);
    expect(result.summary.done).toBe(false);
  });

  it("fails on first candidate without advancing exclusive cursor", async () => {
    recomputeMock.mockRejectedValueOnce(new Error("persist_failed"));

    const bridge = {
      call: vi.fn(async () => ({ result: [{ security_id: SEC_C }] })),
      fetchAllRows: vi.fn(),
    } as unknown as HistoricalBridgeClient;

    const config = parseForwardOutcomeRunnerConfig({
      FORWARD_OUTCOME_BATCH_SIZE: "5",
      FORWARD_OUTCOME_AFTER_SECURITY_ID: SEC_A,
    });

    const result = await runForwardOutcomesDerived({ bridge, config, startedAt: Date.now() });
    expect(result.summary.resumeAfterSecurityId).toBe(SEC_A);
    expect(result.summary.retrySecurityId).toBe(SEC_C);
  });

  it("marks exhausted when no candidates remain", async () => {
    const bridge = {
      call: vi.fn(async () => ({ result: [] })),
      fetchAllRows: vi.fn(),
    } as unknown as HistoricalBridgeClient;

    const config = parseForwardOutcomeRunnerConfig({ FORWARD_OUTCOME_BATCH_SIZE: "5" });
    const result = await runForwardOutcomesDerived({ bridge, config, startedAt: Date.now() });
    expect(result.summary.done).toBe(true);
    expect(result.summary.stopReason).toBe("exhausted");
    expect(recomputeMock).not.toHaveBeenCalled();
  });
});