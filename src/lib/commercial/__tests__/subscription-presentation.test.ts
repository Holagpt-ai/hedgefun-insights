import { describe, expect, it } from "vitest";
import { buildSubscriptionPresentation } from "@/lib/commercial/subscription-presentation";

describe("buildSubscriptionPresentation", () => {
  it("does not claim paid recurring billing when self-service is off", () => {
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "active",
      current_period_end: "2030-01-01T00:00:00.000Z",
      stripe_subscription_id: "sub_123",
    });
    expect(view.hasProFeatureAccess).toBe(true);
    expect(view.selfServiceBillingEnabled).toBe(false);
    expect(view.showListedRecurringPrice).toBe(false);
    expect(view.paidSubscriptionActive).toBe(true);
  });

  it("treats inactive status as no paid subscription", () => {
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "inactive",
    });
    expect(view.hasProFeatureAccess).toBe(true);
    expect(view.paidSubscriptionActive).toBe(false);
  });

  it("labels free tier", () => {
    const view = buildSubscriptionPresentation({
      plan: "free",
      subscription_status: "inactive",
    });
    expect(view.accessTierLabel).toBe("Free");
    expect(view.hasProFeatureAccess).toBe(false);
  });
});