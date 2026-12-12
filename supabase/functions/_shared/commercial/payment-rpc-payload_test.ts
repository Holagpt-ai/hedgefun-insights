import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildPaymentRpcPayload,
  grantsEntitlementFromEvent,
} from "./payment-rpc-payload.ts";

Deno.test("trialing does not grant entitlement without owner policy", () => {
  const grant = grantsEntitlementFromEvent({
    provider: "stripe",
    eventId: "e1",
    type: "subscription.updated",
    observedAt: "2026-12-11T12:00:00.000Z",
    status: "trialing",
    billablePlan: "pro_monthly",
  });
  assertEquals(grant, false);
});

Deno.test("active checkout grants entitlement in rpc payload", () => {
  const payload = buildPaymentRpcPayload({
    provider: "stripe",
    eventId: "e2",
    type: "checkout.completed",
    observedAt: "2026-12-11T12:00:00.000Z",
    status: "active",
    billablePlan: "pro_monthly",
    entitlementGrant: true,
  }, "user-1");
  assertEquals(payload.grant_entitlement, true);
  assertEquals(payload.subscription_status, "active");
});

Deno.test("payment failure payload does not grant", () => {
  const payload = buildPaymentRpcPayload({
    provider: "stripe",
    eventId: "e3",
    type: "payment.failed",
    observedAt: "2026-12-11T12:00:00.000Z",
    entitlementGrant: false,
    status: "pending_checkout",
  }, "user-1");
  assertEquals(payload.grant_entitlement, false);
  assertEquals(payload.mutate_entitlement, false);
});