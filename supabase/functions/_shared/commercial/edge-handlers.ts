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
import {
  isWebhookIngressEnabled,
} from "./payment-activation-server.ts";
import { stripeEventToNormalized } from "./stripe-adapter.ts";
import { processNormalizedPaymentEvent } from "./payment-event-processor.ts";
import { createSupabasePaymentEventStore } from "./supabase-payment-event-store.ts";
import { createInMemoryPaymentEventStore } from "./payment-events.ts";

const readEnv = (k: string) => Deno.env.get(k);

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
  } catch {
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
  } catch {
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

  try {
    const payload = await req.text();
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      return jsonResponse({ error: "invalid_signature", code: "invalid_signature" }, 400);
    }
    const secret = readEnv("STRIPE_WEBHOOK_SECRET");
    if (!secret) {
      return jsonResponse({ error: "webhook_not_configured" }, 503);
    }

    let event: Stripe.Event;
    try {
      const stripe = new Stripe(readEnv("STRIPE_SECRET_KEY")!, {
        apiVersion: "2024-06-20",
      });
      event = stripe.webhooks.constructEvent(payload, signature, secret);
    } catch {
      return jsonResponse({ error: "invalid_signature", code: "invalid_signature" }, 400);
    }

    const normalized = stripeEventToNormalized(event);
    if (!normalized) {
      return jsonResponse({ received: true, outcome: "ignored" });
    }

    const admin = serviceRoleClient();
    const dedup = createSupabasePaymentEventStore(admin);
    try {
      const result = await processNormalizedPaymentEvent(admin, normalized, dedup);
      return jsonResponse({ received: true, outcome: result.outcome });
    } catch {
      const result = await processNormalizedPaymentEvent(
        admin,
        normalized,
        createInMemoryPaymentEventStore(),
      );
      return jsonResponse({ received: true, outcome: result.outcome, store: "memory_fallback" });
    }
  } catch {
    return jsonResponse({ error: "webhook_processing_failed" }, 500);
  }
}