/**
 * Provider-neutral checkout + portal session creation (R08).
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  isBillablePlanKey,
  resolveProviderPriceIdForPlan,
} from "./pricing-catalog.ts";
import { isServerSelfServiceBillingEnabled } from "./payment-activation-server.ts";

export type CheckoutRequest = {
  planKey: unknown;
  successUrl?: string;
  cancelUrl?: string;
};

export type CheckoutSessionAdapter = {
  createCheckout(input: {
    userId: string;
    email: string;
    planKey: "pro_monthly" | "pro_annual";
    providerPriceId: string;
    existingCustomerId?: string | null;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string }>;
  createPortal(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;
};

const DEFAULT_SUCCESS = "https://stocksist.com/account/billing?checkout=return";
const DEFAULT_CANCEL = "https://stocksist.com/pro?canceled=true";

export async function authorizeCheckoutSession(
  readEnv: (key: string) => string | undefined,
  body: CheckoutRequest,
): Promise<
  | { ok: true; planKey: "pro_monthly" | "pro_annual"; providerPriceId: string }
  | { ok: false; status: number; code: string }
> {
  if (!isServerSelfServiceBillingEnabled(readEnv)) {
    return { ok: false, status: 503, code: "billing_disabled" };
  }
  if (!isBillablePlanKey(body.planKey)) {
    return { ok: false, status: 400, code: "invalid_plan_key" };
  }
  const providerPriceId = resolveProviderPriceIdForPlan(
    body.planKey,
    readEnv,
  );
  if (!providerPriceId) {
    return { ok: false, status: 503, code: "price_not_configured" };
  }
  return { ok: true, planKey: body.planKey, providerPriceId };
}

export async function runCheckoutSession(
  admin: SupabaseClient,
  adapter: CheckoutSessionAdapter,
  readEnv: (key: string) => string | undefined,
  user: { id: string; email?: string },
  body: CheckoutRequest,
): Promise<
  | { ok: true; url: string }
  | { ok: false; status: number; code: string }
> {
  const authz = await authorizeCheckoutSession(readEnv, body);
  if (!authz.ok) return authz;

  const email = user.email?.trim();
  if (!email) return { ok: false, status: 400, code: "email_required" };

  const { data: profile } = await admin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .maybeSingle();

  const successUrl = body.successUrl?.trim() || DEFAULT_SUCCESS;
  const cancelUrl = body.cancelUrl?.trim() || DEFAULT_CANCEL;

  const session = await adapter.createCheckout({
    userId: user.id,
    email,
    planKey: authz.planKey,
    providerPriceId: authz.providerPriceId,
    existingCustomerId: profile?.stripe_customer_id ?? null,
    successUrl,
    cancelUrl,
  });

  return { ok: true, url: session.url };
}

export async function runPortalSession(
  admin: SupabaseClient,
  adapter: CheckoutSessionAdapter,
  readEnv: (key: string) => string | undefined,
  userId: string,
  returnUrl?: string,
): Promise<
  | { ok: true; url: string }
  | { ok: false; status: number; code: string }
> {
  if (!isServerSelfServiceBillingEnabled(readEnv)) {
    return { ok: false, status: 503, code: "billing_disabled" };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .maybeSingle();

  const customerId = profile?.stripe_customer_id?.trim();
  if (!customerId) {
    return { ok: false, status: 400, code: "billing_account_missing" };
  }

  const session = await adapter.createPortal({
    customerId,
    returnUrl: returnUrl?.trim() || "https://stocksist.com/account/billing",
  });
  return { ok: true, url: session.url };
}