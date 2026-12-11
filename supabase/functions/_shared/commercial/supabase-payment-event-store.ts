/**
 * Durable payment-event dedup via `payment_provider_events` (R08 migration).
 * Fails closed to "not processed" when table is absent — processor handles errors.
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { PaymentEventDedupStore } from "./payment-events.ts";

export function createSupabasePaymentEventStore(
  admin: SupabaseClient,
): PaymentEventDedupStore {
  return {
    async hasProcessed(provider, eventId) {
      const { data, error } = await admin
        .from("payment_provider_events")
        .select("event_id")
        .eq("provider", provider)
        .eq("event_id", eventId)
        .maybeSingle();
      if (error) {
        if (error.code === "42P01") return false;
        throw error;
      }
      return Boolean(data);
    },
    async markProcessed(provider, eventId, observedAt) {
      const { error } = await admin.from("payment_provider_events").insert({
        provider,
        event_id: eventId,
        observed_at: observedAt,
        processed_at: new Date().toISOString(),
      });
      if (error?.code === "23505") return;
      if (error?.code === "42P01") return;
      if (error) throw error;
    },
  };
}