/**
 * Provider-neutral checkout + portal session creation (R08).
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  isBillablePlanKey,
  resolveProviderPriceIdForPlan,
} from "./pricing-catalog.ts";
import { isServerSelfServiceBillingEnabled } from "./payment-activation-server.ts";
import {
  defaultCheckoutCancelUrl,
  defaultCheckoutSuccessUrl,
  defaultPortalReturnUrl,
  sanitizeCommercialReturnUrl,
} from "./return-url.ts";
import { PaymentStorageUnavailableError } from "./payment-event-processor.ts";

export type CheckoutRequest = {
  planKey: unknown;
  successUrl?: string;
  cancelUrl?: string;
  /** Same value on retries; new UUID (or other stable id) for a distinct purchase attempt. */
  checkoutAttemptId?: unknown;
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
    idempotencyKey: string;
  }): Promise<{ url: string }>;
  createPortal(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;
};

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(["active", "trialing", "past_due"]);
const BLOCKING_PROFILE_SUB_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "inactive",
]);

function sanitizeCheckoutAttemptId(raw: unknown): string {
  if (typeof raw !== "string") return "default";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return "default";
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return "default";
  return trimmed;
}

export function buildCheckoutIdempotencyKey(
  userId: string,
  planKey: "pro_monthly" | "pro_annual",
  checkoutAttemptId: unknown,
): string {
  const attempt = sanitizeCheckoutAttemptId(checkoutAttemptId);
  return `checkout_v1_${userId}_${planKey}_${attempt}`;
}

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

async function userHasActiveCommercialSubscription(
  admin: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data: sub, error: subErr } = await admin
    .from("subscriptions")
    .select("status, stripe_subscription_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (subErr) throw new PaymentStorageUnavailableError(subErr);

  if (sub?.status && ACTIVE_SUBSCRIPTION_STATUSES.has(sub.status)) {
    return true;
  }

  const { data: profile, error: profErr } = await admin
    .from("profiles")
    .select("subscription_status, stripe_subscription_id")
    .eq("id", userId)
    .maybeSingle();
  if (profErr) throw new PaymentStorageUnavailableError(profErr);

  const status = (profile?.subscription_status ?? "").toLowerCase();
  return Boolean(profile?.stripe_subscription_id) &&
    ACTIVE_SUBSCRIPTION_STATUSES.has(status);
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

  if (await userHasActiveCommercialSubscription(admin, user.id)) {
    return { ok: false, status: 409, code: "subscription_already_active" };
  }

  const successUrl = sanitizeCommercialReturnUrl(
    body.successUrl,
    defaultCheckoutSuccessUrl(),
  );
  const cancelUrl = sanitizeCommercialReturnUrl(
    body.cancelUrl,
    defaultCheckoutCancelUrl(),
  );
  if (!successUrl || !cancelUrl) {
    return { ok: false, status: 400, code: "invalid_return_url" };
  }

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("stripe_customer_id, stripe_subscription_id, subscription_status")
    .eq("id", user.id)
    .maybeSingle();
  if (profileErr) {
    return { ok: false, status: 503, code: "customer_mapping_unavailable" };
  }

  const profileSubStatus = (profile?.subscription_status ?? "").toLowerCase();
  if (
    profile?.stripe_subscription_id?.trim() &&
    BLOCKING_PROFILE_SUB_STATUSES.has(profileSubStatus) &&
    profileSubStatus !== "canceled"
  ) {
    return { ok: false, status: 409, code: "subscription_already_active" };
  }

  const session = await adapter.createCheckout({
    userId: user.id,
    email,
    planKey: authz.planKey,
    providerPriceId: authz.providerPriceId,
    existingCustomerId: profile?.stripe_customer_id ?? null,
    successUrl,
    cancelUrl,
    idempotencyKey: buildCheckoutIdempotencyKey(
      user.id,
      authz.planKey,
      body.checkoutAttemptId,
    ),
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

  const sanitized = sanitizeCommercialReturnUrl(
    returnUrl,
    defaultPortalReturnUrl(),
  );
  if (!sanitized) {
    return { ok: false, status: 400, code: "invalid_return_url" };
  }

  const { data: profile, error } = await admin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    return { ok: false, status: 503, code: "customer_mapping_unavailable" };
  }

  const customerId = profile?.stripe_customer_id?.trim();
  if (!customerId) {
    return { ok: false, status: 400, code: "billing_account_missing" };
  }

  const session = await adapter.createPortal({
    customerId,
    returnUrl: sanitized,
  });
  return { ok: true, url: session.url };
}