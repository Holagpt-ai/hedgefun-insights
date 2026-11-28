import { PRICING } from "@/config/pricing";
import {
  hasProAccess,
  isInternalPlan,
  isPaidPlan,
} from "@/lib/entitlement";
import {
  isPaymentProviderRegistered,
  isSelfServiceBillingEnabled,
} from "@/lib/commercial/payment-activation";

export type SubscriptionProfileSlice = {
  plan?: string | null;
  subscription_status?: string | null;
  current_period_end?: string | null;
  stripe_subscription_id?: string | null;
};

export type SubscriptionPresentation = {
  accessTierLabel: "Free" | "Pro" | "Internal";
  hasProFeatureAccess: boolean;
  /** True only when profile reflects a paid plan with a live subscription status. */
  paidSubscriptionActive: boolean;
  billingStatusLabel: string;
  showListedRecurringPrice: boolean;
  listedRecurringPriceLabel: string | null;
  renewalDateLabel: string | null;
  entitlementSourceLabel: string;
  selfServiceBillingEnabled: boolean;
  paymentProviderRegistered: boolean;
};

const ACTIVE_BILLING_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
]);

function formatRenewal(iso: string): string | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function buildSubscriptionPresentation(
  profile: SubscriptionProfileSlice | null | undefined,
): SubscriptionPresentation {
  const plan = profile?.plan ?? null;
  const status = (profile?.subscription_status ?? "inactive").toLowerCase();
  const hasPro = hasProAccess(plan);
  const paidPlan = isPaidPlan(plan);
  const internal = isInternalPlan(plan);
  const paidActive =
    paidPlan && ACTIVE_BILLING_STATUSES.has(status);
  const hasStripeRecord = Boolean(profile?.stripe_subscription_id?.trim());
  const selfService = isSelfServiceBillingEnabled();
  const providerRegistered = isPaymentProviderRegistered();

  let accessTierLabel: SubscriptionPresentation["accessTierLabel"] = "Free";
  if (internal) accessTierLabel = "Internal";
  else if (hasPro) accessTierLabel = "Pro";

  let entitlementSourceLabel =
    "Free tier — feature access follows your profile plan in the database.";
  if (internal) {
    entitlementSourceLabel =
      "Internal grant — Pro access without a customer subscription record.";
  } else if (paidPlan && paidActive && hasStripeRecord && selfService) {
    entitlementSourceLabel =
      "Paid subscription — status from your payment provider record.";
  } else if (paidPlan && hasPro) {
    entitlementSourceLabel =
      "Pro access on your account — self-service billing is not active yet; access may be a manual grant.";
  }

  let billingStatusLabel = "No active self-service subscription.";
  if (!selfService) {
    billingStatusLabel = providerRegistered
      ? "Payment provider code present but checkout is disabled in this environment."
      : "Self-service billing is not connected.";
  } else if (paidActive) {
    billingStatusLabel = `Subscription status: ${status}.`;
  } else if (status === "canceled") {
    billingStatusLabel = "Subscription canceled.";
  }

  const showListedRecurringPrice =
    paidActive && selfService && hasStripeRecord;
  const listedRecurringPriceLabel = showListedRecurringPrice
    ? `$${PRICING.pro.monthly} / month`
    : null;

  const renewal =
    paidActive && profile?.current_period_end
      ? formatRenewal(profile.current_period_end)
      : null;

  return {
    accessTierLabel,
    hasProFeatureAccess: hasPro,
    paidSubscriptionActive: paidActive,
    billingStatusLabel,
    showListedRecurringPrice,
    listedRecurringPriceLabel,
    renewalDateLabel: renewal,
    entitlementSourceLabel,
    selfServiceBillingEnabled: selfService,
    paymentProviderRegistered: providerRegistered,
  };
}