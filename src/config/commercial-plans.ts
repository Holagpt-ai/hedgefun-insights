import { PRICING } from "@/config/pricing";

/** Billable SKUs — amounts always from PRICING, never user input. */
export type CommercialPlanKey = "pro_monthly" | "pro_annual";

export const COMMERCIAL_PLAN_OPTIONS: {
  planKey: CommercialPlanKey;
  label: string;
  amountUsd: number;
  interval: "month" | "year";
}[] = [
  {
    planKey: "pro_monthly",
    label: `${PRICING.pro.label} Monthly`,
    amountUsd: PRICING.pro.monthly,
    interval: "month",
  },
  {
    planKey: "pro_annual",
    label: `${PRICING.pro.label} Annual`,
    amountUsd: PRICING.pro.annual,
    interval: "year",
  },
];

export function isCommercialPlanKey(value: unknown): value is CommercialPlanKey {
  return value === "pro_monthly" || value === "pro_annual";
}