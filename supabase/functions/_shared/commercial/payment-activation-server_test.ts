import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  isServerSelfServiceBillingEnabled,
  isWebhookIngressEnabled,
  resolvePaymentProcessor,
} from "./payment-activation-server.ts";

Deno.test("billing disabled without owner authorization", () => {
  const env = (k: string) =>
    k === "SELF_SERVICE_BILLING_ENABLED" ? "true" : undefined;
  assertEquals(isServerSelfServiceBillingEnabled(env), false);
});

Deno.test("billing disabled without processor", () => {
  const env = (k: string) => {
    if (k === "SELF_SERVICE_BILLING_ENABLED") return "true";
    if (k === "PAYMENT_OWNER_AUTHORIZED") return "true";
    return undefined;
  };
  assertEquals(resolvePaymentProcessor(env), null);
  assertEquals(isServerSelfServiceBillingEnabled(env), false);
});

Deno.test("stripe processor requires secret", () => {
  const env = (k: string) => {
    if (k === "PAYMENT_PROCESSOR") return "stripe";
    if (k === "STRIPE_SECRET_KEY") return "sk_live_x";
    if (k === "SELF_SERVICE_BILLING_ENABLED") return "true";
    if (k === "PAYMENT_OWNER_AUTHORIZED") return "true";
    return undefined;
  };
  assertEquals(resolvePaymentProcessor(env), "stripe");
  assertEquals(isServerSelfServiceBillingEnabled(env), true);
});

Deno.test("webhook ingress fail closed", () => {
  const env = () => undefined;
  assertEquals(isWebhookIngressEnabled(env), false);
});