/**
 * Stripe adapter — loaded only when PAYMENT_PROCESSOR=stripe (R08).
 */

import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import type { CheckoutSessionAdapter } from "./checkout-session.ts";

export function createStripeCheckoutAdapter(
  secretKey: string,
): CheckoutSessionAdapter {
  const stripe = new Stripe(secretKey, { apiVersion: "2024-06-20" });
  return {
    async createCheckout(input) {
      const params: Record<string, unknown> = {
        line_items: [{ price: input.providerPriceId, quantity: 1 }],
        mode: "subscription",
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        metadata: { userId: input.userId, planKey: input.planKey },
        subscription_data: {
          metadata: { userId: input.userId, planKey: input.planKey },
        },
      };
      if (input.existingCustomerId) {
        params.customer = input.existingCustomerId;
      } else {
        params.customer_email = input.email;
      }
      const session = await stripe.checkout.sessions.create(params);
      if (!session.url) throw new Error("checkout_url_missing");
      return { url: session.url };
    },
    async createPortal(input) {
      const session = await stripe.billingPortal.sessions.create({
        customer: input.customerId,
        return_url: input.returnUrl,
      });
      return { url: session.url };
    },
  };
}

export function stripeEventToNormalized(
  event: Stripe.Event,
): import("./payment-events.ts").NormalizedPaymentEvent | null {
  const observedAt = new Date(event.created * 1000).toISOString();
  const base = {
    provider: "stripe",
    eventId: event.id,
    observedAt,
  };

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId;
    const planKey = session.metadata?.planKey;
    const billablePlan =
      planKey === "pro_annual" || planKey === "pro_monthly"
        ? planKey
        : "pro_monthly";
    return {
      ...base,
      type: "checkout.completed",
      userId,
      providerCustomerId: session.customer as string | undefined,
      providerSubscriptionId: session.subscription as string | undefined,
      billablePlan,
      status: "active",
    };
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const sub = event.data.object as Stripe.Subscription;
    const planKey =
      sub.metadata?.planKey === "pro_annual" ? "pro_annual" : "pro_monthly";
    const canceled = event.type === "customer.subscription.deleted" ||
      sub.status === "canceled";
    return {
      ...base,
      type: canceled ? "subscription.canceled" : "subscription.updated",
      providerCustomerId: sub.customer as string,
      providerSubscriptionId: sub.id,
      billablePlan: planKey,
      status: canceled ? "canceled" : undefined,
      periodEndIso: new Date(sub.current_period_end * 1000).toISOString(),
      periodStartIso: new Date(sub.current_period_start * 1000).toISOString(),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    };
  }

  return null;
}