import { describe, expect, it } from "vitest";
import { parseForwardOutcomeRunnerConfig } from "@/lib/historical-derived/forward-outcome-runner-config";

describe("parseForwardOutcomeRunnerConfig", () => {
  it("parses continuation cursor and limits", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const config = parseForwardOutcomeRunnerConfig({
      FORWARD_OUTCOME_AFTER_SECURITY_ID: id,
      FORWARD_OUTCOME_BATCH_SIZE: "10",
      FORWARD_OUTCOME_MAX_SECURITIES: "100",
      HISTORICAL_DERIVED_EXECUTION_ID: "exec-1",
    });
    expect(config.afterSecurityId).toBe(id);
    expect(config.batchSize).toBe(10);
    expect(config.maxSecurities).toBe(100);
    expect(config.executionId).toBe("exec-1");
  });

  it("rejects invalid cursor UUID", () => {
    expect(() => parseForwardOutcomeRunnerConfig({
      FORWARD_OUTCOME_AFTER_SECURITY_ID: "not-a-uuid",
    })).toThrow(/FORWARD_OUTCOME_AFTER_SECURITY_ID/);
  });
});