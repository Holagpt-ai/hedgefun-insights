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

export type CommercialSubscriptionStatus =
  | "none"
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "inactive";

export type SubscriptionPresentation = {
  accessTierLabel: "Free" | "Pro" | "Internal";
  /** Feature gates (plan) — not proof of payment. */
  hasProFeatureAccess: boolean;
  /** Provider-backed commercial subscription (Stripe id + billable status). */
  verifiedPaidSubscription: boolean;
  commercialStatus: CommercialSubscriptionStatus;
  billingStatusLabel: string;
  showListedRecurringPrice: boolean;
  listedRecurringPriceLabel: string | null;
  renewalDateLabel: string | null;
  entitlementSourceLabel: string;
  selfServiceBillingEnabled: boolean;
  paymentProviderRegistered: boolean;
  /** Checkout return URL may show welcome only when this is true. */
  allowCheckoutSuccessCelebration: boolean;
};

const VERIFIED_COMMERCIAL_STATUSES = new Set([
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

function normalizeStatus(raw: string | null | undefined): CommercialSubscriptionStatus {
  const s = (raw ?? "inactive").toLowerCase();
  if (s === "active" || s === "trialing" || s === "past_due" || s === "canceled") {
    return s;
  }
  return "inactive";
}

export function buildSubscriptionPresentation(
  profile: SubscriptionProfileSlice | null | undefined,
): SubscriptionPresentation {
  const plan = profile?.plan ?? null;
  const commercialStatus = normalizeStatus(profile?.subscription_status);
  const hasPro = hasProAccess(plan);
  const paidPlan = isPaidPlan(plan);
  const internal = isInternalPlan(plan);
  const hasStripeRecord = Boolean(profile?.stripe_subscription_id?.trim());
  const verifiedPaid =
    paidPlan &&
    hasStripeRecord &&
    VERIFIED_COMMERCIAL_STATUSES.has(commercialStatus);
  const selfService = isSelfServiceBillingEnabled();
  const providerRegistered = isPaymentProviderRegistered();

  let accessTierLabel: SubscriptionPresentation["accessTierLabel"] = "Free";
  if (internal) accessTierLabel = "Internal";
  else if (hasPro) accessTierLabel = "Pro";

  let entitlementSourceLabel =
    "Free tier — feature access follows your profile plan in the database.";
  if (internal) {
    entitlementSourceLabel =
      "Internal grant — Pro features without a customer subscription record.";
  } else if (hasPro && !verifiedPaid) {
    entitlementSourceLabel =
      "Pro features on your account — not a verified paid subscription (manual or legacy grant).";
  } else if (verifiedPaid && selfService) {
    entitlementSourceLabel =
      "Verified paid subscription — status tied to your payment provider record.";
  } else if (verifiedPaid) {
    entitlementSourceLabel =
      "Payment provider record on file — self-service checkout is not enabled in this app build.";
  }

  let billingStatusLabel = "No verified paid subscription on file.";
  if (!selfService) {
    billingStatusLabel = providerRegistered
      ? "Self-service billing disabled; no checkout in this environment."
      : "Self-service billing is not connected.";
  } else if (verifiedPaid) {
    billingStatusLabel = `Verified subscription status: ${commercialStatus}.`;
  } else if (commercialStatus === "canceled") {
    billingStatusLabel = "Previous subscription canceled.";
  } else if (hasPro && paidPlan && !hasStripeRecord) {
    billingStatusLabel =
      "Pro plan on profile without payment-provider subscription id — treat as manual grant.";
  }

  const showListedRecurringPrice =
    verifiedPaid && selfService && hasStripeRecord;
  const listedRecurringPriceLabel = showListedRecurringPrice
    ? `$${PRICING.pro.monthly} / month`
    : null;

  const renewal =
    verifiedPaid &&
    selfService &&
    hasStripeRecord &&
    profile?.current_period_end
      ? formatRenewal(profile.current_period_end)
      : null;

  return {
    accessTierLabel,
    hasProFeatureAccess: hasPro,
    verifiedPaidSubscription: verifiedPaid,
    commercialStatus,
    billingStatusLabel,
    showListedRecurringPrice,
    listedRecurringPriceLabel,
    renewalDateLabel: renewal,
    entitlementSourceLabel,
    selfServiceBillingEnabled: selfService,
    paymentProviderRegistered: providerRegistered,
    allowCheckoutSuccessCelebration: verifiedPaid && selfService,
  };
}

/** @deprecated Use verifiedPaidSubscription — kept for transitional imports. */
export function paidSubscriptionActiveFromPresentation(
  view: SubscriptionPresentation,
): boolean {
  return view.verifiedPaidSubscription;
}