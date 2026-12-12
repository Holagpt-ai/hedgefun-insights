/**
 * Normalized subscription lifecycle (R08) — ordering via payment_last_provider_event_* only.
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

/** Maps to subscriptions.status check constraint values. */
export function subscriptionDbStatusFromNormalized(
  status: NormalizedSubscriptionStatus,
): string {
  switch (status) {
    case "active":
    case "cancel_scheduled":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "disputed":
      return "past_due";
    case "canceled":
    case "expired":
      return "canceled";
    case "pending_checkout":
    case "free":
    default:
      return "inactive";
  }
}

export function shouldApplyProviderEventOrdering(input: {
  lastObservedAt: string | null | undefined;
  lastEventId: string | null | undefined;
  incomingObservedAt: string;
  incomingEventId: string;
}): boolean {
  const { lastObservedAt, lastEventId, incomingObservedAt, incomingEventId } =
    input;
  if (!lastObservedAt) return true;
  const prev = Date.parse(lastObservedAt);
  const next = Date.parse(incomingObservedAt);
  if (!Number.isFinite(prev) || !Number.isFinite(next)) return true;
  if (next > prev) return true;
  if (next < prev) return false;
  if (!lastEventId) return true;
  if (incomingEventId === lastEventId) return true;
  return false;
}

/** Manual / administrative Pro without a provider subscription id on profile. */
export function isManualProEntitlementProfile(input: {
  plan: string | null | undefined;
  stripe_subscription_id: string | null | undefined;
}): boolean {
  const plan = (input.plan ?? "").trim().toLowerCase();
  const subId = (input.stripe_subscription_id ?? "").trim();
  return plan === "pro" && subId.length === 0;
}

export function isInternalEntitlementPlan(plan: string | null | undefined): boolean {
  const p = (plan ?? "").trim().toLowerCase();
  return p === "admin" || p === "unlimited";
}