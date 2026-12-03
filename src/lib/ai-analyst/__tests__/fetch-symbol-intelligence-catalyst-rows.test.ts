import { describe, expect, it } from "vitest";
import { classifyIssuerOfficialSource } from "@/lib/ai-analyst/catalyst-issuer-source-trust";

describe("fetchSymbolIntelligenceInputs catalyst rows", () => {
  it("treats investor IR URLs as official for client packet selection", () => {
    const url = "https://investor.marvell.com/events/2026-investor-day";
    expect(classifyIssuerOfficialSource("MRVL", url, { title: "Marvell investor day" }).officialSource).toBe(true);
  });
});