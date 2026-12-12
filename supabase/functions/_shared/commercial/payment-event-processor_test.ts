import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  PaymentStorageUnavailableError,
  processNormalizedPaymentEvent,
} from "./payment-event-processor.ts";

Deno.test("missing payment storage fails closed without entitlement mutation", async () => {
  const admin = {
    rpc() {
      return Promise.resolve({
        data: null,
        error: { code: "42P01", message: "relation does not exist" },
      });
    },
    from() {
      throw new Error("from must not be called when rpc missing table");
    },
  };
  try {
    await processNormalizedPaymentEvent(admin as never, {
      provider: "stripe",
      eventId: "evt_1",
      type: "checkout.completed",
      observedAt: "2026-12-11T12:00:00.000Z",
      userId: "user-1",
      billablePlan: "pro_monthly",
      status: "active",
      entitlementGrant: true,
    });
    throw new Error("expected throw");
  } catch (e) {
    assertEquals(e instanceof PaymentStorageUnavailableError, true);
  }
});

Deno.test("rpc duplicate outcome does not imply applied twice", async () => {
  let rpcCalls = 0;
  const admin = {
    rpc() {
      rpcCalls += 1;
      return Promise.resolve({ data: { outcome: "duplicate" }, error: null });
    },
    from() {
      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null }) }),
        }),
      };
    },
  };
  const result = await processNormalizedPaymentEvent(admin as never, {
    provider: "stripe",
    eventId: "evt_dup",
    type: "checkout.completed",
    observedAt: "2026-12-11T12:00:00.000Z",
    userId: "user-1",
    billablePlan: "pro_monthly",
    status: "active",
    entitlementGrant: true,
  });
  assertEquals(result.outcome, "duplicate");
  assertEquals(rpcCalls, 1);
});

Deno.test("unresolved user returns retryable error from rpc", async () => {
  const admin = {
    rpc() {
      return Promise.resolve({
        data: { outcome: "error", code: "unresolved_user" },
        error: null,
      });
    },
    from() {
      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null }) }),
        }),
      };
    },
  };
  const result = await processNormalizedPaymentEvent(admin as never, {
    provider: "stripe",
    eventId: "evt_x",
    type: "checkout.completed",
    observedAt: "2026-12-11T12:00:00.000Z",
    status: "active",
    billablePlan: "pro_monthly",
    entitlementGrant: true,
  });
  assertEquals(result.outcome, "error");
  if (result.outcome === "error") {
    assertEquals(result.code, "unresolved_user");
    assertEquals(result.retryable, true);
  }
});