import { describe, expect, it } from "vitest";
import { buildSubscriptionPresentation } from "@/lib/commercial/subscription-presentation";

describe("admin entitlement presentation", () => {
  it("shows Pro access with inactive subscription as manual grant, not verified paid", () => {
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "inactive",
      stripe_subscription_id: null,
    });
    expect(view.accessTierLabel).toBe("Pro");
    expect(view.verifiedPaidSubscription).toBe(false);
    expect(view.entitlementSourceLabel).toMatch(/not a verified paid subscription/i);
  });

  it("shows Free when plan is free regardless of stale subscription row", () => {
    const view = buildSubscriptionPresentation({
      plan: "free",
      subscription_status: "inactive",
      stripe_subscription_id: null,
    });
    expect(view.accessTierLabel).toBe("Free");
    expect(view.hasProFeatureAccess).toBe(false);
  });
});