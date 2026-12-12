import { supabase } from "@/integrations/supabase/client";
import { isSelfServiceBillingEnabled } from "@/lib/commercial/payment-activation";
import type { CommercialPlanKey } from "@/config/commercial-plans";

export type BillingClientErrorCode =
  | "billing_disabled"
  | "unauthorized"
  | "invalid_plan"
  | "checkout_failed";

export async function startCommercialCheckout(
  planKey: CommercialPlanKey,
): Promise<
  | { ok: true; url: string }
  | { ok: false; code: BillingClientErrorCode; message: string }
> {
  if (!isSelfServiceBillingEnabled()) {
    return {
      ok: false,
      code: "billing_disabled",
      message: "Self-service billing is not enabled.",
    };
  }

  const { data, error } = await supabase.functions.invoke("commercial-checkout", {
    body: { planKey },
  });

  if (error) {
    return {
      ok: false,
      code: "checkout_failed",
      message: "Checkout could not be started.",
    };
  }

  if (data?.code === "billing_disabled" || data?.error === "billing_disabled") {
    return {
      ok: false,
      code: "billing_disabled",
      message: "Payment processing is not active.",
    };
  }

  const url = typeof data?.url === "string" ? data.url : null;
  if (!url) {
    return {
      ok: false,
      code: "checkout_failed",
      message: "Checkout session was not created.",
    };
  }

  return { ok: true, url };
}