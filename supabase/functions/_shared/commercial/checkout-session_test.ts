import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { authorizeCheckoutSession } from "./checkout-session.ts";

Deno.test("checkout rejects tampered client plan keys", async () => {
  const env = (k: string) => {
    if (k === "SELF_SERVICE_BILLING_ENABLED") return "true";
    if (k === "PAYMENT_OWNER_AUTHORIZED") return "true";
    if (k === "PAYMENT_PROCESSOR") return "stripe";
    if (k === "STRIPE_SECRET_KEY") return "sk_test";
    return undefined;
  };
  const result = await authorizeCheckoutSession(env, {
    planKey: "price_fake_999",
  });
  assertEquals(result.ok, false);
  if (!result.ok) assertEquals(result.code, "invalid_plan_key");
});

Deno.test("checkout disabled without server activation", async () => {
  const env = (k: string) =>
    k === "PAYMENT_PRICE_ID_PRO_MONTHLY" ? "price_real" : undefined;
  const result = await authorizeCheckoutSession(env, { planKey: "pro_monthly" });
  assertEquals(result.ok, false);
  if (!result.ok) assertEquals(result.code, "billing_disabled");
});

Deno.test("checkout accepts trusted plan key when activated", async () => {
  const env = (k: string) => {
    if (k === "SELF_SERVICE_BILLING_ENABLED") return "true";
    if (k === "PAYMENT_OWNER_AUTHORIZED") return "true";
    if (k === "PAYMENT_PROCESSOR") return "stripe";
    if (k === "STRIPE_SECRET_KEY") return "sk_test";
    if (k === "PAYMENT_PRICE_ID_PRO_MONTHLY") return "price_real";
    return undefined;
  };
  const result = await authorizeCheckoutSession(env, { planKey: "pro_monthly" });
  assertEquals(result.ok, true);
  if (result.ok) assertEquals(result.providerPriceId, "price_real");
});