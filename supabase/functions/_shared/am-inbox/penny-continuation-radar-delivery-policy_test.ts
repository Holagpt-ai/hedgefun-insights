import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  PENNY_DOCUMENTED_PROVIDER_DELAY_MS,
} from "../config/penny-continuation.config.ts";
import { resolvePennyDataDeliveryFromRadarFeed } from "./penny-continuation-radar-delivery-policy.ts";

const NOW = Date.parse("2026-12-05T15:00:00.000Z");

Deno.test("penny delivery policy — delayed feed uses documented delay", () => {
  const out = resolvePennyDataDeliveryFromRadarFeed({
    marketDataFeedMode: "delayed",
    feedLatencyMs: null,
    feedTelemetryStale: false,
    evaluationClockMs: NOW,
  });
  assertEquals(out.ok, true);
  if (out.ok) {
    assertEquals(out.dataDeliveryPolicy, "documented_delayed");
    assertEquals(out.verifiedExpectedProviderDelayMs, PENNY_DOCUMENTED_PROVIDER_DELAY_MS);
  }
});

Deno.test("penny delivery policy — stale telemetry rejected", () => {
  const out = resolvePennyDataDeliveryFromRadarFeed({
    marketDataFeedMode: "delayed",
    feedLatencyMs: null,
    feedTelemetryStale: true,
    evaluationClockMs: NOW,
  });
  assertEquals(out.ok, false);
  if (!out.ok) assertEquals(out.rejectReason, "FEED_TELEMETRY_STALE");
});

Deno.test("penny delivery policy — unknown mode rejected", () => {
  const out = resolvePennyDataDeliveryFromRadarFeed({
    marketDataFeedMode: "not_a_mode",
    feedLatencyMs: 0,
    feedTelemetryStale: false,
    evaluationClockMs: NOW,
  });
  assertEquals(out.ok, false);
  if (!out.ok) assertEquals(out.rejectReason, "FEED_MODE_UNKNOWN");
});