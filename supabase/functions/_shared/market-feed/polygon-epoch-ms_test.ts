import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  polygonEpochToMs,
  PROVIDER_FUTURE_SKEW_MS,
} from "./polygon-epoch-ms.ts";

const NOW = Date.parse("2026-12-11T18:00:00.000Z");

Deno.test("polygonEpochToMs — seconds epoch", () => {
  assertEquals(polygonEpochToMs(1_765_473_200, NOW), 1_765_473_200_000);
});

Deno.test("polygonEpochToMs — millisecond epoch (must not divide by 1000)", () => {
  const ms = 1_765_473_200_123;
  assertEquals(polygonEpochToMs(ms, NOW), ms);
});

Deno.test("polygonEpochToMs — microsecond epoch", () => {
  assertEquals(
    polygonEpochToMs(1_765_473_200_123_456, NOW),
    1_765_473_200_123,
  );
});

Deno.test("polygonEpochToMs — nanosecond epoch", () => {
  assertEquals(
    polygonEpochToMs(1_765_473_200_123_456_789, NOW),
    1_765_473_200_123,
  );
});

Deno.test("polygonEpochToMs — invalid and missing", () => {
  assertEquals(polygonEpochToMs(null, NOW), null);
  assertEquals(polygonEpochToMs("not-a-number", NOW), null);
  assertEquals(polygonEpochToMs(42, NOW), null);
});

Deno.test("polygonEpochToMs — future observation rejected", () => {
  const future = NOW + PROVIDER_FUTURE_SKEW_MS + 1;
  assertEquals(polygonEpochToMs(future, NOW), null);
});