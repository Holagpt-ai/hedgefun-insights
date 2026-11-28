import { describe, expect, it, vi } from "vitest";
import { buildSubscriptionPresentation } from "@/lib/commercial/subscription-presentation";

describe("buildSubscriptionPresentation", () => {
  it("manual Pro without Stripe id is not a verified paid subscription", () => {
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "active",
      current_period_end: "2030-01-01T00:00:00.000Z",
      stripe_subscription_id: null,
    });
    expect(view.hasProFeatureAccess).toBe(true);
    expect(view.verifiedPaidSubscription).toBe(false);
    expect(view.renewalDateLabel).toBeNull();
    expect(view.allowCheckoutSuccessCelebration).toBe(false);
  });

  it("verified subscription requires Stripe id and billable status", () => {
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "trialing",
      current_period_end: "2030-01-01T00:00:00.000Z",
      stripe_subscription_id: "sub_123",
    });
    expect(view.verifiedPaidSubscription).toBe(true);
    expect(view.commercialStatus).toBe("trialing");
    expect(view.selfServiceBillingEnabled).toBe(false);
    expect(view.showListedRecurringPrice).toBe(false);
    expect(view.allowCheckoutSuccessCelebration).toBe(false);
  });

  it("past_due with provider id is verified but celebration needs self-service", () => {
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "past_due",
      stripe_subscription_id: "sub_past",
    });
    expect(view.verifiedPaidSubscription).toBe(true);
    expect(view.commercialStatus).toBe("past_due");
    expect(view.allowCheckoutSuccessCelebration).toBe(false);
  });

  it("labels free tier", () => {
    const view = buildSubscriptionPresentation({
      plan: "free",
      subscription_status: "inactive",
    });
    expect(view.accessTierLabel).toBe("Free");
    expect(view.hasProFeatureAccess).toBe(false);
  });

  it("checkout celebration disabled when billing off even with verified subscription", () => {
    vi.stubEnv("VITE_SELF_SERVICE_BILLING_ENABLED", "false");
    const view = buildSubscriptionPresentation({
      plan: "pro",
      subscription_status: "active",
      stripe_subscription_id: "sub_abc",
    });
    expect(view.verifiedPaidSubscription).toBe(true);
    expect(view.allowCheckoutSuccessCelebration).toBe(false);
    vi.unstubAllEnvs();
  });
});