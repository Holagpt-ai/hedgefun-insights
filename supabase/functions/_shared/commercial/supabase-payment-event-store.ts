/**
 * @deprecated Durable processing uses apply_payment_provider_event_v1 only.
 * This module fails closed if consulted in production paths.
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { PaymentStorageUnavailableError } from "./payment-event-processor.ts";

export async function assertPaymentEventStorageAvailable(
  admin: SupabaseClient,
): Promise<void> {
  const { error } = await admin
    .from("payment_provider_events")
    .select("event_id")
    .limit(1);
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST204") {
      throw new PaymentStorageUnavailableError(error);
    }
    throw new PaymentStorageUnavailableError(error);
  }
}