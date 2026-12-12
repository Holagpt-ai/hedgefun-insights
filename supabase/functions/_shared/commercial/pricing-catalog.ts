/**
 * Trusted server-side commercial catalog (R08).
 * Amounts mirror `src/config/pricing.ts` — plan keys never come from the client as prices.
 */

export type BillablePlanKey = "pro_monthly" | "pro_annual";

export type CatalogPlan = {
  planKey: BillablePlanKey;
  profilePlan: "pro";
  subscriptionPlan: BillablePlanKey;
  /** Listed USD — not charged without provider activation. */
  amountUsd: number;
  interval: "month" | "year";
};

/** Mirrors src/config/pricing.ts pro tier (do not drift). */
export const COMMERCIAL_CATALOG: Record<BillablePlanKey, CatalogPlan> = {
  pro_monthly: {
    planKey: "pro_monthly",
    profilePlan: "pro",
    subscriptionPlan: "pro_monthly",
    amountUsd: 5,
    interval: "month",
  },
  pro_annual: {
    planKey: "pro_annual",
    profilePlan: "pro",
    subscriptionPlan: "pro_annual",
    amountUsd: 50,
    interval: "year",
  },
};

export function isBillablePlanKey(raw: unknown): raw is BillablePlanKey {
  return raw === "pro_monthly" || raw === "pro_annual";
}

/**
 * Resolve provider price identifier from trusted env mapping.
 * Env keys are processor-agnostic; Stripe/Paddle adapters map them.
 */
export function resolveProviderPriceIdForPlan(
  planKey: BillablePlanKey,
  readEnv: (key: string) => string | undefined,
): string | null {
  const byPlan: Record<BillablePlanKey, string> = {
    pro_monthly: "PAYMENT_PRICE_ID_PRO_MONTHLY",
    pro_annual: "PAYMENT_PRICE_ID_PRO_ANNUAL",
  };
  const legacyStripe: Record<BillablePlanKey, string> = {
    pro_monthly: "STRIPE_PRICE_PRO_MONTHLY",
    pro_annual: "STRIPE_PRICE_PRO_ANNUAL",
  };
  const primary = readEnv(byPlan[planKey])?.trim();
  if (primary) return primary;
  const legacy = readEnv(legacyStripe[planKey])?.trim();
  return legacy || null;
}

export function billablePlanKeyFromProviderPriceId(
  priceId: string,
  readEnv: (key: string) => string | undefined,
): BillablePlanKey | null {
  const id = priceId.trim();
  if (!id) return null;
  for (const key of ["pro_monthly", "pro_annual"] as const) {
    const resolved = resolveProviderPriceIdForPlan(key, readEnv);
    if (resolved && resolved === id) return key;
  }
  return null;
}