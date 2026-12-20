import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nautilusAllowsLiveExecution, NAUTILUS_V1_CONSTRAINTS, PINNED_NAUTILUS_RELEASE } from "@/lib/nautilus/contracts";

describe("QT-01 Nautilus research boundary", () => {
  it("pins a released version and forbids live execution", () => {
    expect(PINNED_NAUTILUS_RELEASE).toBe("1.231.0");
    expect(nautilusAllowsLiveExecution()).toBe(false);
    expect(NAUTILUS_V1_CONSTRAINTS.frontendBundle).toBe(false);
    expect(NAUTILUS_V1_CONSTRAINTS.brokerCredentials).toBe(false);
    expect(NAUTILUS_V1_CONSTRAINTS.paperBrokerFromTradeCanvas).toBe(false);
  });

  it("does not add Nautilus to the frontend package manifest", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> };
    expect(JSON.stringify(pkg.dependencies)).not.toMatch(/nautilus/i);
  });
});
