import { describe, expect, it } from "vitest";
import { shouldApplyProfileRefresh } from "@/lib/account/profile-refresh-guard";

describe("shouldApplyProfileRefresh", () => {
  it("rejects stale generations", () => {
    expect(
      shouldApplyProfileRefresh({
        requestGeneration: 1,
        currentGeneration: 2,
        requestedUserId: "u1",
        activeUserId: "u1",
      }),
    ).toBe(false);
  });

  it("rejects mismatched users", () => {
    expect(
      shouldApplyProfileRefresh({
        requestGeneration: 2,
        currentGeneration: 2,
        requestedUserId: "u1",
        activeUserId: "u2",
      }),
    ).toBe(false);
  });

  it("accepts matching in-flight request", () => {
    expect(
      shouldApplyProfileRefresh({
        requestGeneration: 3,
        currentGeneration: 3,
        requestedUserId: "u1",
        activeUserId: "u1",
      }),
    ).toBe(true);
  });
});