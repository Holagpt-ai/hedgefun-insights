import { resolvePaymentProcessor } from "./payment-activation-server.ts";
import { createStripeCheckoutAdapter } from "./stripe-adapter.ts";
import { runCheckoutSession, runPortalSession } from "./checkout-session.ts";
import {
  commercialCorsHeaders,
  jsonResponse,
  requireUser,
  serviceRoleClient,
} from "./http-auth.ts";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { isWebhookIngressEnabled } from "./payment-activation-server.ts";
import { stripeEventToNormalized } from "./stripe-adapter.ts";
import {
  mapRpcResult,
  PaymentOwnershipConflictError,
  PaymentStorageUnavailableError,
  processNormalizedPaymentEvent,
} from "./payment-event-processor.ts";
import { assertPaymentEventStorageAvailable } from "./supabase-payment-event-store.ts";

const readEnv = (k: string) => Deno.env.get(k);

function webhookHttpStatus(result: ReturnType<typeof mapRpcResult>): number {
  if (result.outcome === "error") {
    return result.retryable ? 503 : 500;
  }
  return 200;
}

export async function handleCommercialCheckout(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: commercialCorsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed", code: "method_not_allowed" }, 405);
  }

  try {
    const userResult = await requireUser(req);
    if (!userResult.ok) return userResult.response;

    if (resolvePaymentProcessor(readEnv) !== "stripe") {
      return jsonResponse({ error: "billing_disabled", code: "billing_disabled" }, 503);
    }

    const body = await req.json();
    const result = await runCheckoutSession(
      serviceRoleClient(),
      createStripeCheckoutAdapter(Deno.env.get("STRIPE_SECRET_KEY")!),
      readEnv,
      userResult.user,
      body,
    );
    if (!result.ok) {
      return jsonResponse({ error: result.code, code: result.code }, result.status);
    }
    return jsonResponse({ url: result.url });
  } catch (e) {
    if (e instanceof PaymentStorageUnavailableError) {
      return jsonResponse({ error: e.code, code: e.code }, 503);
    }
    return jsonResponse({ error: "checkout_failed", code: "checkout_failed" }, 500);
  }
}

export async function handleCommercialPortal(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: commercialCorsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed", code: "method_not_allowed" }, 405);
  }

  try {
    const userResult = await requireUser(req);
    if (!userResult.ok) return userResult.response;

    if (resolvePaymentProcessor(readEnv) !== "stripe") {
      return jsonResponse({ error: "billing_disabled", code: "billing_disabled" }, 503);
    }

    const body = await req.json().catch(() => ({}));
    const result = await runPortalSession(
      serviceRoleClient(),
      createStripeCheckoutAdapter(Deno.env.get("STRIPE_SECRET_KEY")!),
      readEnv,
      userResult.user.id,
      body?.returnUrl,
    );
    if (!result.ok) {
      return jsonResponse({ error: result.code, code: result.code }, result.status);
    }
    return jsonResponse({ url: result.url });
  } catch (e) {
    if (e instanceof PaymentStorageUnavailableError) {
      return jsonResponse({ error: e.code, code: e.code }, 503);
    }
    return jsonResponse({ error: "portal_failed", code: "portal_failed" }, 500);
  }
}

export async function handleCommercialWebhook(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 200 });
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  if (!isWebhookIngressEnabled(readEnv)) {
    return jsonResponse({ error: "webhook_disabled", code: "webhook_disabled" }, 503);
  }
  if (resolvePaymentProcessor(readEnv) !== "stripe") {
    return jsonResponse({ error: "processor_unavailable" }, 503);
  }

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return jsonResponse({ error: "invalid_signature", code: "invalid_signature" }, 400);
  }
  const secret = readEnv("STRIPE_WEBHOOK_SECRET");
  const stripeSecret = readEnv("STRIPE_SECRET_KEY");
  if (!secret || !stripeSecret) {
    return jsonResponse({ error: "webhook_not_configured" }, 503);
  }

  let event: Stripe.Event;
  try {
    const stripe = new Stripe(stripeSecret, { apiVersion: "2024-06-20" });
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      secret,
    );
  } catch {
    return jsonResponse({ error: "invalid_signature", code: "invalid_signature" }, 400);
  }

  const normalized = stripeEventToNormalized(event, readEnv);
  if (!normalized) {
    return jsonResponse({ received: true, outcome: "ignored" });
  }

  const admin = serviceRoleClient();
  try {
    await assertPaymentEventStorageAvailable(admin);
  } catch (e) {
    if (e instanceof PaymentStorageUnavailableError) {
      return jsonResponse({ error: e.code, code: e.code }, 503);
    }
    return jsonResponse({ error: "payment_storage_unavailable" }, 503);
  }

  try {
    const result = await processNormalizedPaymentEvent(admin, normalized);
    const status = webhookHttpStatus(result);
    if (result.outcome === "error") {
      return jsonResponse({ received: false, outcome: result.outcome, code: result.code }, status);
    }
    return jsonResponse({ received: true, outcome: result.outcome, reason: "reason" in result ? result.reason : undefined }, status);
  } catch (e) {
    if (e instanceof PaymentStorageUnavailableError) {
      return jsonResponse({ error: e.code, code: e.code }, 503);
    }
    if (e instanceof PaymentOwnershipConflictError) {
      return jsonResponse({ error: e.code, code: e.code }, 409);
    }
    return jsonResponse({ error: "webhook_processing_failed" }, 500);
  }
}