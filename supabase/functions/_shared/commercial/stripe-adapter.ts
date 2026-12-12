/**
 * Stripe adapter — loaded only when PAYMENT_PROCESSOR=stripe (R08).
 */

import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import type { CheckoutSessionAdapter } from "./checkout-session.ts";
import {
  billablePlanKeyFromProviderPriceId,
  type BillablePlanKey,
} from "./pricing-catalog.ts";
import type { NormalizedPaymentEvent } from "./payment-events.ts";
import { mapProviderStatus } from "./subscription-lifecycle.ts";

function primaryPriceId(sub: Stripe.Subscription): string | null {
  const item = sub.items?.data?.[0];
  const price = item?.price?.id;
  return typeof price === "string" ? price : null;
}

export function resolveBillablePlanFromStripeSubscription(
  sub: Stripe.Subscription,
  readEnv: (key: string) => string | undefined,
): BillablePlanKey | null {
  const meta = sub.metadata?.planKey;
  if (meta === "pro_annual" || meta === "pro_monthly") return meta;
  const priceId = primaryPriceId(sub);
  if (!priceId) return null;
  return billablePlanKeyFromProviderPriceId(priceId, readEnv);
}

export function createStripeCheckoutAdapter(
  secretKey: string,
): CheckoutSessionAdapter {
  const stripe = new Stripe(secretKey, { apiVersion: "2024-06-20" });
  return {
    async createCheckout(input) {
      const params: Stripe.Checkout.SessionCreateParams = {
        line_items: [{ price: input.providerPriceId, quantity: 1 }],
        mode: "subscription",
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        client_reference_id: input.userId,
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
      const session = await stripe.checkout.sessions.create(params, {
        idempotencyKey: input.idempotencyKey,
      });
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
  readEnv: (key: string) => string | undefined,
): NormalizedPaymentEvent | null {
  const observedAt = new Date(event.created * 1000).toISOString();
  const base = {
    provider: "stripe",
    eventId: event.id,
    observedAt,
  };

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.mode !== "subscription") return null;

    const userId = session.metadata?.userId ?? undefined;
    const paymentStatus = session.payment_status ?? "unpaid";
    const subscriptionId = typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;

    if (paymentStatus === "unpaid") {
      return {
        ...base,
        type: "payment.failed",
        userId,
        providerCustomerId: typeof session.customer === "string"
          ? session.customer
          : session.customer?.id,
        providerSubscriptionId: subscriptionId,
        entitlementGrant: false,
        status: "pending_checkout",
      };
    }

    if (paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
      return null;
    }

    if (!subscriptionId) {
      return {
        ...base,
        type: "payment.failed",
        userId,
        entitlementGrant: false,
        status: "pending_checkout",
      };
    }

    const metaPlan = session.metadata?.planKey;
    let billablePlan: BillablePlanKey | null =
      metaPlan === "pro_annual" || metaPlan === "pro_monthly"
        ? metaPlan
        : null;

    if (!billablePlan && session.amount_total != null) {
      const linePrice = session.line_items?.data?.[0]?.price?.id;
      if (typeof linePrice === "string") {
        billablePlan = billablePlanKeyFromProviderPriceId(linePrice, readEnv);
      }
    }

    if (!billablePlan) {
      return {
        ...base,
        type: "payment.failed",
        userId,
        providerCustomerId: typeof session.customer === "string"
          ? session.customer
          : session.customer?.id,
        providerSubscriptionId: subscriptionId,
        entitlementGrant: false,
        status: "pending_checkout",
      };
    }

    return {
      ...base,
      type: "checkout.completed",
      userId,
      providerCustomerId: typeof session.customer === "string"
        ? session.customer
        : session.customer?.id,
      providerSubscriptionId: subscriptionId,
      billablePlan,
      status: "active",
      entitlementGrant: true,
    };
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const sub = event.data.object as Stripe.Subscription;
    const billablePlan = resolveBillablePlanFromStripeSubscription(sub, readEnv);
    if (!billablePlan) {
      return {
        ...base,
        type: "payment.failed",
        providerCustomerId: String(sub.customer),
        providerSubscriptionId: sub.id,
        entitlementGrant: false,
        status: mapProviderStatus(sub.status),
      };
    }

    const normalized = mapProviderStatus(sub.status);
    const canceled = event.type === "customer.subscription.deleted" ||
      normalized === "canceled";

    return {
      ...base,
      type: canceled ? "subscription.canceled" : "subscription.updated",
      userId: sub.metadata?.userId ?? undefined,
      providerCustomerId: String(sub.customer),
      providerSubscriptionId: sub.id,
      billablePlan,
      status: normalized,
      entitlementGrant: normalized === "active",
      periodEndIso: new Date(sub.current_period_end * 1000).toISOString(),
      periodStartIso: new Date(sub.current_period_start * 1000).toISOString(),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    };
  }

  return null;
}