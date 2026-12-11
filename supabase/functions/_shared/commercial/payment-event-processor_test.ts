import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createInMemoryPaymentEventStore } from "./payment-events.ts";
import { processNormalizedPaymentEvent } from "./payment-event-processor.ts";

Deno.test("duplicate webhook events are idempotent", async () => {
  const store = createInMemoryPaymentEventStore();
  const updates: unknown[] = [];
  const admin = {
    from(table: string) {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null }),
              single: async () => ({
                data: {
                  id: "user-1",
                  updated_at: "2026-01-01T00:00:00.000Z",
                  plan: "free",
                  subscription_status: "inactive",
                },
              }),
            }),
          }),
          update: (patch: unknown) => {
            updates.push(patch);
            return { eq: () => ({ error: null }) };
          },
        };
      }
      if (table === "subscriptions") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null }),
            }),
          }),
          upsert: () => ({ error: null }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };

  const event = {
    provider: "mock",
    eventId: "evt_1",
    type: "checkout.completed" as const,
    observedAt: "2026-12-11T12:00:00.000Z",
    userId: "user-1",
    billablePlan: "pro_monthly" as const,
    providerCustomerId: "cus_1",
    providerSubscriptionId: "sub_1",
    status: "active" as const,
  };

  const first = await processNormalizedPaymentEvent(
    admin as never,
    event,
    store,
  );
  assertEquals(first.outcome, "applied");

  const second = await processNormalizedPaymentEvent(
    admin as never,
    event,
    store,
  );
  assertEquals(second.outcome, "duplicate");
  assertEquals(updates.length, 1);
});

Deno.test("payment.failed never grants entitlement", async () => {
  const store = createInMemoryPaymentEventStore();
  let profileUpdates = 0;
  const admin = {
    from() {
      return {
        update: () => {
          profileUpdates += 1;
          return { eq: () => ({ error: null }) };
        },
      };
    },
  };
  const result = await processNormalizedPaymentEvent(
    admin as never,
    {
      provider: "mock",
      eventId: "evt_fail",
      type: "payment.failed",
      observedAt: "2026-12-11T12:00:00.000Z",
      userId: "user-1",
    },
    store,
  );
  assertEquals(result.outcome, "ignored");
  assertEquals(profileUpdates, 0);
});