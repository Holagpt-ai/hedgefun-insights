import { describe, expect, it } from "vitest";
import { resolvePostMarketAutomationDecision } from "@/lib/historical-derived/automation-gate";

describe("resolvePostMarketAutomationDecision", () => {
  it("defaults to disabled", () => {
    const decision = resolvePostMarketAutomationDecision({});
    expect(decision.mode).toBe("disabled");
    expect(decision.executeAuthorized).toBe(false);
    expect(decision.reasons).toContain("post_market_derived_disabled_by_default");
    expect(decision.campaignStateReadable).toBe(false);
  });

  it("allows preflight when enabled without execute flag", () => {
    const decision = resolvePostMarketAutomationDecision({
      HISTORICAL_POST_MARKET_DERIVED_ENABLED: "1",
    });
    expect(decision.mode).toBe("preflight");
    expect(decision.executeAuthorized).toBe(false);
  });
});