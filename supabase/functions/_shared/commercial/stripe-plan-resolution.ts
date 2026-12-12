/**
 * Trusted billable plan resolution — provider price IDs are authoritative (R08).
 */

import type Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import {
  billablePlanKeyFromProviderPriceId,
  type BillablePlanKey,
} from "./pricing-catalog.ts";

export function primaryStripeSubscriptionPriceId(
  sub: Stripe.Subscription,
): string | null {
  const item = sub.items?.data?.[0];
  const price = item?.price?.id;
  return typeof price === "string" ? price : null;
}

function metadataPlanKey(
  sub: Stripe.Subscription | Stripe.Checkout.Session,
): BillablePlanKey | null {
  const meta = sub.metadata?.planKey;
  if (meta === "pro_annual" || meta === "pro_monthly") return meta;
  return null;
}

/** Price ID from env is authoritative; metadata may corroborate but cannot override. */
export function resolveBillablePlanFromStripeSubscription(
  sub: Stripe.Subscription,
  readEnv: (key: string) => string | undefined,
): BillablePlanKey | null {
  const priceId = primaryStripeSubscriptionPriceId(sub);
  const fromPrice = priceId
    ? billablePlanKeyFromProviderPriceId(priceId, readEnv)
    : null;
  const metaPlan = metadataPlanKey(sub);
  if (fromPrice && metaPlan && fromPrice !== metaPlan) return null;
  return fromPrice;
}

export function resolveBillablePlanFromCheckoutSession(
  session: Stripe.Checkout.Session,
  readEnv: (key: string) => string | undefined,
): BillablePlanKey | null {
  const linePrice = session.line_items?.data?.[0]?.price?.id;
  const fromPrice = typeof linePrice === "string"
    ? billablePlanKeyFromProviderPriceId(linePrice, readEnv)
    : null;
  const metaPlan = metadataPlanKey(session);
  if (fromPrice && metaPlan && fromPrice !== metaPlan) return null;
  return fromPrice;
}