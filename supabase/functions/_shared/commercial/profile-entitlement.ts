/**
 * Server-side entitlement helpers (R08) — payment status ≠ feature access.
 */

const PRO_ACCESS_PLANS = new Set(["pro", "unlimited", "admin"]);

export function hasProFeatureAccess(plan: string | null | undefined): boolean {
  const p = (plan ?? "").trim().toLowerCase();
  return PRO_ACCESS_PLANS.has(p);
}

export function isVerifiedPaidProfile(input: {
  plan: string | null | undefined;
  subscription_status: string | null | undefined;
  stripe_subscription_id: string | null | undefined;
}): boolean {
  const plan = (input.plan ?? "").trim().toLowerCase();
  if (plan !== "pro" && plan !== "unlimited") return false;
  if (!input.stripe_subscription_id?.trim()) return false;
  const status = (input.subscription_status ?? "").trim().toLowerCase();
  return status === "active" || status === "trialing" || status === "past_due";
}