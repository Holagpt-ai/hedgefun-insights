import type { NormalizedPaymentEvent } from "./payment-events.ts";
import { mapProviderStatus, subscriptionDbStatusFromNormalized } from "./subscription-lifecycle.ts";
import type { BillablePlanKey } from "./pricing-catalog.ts";

export type PaymentRpcPayload = {
  provider: string;
  event_id: string;
  event_type: string;
  observed_at: string;
  user_id: string | null;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  billable_plan: BillablePlanKey | null;
  subscription_status: string | null;
  period_end: string | null;
  period_start: string | null;
  cancel_at_period_end: boolean | null;
  grant_entitlement: boolean;
  mutate_entitlement: boolean;
};

function defaultMutateEntitlement(event: NormalizedPaymentEvent): boolean {
  if (event.mutateEntitlement === false) return false;
  if (event.type === "payment.failed") return false;
  return true;
}

/** Only `active` subscription status grants paid profile plan (trialing deferred to owner policy). */
export function grantsEntitlementFromEvent(
  event: NormalizedPaymentEvent,
): boolean {
  if (event.type === "payment.failed") return false;
  if (event.entitlementGrant === false) return false;
  const status = event.status ?? mapProviderStatus("inactive");
  return status === "active";
}

export function buildPaymentRpcPayload(
  event: NormalizedPaymentEvent,
  userId: string | null,
): PaymentRpcPayload {
  const status = event.status ??
    (event.type === "subscription.canceled"
      ? "canceled"
      : mapProviderStatus("inactive"));

  const subStatus = subscriptionDbStatusFromNormalized(status);
  const grant = userId !== null && grantsEntitlementFromEvent(event);

  let billablePlan: BillablePlanKey | null = event.billablePlan ?? null;
  if (status === "canceled" || status === "expired" || status === "free") {
    billablePlan = event.billablePlan ?? null;
  }

  return {
    provider: event.provider,
    event_id: event.eventId,
    event_type: event.type,
    observed_at: event.observedAt,
    user_id: userId,
    provider_customer_id: event.providerCustomerId ?? null,
    provider_subscription_id: event.providerSubscriptionId ?? null,
    billable_plan: billablePlan,
    subscription_status: subStatus,
    period_end: event.periodEndIso ?? null,
    period_start: event.periodStartIso ?? null,
    cancel_at_period_end: event.cancelAtPeriodEnd ?? null,
    grant_entitlement: grant,
    mutate_entitlement: defaultMutateEntitlement(event),
  };
}