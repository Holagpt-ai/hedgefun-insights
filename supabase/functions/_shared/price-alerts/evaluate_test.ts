import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { evaluatePriceAlert } from "./evaluate.ts";

const base = {
  condition: "price_above" as const,
  threshold: 10,
  referencePrice: null,
  lastObservedPrice: 9,
  lastQuoteObservedAtMs: null,
  armed: true,
  status: "active" as const,
  recurrence: "recurring" as const,
  cooldownMinutes: 60,
  lastTriggeredAtMs: null,
};

Deno.test("price alert crossing above", () => {
  const out = evaluatePriceAlert(
    base,
    { price: 11, observedAtMs: Date.now(), latency: "live_delayed" },
  );
  assertEquals(out.shouldTrigger, true);
});

Deno.test("unavailable quote does not initialize reference", () => {
  const out = evaluatePriceAlert(
    { ...base, condition: "percent_move_up", threshold: 5, lastObservedPrice: null },
    { price: 100, observedAtMs: Date.now(), latency: "unavailable" },
  );
  assertEquals(out.skipReason, "unavailable");
  assertEquals(out.nextReferencePrice, null);
});

Deno.test("out-of-order observation skipped", () => {
  const now = Date.now();
  const out = evaluatePriceAlert(
    { ...base, lastQuoteObservedAtMs: now - 30_000 },
    { price: 11, observedAtMs: now - 60_000, latency: "live_delayed" },
    now,
  );
  assertEquals(out.skipReason, "out_of_order");
});