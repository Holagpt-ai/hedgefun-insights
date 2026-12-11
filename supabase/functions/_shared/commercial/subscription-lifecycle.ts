/**
 * Normalized subscription lifecycle (R08) — single authority for profile + subscriptions rows.
 */

import type { BillablePlanKey } from "./pricing-catalog.ts";

export type NormalizedSubscriptionStatus =
  | "free"
  | "pending_checkout"
  | "active"
  | "trialing"
  | "past_due"
  | "cancel_scheduled"
  | "canceled"
  | "expired"
  | "disputed";

export type ProfileCommercialPatch = {
  plan: string;
  subscription_status: string;
  current_period_end: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
};

export type SubscriptionRowPatch = {
  plan: BillablePlanKey | "free";
  status: string;
  current_period_end: string | null;
  current_period_start?: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
};

const PAID_ACCESS_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "cancel_scheduled",
]);

export function profilePlanFromLifecycle(
  status: NormalizedSubscriptionStatus,
  billablePlan: BillablePlanKey | "free",
): string {
  if (status === "free" || status === "canceled" || status === "expired") {
    return "free";
  }
  if (PAID_ACCESS_STATUSES.has(status) && billablePlan !== "free") {
    return "pro";
  }
  return "free";
}

export function mapProviderStatus(raw: string): NormalizedSubscriptionStatus {
  const s = raw.trim().toLowerCase();
  switch (s) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "cancelled":
      return "canceled";
    case "incomplete":
    case "incomplete_expired":
      return "pending_checkout";
    case "unpaid":
      return "past_due";
    case "paused":
      return "cancel_scheduled";
    default:
      return "free";
  }
}

export function buildCommercialPatches(input: {
  userId: string;
  normalizedStatus: NormalizedSubscriptionStatus;
  billablePlan: BillablePlanKey | "free";
  periodEndIso: string | null;
  periodStartIso?: string | null;
  cancelAtPeriodEnd: boolean;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
}): { profile: ProfileCommercialPatch; subscription: SubscriptionRowPatch } {
  const profilePlan = profilePlanFromLifecycle(
    input.normalizedStatus,
    input.billablePlan,
  );
  const subStatus =
    input.normalizedStatus === "cancel_scheduled"
      ? "active"
      : input.normalizedStatus === "free"
      ? "inactive"
      : input.normalizedStatus === "expired"
      ? "canceled"
      : input.normalizedStatus === "disputed"
      ? "past_due"
      : input.normalizedStatus;

  return {
    profile: {
      plan: profilePlan,
      subscription_status: subStatus,
      current_period_end: input.periodEndIso,
      stripe_customer_id: input.providerCustomerId ?? null,
      stripe_subscription_id: input.providerSubscriptionId ?? null,
    },
    subscription: {
      plan: input.billablePlan,
      status: subStatus,
      current_period_end: input.periodEndIso,
      current_period_start: input.periodStartIso ?? null,
      cancel_at_period_end: input.cancelAtPeriodEnd,
      stripe_customer_id: input.providerCustomerId ?? null,
      stripe_subscription_id: input.providerSubscriptionId ?? null,
    },
  };
}

/** Monotonic event ordering helper — newer wins when timestamps tie-break. */
export function shouldApplyProviderEvent(
  previousObservedAt: string | null | undefined,
  incomingObservedAt: string,
): boolean {
  if (!previousObservedAt) return true;
  const prev = Date.parse(previousObservedAt);
  const next = Date.parse(incomingObservedAt);
  if (!Number.isFinite(prev)) return true;
  if (!Number.isFinite(next)) return true;
  return next >= prev;
}