import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  COMMERCIAL_CATALOG,
  isBillablePlanKey,
  resolveProviderPriceIdForPlan,
} from "./pricing-catalog.ts";

Deno.test("catalog amounts match client pricing pro tier", () => {
  assertEquals(COMMERCIAL_CATALOG.pro_monthly.amountUsd, 5);
  assertEquals(COMMERCIAL_CATALOG.pro_annual.amountUsd, 50);
});

Deno.test("reject unknown plan keys", () => {
  assertEquals(isBillablePlanKey("pro_monthly"), true);
  assertEquals(isBillablePlanKey("price_abc"), false);
});

Deno.test("price ids come from trusted env only", () => {
  const env = (k: string) =>
    k === "PAYMENT_PRICE_ID_PRO_MONTHLY" ? "price_trusted" : undefined;
  assertEquals(
    resolveProviderPriceIdForPlan("pro_monthly", env),
    "price_trusted",
  );
  assertEquals(resolveProviderPriceIdForPlan("pro_annual", env), null);
});