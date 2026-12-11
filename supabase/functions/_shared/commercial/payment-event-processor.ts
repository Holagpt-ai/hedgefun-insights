/**
 * Idempotent commercial event application (R08).
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { NormalizedPaymentEvent } from "./payment-events.ts";
import type { PaymentEventDedupStore } from "./payment-events.ts";
import {
  buildCommercialPatches,
  mapProviderStatus,
  shouldApplyProviderEvent,
} from "./subscription-lifecycle.ts";
import type { BillablePlanKey } from "./pricing-catalog.ts";

export type ProcessPaymentEventResult =
  | { outcome: "duplicate" }
  | { outcome: "applied" }
  | { outcome: "ignored"; reason: string }
  | { outcome: "error"; code: string };

export async function processNormalizedPaymentEvent(
  admin: SupabaseClient,
  event: NormalizedPaymentEvent,
  dedup: PaymentEventDedupStore,
): Promise<ProcessPaymentEventResult> {
  if (!event.eventId?.trim()) {
    return { outcome: "error", code: "missing_event_id" };
  }
  if (await dedup.hasProcessed(event.provider, event.eventId)) {
    return { outcome: "duplicate" };
  }

  if (event.type === "payment.failed") {
    await dedup.markProcessed(event.provider, event.eventId, event.observedAt);
    return { outcome: "ignored", reason: "payment_failed_no_entitlement_grant" };
  }

  let userId = event.userId;
  if (!userId && event.providerCustomerId) {
    const { data } = await admin
      .from("profiles")
      .select("id, updated_at")
      .eq("stripe_customer_id", event.providerCustomerId)
      .maybeSingle();
    userId = data?.id;
  }
  if (!userId && event.providerSubscriptionId) {
    const { data } = await admin
      .from("subscriptions")
      .select("user_id")
      .eq("stripe_subscription_id", event.providerSubscriptionId)
      .maybeSingle();
    userId = data?.user_id ?? undefined;
  }
  if (!userId) {
    return { outcome: "ignored", reason: "unresolved_user" };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("id, updated_at, plan, subscription_status")
    .eq("id", userId)
    .single();

  if (!profile) return { outcome: "error", code: "profile_missing" };

  if (
    !shouldApplyProviderEvent(
      (profile as { updated_at?: string }).updated_at,
      event.observedAt,
    )
  ) {
    await dedup.markProcessed(event.provider, event.eventId, event.observedAt);
    return { outcome: "ignored", reason: "stale_event" };
  }

  const normalizedStatus = event.status ??
    (event.type === "subscription.canceled"
      ? "canceled"
      : event.type === "checkout.completed"
      ? "active"
      : mapProviderStatus("active"));

  const billablePlan: BillablePlanKey | "free" = event.billablePlan ?? "free";

  const patches = buildCommercialPatches({
    userId,
    normalizedStatus,
    billablePlan: event.type === "subscription.canceled" ? "free" : billablePlan,
    periodEndIso: event.periodEndIso ?? null,
    periodStartIso: event.periodStartIso ?? null,
    cancelAtPeriodEnd: event.cancelAtPeriodEnd ?? false,
    providerCustomerId: event.providerCustomerId,
    providerSubscriptionId: event.providerSubscriptionId,
  });

  const { error: profileErr } = await admin
    .from("profiles")
    .update(patches.profile)
    .eq("id", userId);
  if (profileErr) return { outcome: "error", code: "profile_update_failed" };

  const { error: subErr } = await admin.from("subscriptions").upsert({
    user_id: userId,
    ...patches.subscription,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (subErr) return { outcome: "error", code: "subscription_upsert_failed" };

  await dedup.markProcessed(event.provider, event.eventId, event.observedAt);
  return { outcome: "applied" };
}