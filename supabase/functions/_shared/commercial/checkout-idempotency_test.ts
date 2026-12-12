import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildCheckoutIdempotencyKey } from "./checkout-session.ts";

Deno.test("same attempt id produces stable idempotency key", () => {
  const a = buildCheckoutIdempotencyKey("u1", "pro_monthly", "attempt-abc");
  const b = buildCheckoutIdempotencyKey("u1", "pro_monthly", "attempt-abc");
  assertEquals(a, b);
});

Deno.test("distinct attempts use distinct idempotency keys", () => {
  const a = buildCheckoutIdempotencyKey("u1", "pro_monthly", "attempt-1");
  const b = buildCheckoutIdempotencyKey("u1", "pro_monthly", "attempt-2");
  assertEquals(a === b, false);
});

Deno.test("monthly vs annual attempts do not share keys", () => {
  const monthly = buildCheckoutIdempotencyKey("u1", "pro_monthly", "x");
  const annual = buildCheckoutIdempotencyKey("u1", "pro_annual", "x");
  assertEquals(monthly === annual, false);
});