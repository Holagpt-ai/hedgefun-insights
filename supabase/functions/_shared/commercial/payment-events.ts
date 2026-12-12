/**
 * Provider-neutral payment events (R08).
 */

import type { BillablePlanKey } from "./pricing-catalog.ts";
import type { NormalizedSubscriptionStatus } from "./subscription-lifecycle.ts";

export type NormalizedPaymentEventType =
  | "checkout.completed"
  | "subscription.updated"
  | "subscription.canceled"
  | "payment.failed"
  | "invoice.paid";

export type NormalizedPaymentEvent = {
  provider: string;
  eventId: string;
  type: NormalizedPaymentEventType;
  observedAt: string;
  userId?: string;
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  billablePlan?: BillablePlanKey;
  status?: NormalizedSubscriptionStatus;
  periodEndIso?: string | null;
  periodStartIso?: string | null;
  cancelAtPeriodEnd?: boolean;
  /** When false, event is recorded but must not grant paid profile plan. */
  entitlementGrant?: boolean;
  /**
   * When false, durable store records the event only — no profile/subscription mutation
   * (failed checkout attempts, unknown prices on non-authoritative events).
   */
  mutateEntitlement?: boolean;
};

export type PaymentEventDedupStore = {
  hasProcessed(provider: string, eventId: string): Promise<boolean>;
  markProcessed(
    provider: string,
    eventId: string,
    observedAt: string,
  ): Promise<void>;
};

/** In-memory dedup for tests only. */
export function createInMemoryPaymentEventStore(): PaymentEventDedupStore {
  const seen = new Set<string>();
  return {
    async hasProcessed(provider, eventId) {
      return seen.has(`${provider}:${eventId}`);
    },
    async markProcessed(provider, eventId) {
      seen.add(`${provider}:${eventId}`);
    },
  };
}