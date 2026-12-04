import { describe, expect, it } from "vitest";
import {
  SEC_EDGAR_COVERAGE_DEFERRED_NOTICE,
  secEdgarCoverageDeferredShort,
} from "@/lib/catalyst/sec-edgar-coverage-disclosure";

describe("SEC EDGAR coverage disclosure", () => {
  it("states pause without claiming real-time coverage", () => {
    expect(SEC_EDGAR_COVERAGE_DEFERRED_NOTICE).toMatch(/paused/i);
    expect(SEC_EDGAR_COVERAGE_DEFERRED_NOTICE).toMatch(/does not represent/i);
    expect(secEdgarCoverageDeferredShort()).toContain("stale");
  });
});