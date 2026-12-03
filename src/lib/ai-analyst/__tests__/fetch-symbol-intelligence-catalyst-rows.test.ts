import { describe, expect, it } from "vitest";
import { isOfficialCompanySourceUrl } from "@/lib/ai-analyst/current-catalyst-fallback";

describe("fetchSymbolIntelligenceInputs catalyst rows", () => {
  it("treats investor IR URLs as official for client packet selection", () => {
    const url = "https://investor.marvell.com/events/2026-investor-day";
    expect(isOfficialCompanySourceUrl(url)).toBe(true);
  });
});