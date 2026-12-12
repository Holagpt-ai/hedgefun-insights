import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  isInternalEntitlementPlan,
  mapProviderStatus,
  shouldApplyProviderEventOrdering,
  subscriptionDbStatusFromNormalized,
} from "./subscription-lifecycle.ts";

Deno.test("mapProviderStatus handles unpaid and incomplete", () => {
  assertEquals(mapProviderStatus("unpaid"), "past_due");
  assertEquals(mapProviderStatus("incomplete"), "pending_checkout");
});

Deno.test("ordering rejects stale provider events", () => {
  const ok = shouldApplyProviderEventOrdering({
    lastObservedAt: "2026-12-11T12:00:00.000Z",
    lastEventId: "evt_100",
    incomingObservedAt: "2026-12-11T11:00:00.000Z",
    incomingEventId: "evt_200",
  });
  assertEquals(ok, false);
});

Deno.test("ordering rejects ambiguous same-timestamp events", () => {
  const ok = shouldApplyProviderEventOrdering({
    lastObservedAt: "2026-12-11T12:00:00.000Z",
    lastEventId: "evt_b",
    incomingObservedAt: "2026-12-11T12:00:00.000Z",
    incomingEventId: "evt_a",
  });
  assertEquals(ok, false);
});

Deno.test("admin plans are internal entitlement", () => {
  assertEquals(isInternalEntitlementPlan("admin"), true);
  assertEquals(isInternalEntitlementPlan("pro"), false);
});

Deno.test("only active status maps to paid db subscription status for grant", () => {
  assertEquals(subscriptionDbStatusFromNormalized("trialing"), "trialing");
  assertEquals(subscriptionDbStatusFromNormalized("active"), "active");
});