import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildCommercialPatches,
  profilePlanFromLifecycle,
} from "./subscription-lifecycle.ts";

Deno.test("canceled subscription revokes paid plan", () => {
  assertEquals(profilePlanFromLifecycle("canceled", "pro_monthly"), "free");
});

Deno.test("active paid retains pro access plan", () => {
  assertEquals(profilePlanFromLifecycle("active", "pro_monthly"), "pro");
});

Deno.test("manual admin plan not affected by lifecycle helper", () => {
  const patches = buildCommercialPatches({
    userId: "u1",
    normalizedStatus: "active",
    billablePlan: "pro_monthly",
    periodEndIso: "2027-01-01T00:00:00.000Z",
    cancelAtPeriodEnd: false,
    providerSubscriptionId: "sub_1",
    providerCustomerId: "cus_1",
  });
  assertEquals(patches.profile.plan, "pro");
  assertEquals(patches.subscription.plan, "pro_monthly");
});