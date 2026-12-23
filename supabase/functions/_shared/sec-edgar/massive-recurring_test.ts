import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { planMassiveDates } from "./massive-recurring.ts";

Deno.test("Massive scans the finalized next date and independently rotates the late-arrival replay", () => {
  assertEquals(planMassiveDates("2026-12-22", "2026-12-22", new Date("2026-12-24T11:00:00Z")), {
    dates: ["2026-12-22", "2026-12-23"], through: "2026-12-23", cursor: "2026-12-16",
  });
  assertEquals(planMassiveDates("2026-12-23", "2026-12-16", new Date("2026-12-24T11:00:00Z")), {
    dates: ["2026-12-17"], through: "2026-12-23", cursor: "2026-12-18",
  });
});

Deno.test("Massive does not advance into the current Eastern filing date", () => {
  assertEquals(planMassiveDates("2026-12-22", "2026-12-22", new Date("2026-12-24T02:59:00Z")), {
    dates: ["2026-12-22"], through: "2026-12-22", cursor: "2026-12-16",
  });
});
