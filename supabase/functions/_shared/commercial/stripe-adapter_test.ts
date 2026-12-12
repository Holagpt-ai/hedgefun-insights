import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  resolveBillablePlanFromStripeSubscription,
  stripeEventToNormalized,
} from "./stripe-adapter.ts";
import type Stripe from "https://esm.sh/stripe@14.21.0?target=deno";

const readEnv = (key: string) => {
  if (key === "PAYMENT_PRICE_ID_PRO_MONTHLY") return "price_monthly_ok";
  if (key === "PAYMENT_PRICE_ID_PRO_ANNUAL") return "price_annual_ok";
  return undefined;
};

Deno.test("checkout.session.completed unpaid does not grant access", () => {
  const event = {
    id: "evt_unpaid",
    created: 1_765_000_000,
    type: "checkout.session.completed",
    data: {
      object: {
        mode: "subscription",
        payment_status: "unpaid",
        subscription: "sub_1",
        customer: "cus_1",
        metadata: { userId: "u1", planKey: "pro_monthly" },
      },
    },
  } as unknown as Stripe.Event;
  const normalized = stripeEventToNormalized(event, readEnv);
  assertEquals(normalized?.type, "payment.failed");
  assertEquals(normalized?.entitlementGrant, false);
});

Deno.test("unknown provider price rejects entitlement", () => {
  const event = {
    id: "evt_unknown_price",
    created: 1_765_000_000,
    type: "checkout.session.completed",
    data: {
      object: {
        mode: "subscription",
        payment_status: "paid",
        subscription: "sub_1",
        customer: "cus_1",
        metadata: { userId: "u1", planKey: "pro_monthly" },
        line_items: { data: [{ price: { id: "price_unknown" } }] },
      },
    },
  } as unknown as Stripe.Event;
  const normalized = stripeEventToNormalized(event, readEnv);
  assertEquals(normalized?.type, "checkout.completed");
  assertEquals(normalized?.entitlementGrant, false);
  assertEquals(normalized?.mutateEntitlement, false);
});

Deno.test("metadata plan cannot override trusted price id", () => {
  const event = {
    id: "evt_mismatch",
    created: 1_765_000_000,
    type: "customer.subscription.updated",
    data: {
      object: {
        id: "sub_new",
        customer: "cus_1",
        status: "active",
        metadata: { userId: "u1", planKey: "pro_monthly" },
        current_period_end: 1_765_100_000,
        current_period_start: 1_764_900_000,
        cancel_at_period_end: false,
        items: { data: [{ price: { id: "price_annual_ok" } }] },
      },
    },
  } as unknown as Stripe.Event;
  const normalized = stripeEventToNormalized(event, readEnv);
  assertEquals(normalized?.type, "payment.failed");
  assertEquals(normalized?.mutateEntitlement, false);
});

Deno.test("no_payment_required does not grant checkout access", () => {
  const event = {
    id: "evt_nopr",
    created: 1_765_000_000,
    type: "checkout.session.completed",
    data: {
      object: {
        mode: "subscription",
        payment_status: "no_payment_required",
        subscription: "sub_1",
        customer: "cus_1",
        metadata: { userId: "u1", planKey: "pro_monthly" },
        line_items: { data: [{ price: { id: "price_monthly_ok" } }] },
      },
    },
  } as unknown as Stripe.Event;
  const normalized = stripeEventToNormalized(event, readEnv);
  assertEquals(normalized?.type, "payment.failed");
  assertEquals(normalized?.mutateEntitlement, false);
});

Deno.test("subscription.updated maps provider status", () => {
  const event = {
    id: "evt_sub",
    created: 1_765_000_000,
    type: "customer.subscription.updated",
    data: {
      object: {
        id: "sub_new",
        customer: "cus_1",
        status: "past_due",
        metadata: { userId: "u1", planKey: "pro_monthly" },
        current_period_end: 1_765_100_000,
        current_period_start: 1_764_900_000,
        cancel_at_period_end: false,
        items: { data: [{ price: { id: "price_monthly_ok" } }] },
      },
    },
  } as unknown as Stripe.Event;
  const normalized = stripeEventToNormalized(event, readEnv);
  assertEquals(normalized?.status, "past_due");
  assertEquals(normalized?.entitlementGrant, false);
});

Deno.test("resolveBillablePlanFromStripeSubscription uses trusted price id", () => {
  const plan = resolveBillablePlanFromStripeSubscription({
    metadata: {},
    items: { data: [{ price: { id: "price_annual_ok" } }] },
  } as Stripe.Subscription, readEnv);
  assertEquals(plan, "pro_annual");
});