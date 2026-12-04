import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { classifySecNonPublicationDay } from "./sec-non-publication-calendar.ts";

Deno.test("SEC holiday — Veterans Day 2026-11-11", () => {
  const c = classifySecNonPublicationDay("2026-11-11");
  assertEquals(c?.reason, "sec_holiday");
  assertEquals(c?.label.includes("Veterans"), true);
});

Deno.test("SEC holiday — Thanksgiving 2026-11-26", () => {
  const c = classifySecNonPublicationDay("2026-11-26");
  assertEquals(c?.reason, "sec_holiday");
  assertEquals(c?.label.includes("Thanksgiving"), true);
});

Deno.test("ordinary weekday is not non-publication", () => {
  assertEquals(classifySecNonPublicationDay("2026-10-27"), null);
});

Deno.test("Saturday is weekend non-publication", () => {
  assertEquals(classifySecNonPublicationDay("2026-11-07")?.reason, "weekend");
});