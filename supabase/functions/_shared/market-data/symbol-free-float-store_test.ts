import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  computeFloatTurnover,
  upsertRowFromMassiveRecord,
} from "./symbol-free-float-store.ts";

Deno.test("computeFloatTurnover uses session volume over verified float", () => {
  assertEquals(computeFloatTurnover(5_000_000, 10_000_000), 0.5);
  assertEquals(computeFloatTurnover(null, 10_000_000), null);
  assertEquals(computeFloatTurnover(1, 0), null);
});

Deno.test("upsertRowFromMassiveRecord rejects null float", () => {
  assertEquals(
    upsertRowFromMassiveRecord({
      ticker: "AAA",
      float: null,
      as_of: "2026-10-01",
      source: "massive_float",
      status: "ok",
    }, "2026-10-02T00:00:00Z"),
    null,
  );
});