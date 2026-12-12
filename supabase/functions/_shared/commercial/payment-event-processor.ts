/**
 * Durable atomic payment event application via apply_payment_provider_event_v1 (R08).
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { NormalizedPaymentEvent } from "./payment-events.ts";
import { buildPaymentRpcPayload } from "./payment-rpc-payload.ts";

export type ProcessPaymentEventResult =
  | { outcome: "duplicate" }
  | { outcome: "applied" }
  | { outcome: "ignored"; reason: string }
  | { outcome: "error"; code: string; retryable: boolean };

export class PaymentStorageUnavailableError extends Error {
  readonly code = "payment_storage_unavailable";
  constructor(cause?: unknown) {
    super("payment_provider_events storage unavailable");
    this.name = "PaymentStorageUnavailableError";
    if (cause) this.cause = cause;
  }
}

export function mapRpcResult(data: unknown): ProcessPaymentEventResult {
  if (!data || typeof data !== "object") {
    return { outcome: "error", code: "invalid_rpc_response", retryable: true };
  }
  const row = data as Record<string, unknown>;
  const outcome = String(row.outcome ?? "");
  if (outcome === "duplicate") return { outcome: "duplicate" };
  if (outcome === "applied") return { outcome: "applied" };
  if (outcome === "ignored") {
    return {
      outcome: "ignored",
      reason: String(row.reason ?? "ignored"),
    };
  }
  if (outcome === "error") {
    const code = String(row.code ?? "apply_failed");
    const retryable = code === "unresolved_user" ||
      code === "invalid_payload" ||
      code === "apply_failed" ||
      code === "ownership_mismatch";
    return { outcome: "error", code, retryable };
  }
  return { outcome: "error", code: "unknown_rpc_outcome", retryable: true };
}

export class PaymentOwnershipConflictError extends Error {
  readonly code = "ownership_conflict";
  constructor() {
    super("payment event user conflicts with established customer ownership");
    this.name = "PaymentOwnershipConflictError";
  }
}

async function resolveUserId(
  admin: SupabaseClient,
  event: NormalizedPaymentEvent,
): Promise<string | null> {
  const metadataUserId = event.userId?.trim() || null;
  let mappedUserId: string | null = null;

  if (event.providerCustomerId) {
    const { data, error } = await admin
      .from("profiles")
      .select("id")
      .eq("stripe_customer_id", event.providerCustomerId)
      .maybeSingle();
    if (error) throw new PaymentStorageUnavailableError(error);
    if (data?.id) mappedUserId = data.id as string;
  }
  if (!mappedUserId && event.providerSubscriptionId) {
    const { data, error } = await admin
      .from("subscriptions")
      .select("user_id")
      .eq("stripe_subscription_id", event.providerSubscriptionId)
      .maybeSingle();
    if (error) throw new PaymentStorageUnavailableError(error);
    if (data?.user_id) mappedUserId = data.user_id as string;
  }

  if (metadataUserId && mappedUserId && metadataUserId !== mappedUserId) {
    throw new PaymentOwnershipConflictError();
  }

  return metadataUserId ?? mappedUserId;
}

export async function processNormalizedPaymentEvent(
  admin: SupabaseClient,
  event: NormalizedPaymentEvent,
): Promise<ProcessPaymentEventResult> {
  if (!event.eventId?.trim()) {
    return { outcome: "error", code: "missing_event_id", retryable: false };
  }

  const userId = await resolveUserId(admin, event);
  const payload = buildPaymentRpcPayload(event, userId);

  const { data, error } = await admin.rpc("apply_payment_provider_event_v1", {
    payload,
  });

  if (error) {
    if (
      error.code === "42P01" || error.code === "PGRST202" ||
      error.message?.includes("payment_apply_profile_missing")
    ) {
      if (error.code === "42P01" || error.code === "PGRST202") {
        throw new PaymentStorageUnavailableError(error);
      }
      return { outcome: "error", code: "apply_failed", retryable: true };
    }
    return { outcome: "error", code: "rpc_failed", retryable: true };
  }

  return mapRpcResult(data);
}