import { describe, expect, it } from "vitest";
import { shouldApplyNewsletterRefresh } from "@/lib/account/newsletter-refresh-guard";

describe("shouldApplyNewsletterRefresh", () => {
  it("isolates previous-user responses after account switch", () => {
    expect(
      shouldApplyNewsletterRefresh({
        requestGeneration: 1,
        currentGeneration: 2,
        requestedUserId: "user-a",
        activeUserId: "user-b",
      }),
    ).toBe(false);
  });

  it("isolates responses after logout", () => {
    expect(
      shouldApplyNewsletterRefresh({
        requestGeneration: 1,
        currentGeneration: 1,
        requestedUserId: "user-a",
        activeUserId: undefined,
      }),
    ).toBe(false);
  });
});