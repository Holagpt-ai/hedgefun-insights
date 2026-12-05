/**
 * Maps Radar publish feed telemetry → Penny Continuation data-delivery contract.
 * Fail closed when feed evidence is stale or mode is unknown.
 */

import {
  PENNY_DOCUMENTED_PROVIDER_DELAY_MS,
  type PennyDataDeliveryPolicy,
} from "../config/penny-continuation.config.ts";
import {
  deriveMarketFeedDisplayTier,
  type MarketFeedTelemetry,
} from "../market-feed/telemetry.ts";
import { isMarketDataFeedMode } from "../market-feed/config.ts";

export type PennyRadarFeedTelemetryInput = {
  marketDataFeedMode: string | null | undefined;
  feedLatencyMs: number | null | undefined;
  feedTelemetryStale: boolean | null | undefined;
  evaluationClockMs: number;
};

export type PennyRadarDeliveryPolicyOutcome =
  | {
    ok: true;
    dataDeliveryPolicy: PennyDataDeliveryPolicy;
    verifiedExpectedProviderDelayMs: number;
  }
  | {
    ok: false;
    rejectReason: "FEED_TELEMETRY_STALE" | "FEED_MODE_UNKNOWN" | "FEED_DELAY_UNSUPPORTED";
  };

function normalizedLatencyMs(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.trunc(value);
}

export function resolvePennyDataDeliveryFromRadarFeed(
  input: PennyRadarFeedTelemetryInput,
): PennyRadarDeliveryPolicyOutcome {
  if (input.feedTelemetryStale === true) {
    return { ok: false, rejectReason: "FEED_TELEMETRY_STALE" };
  }

  const rawMode = typeof input.marketDataFeedMode === "string"
    ? input.marketDataFeedMode.trim().toLowerCase()
    : "";
  if (!rawMode || !isMarketDataFeedMode(rawMode)) {
    return { ok: false, rejectReason: "FEED_MODE_UNKNOWN" };
  }

  const latencyMs = normalizedLatencyMs(input.feedLatencyMs);
  const telemetry: Partial<MarketFeedTelemetry> = {
    feed_mode: rawMode,
    latency_ms: latencyMs,
    stale: false,
    connection_state: "subscribed",
    last_message_at: new Date(input.evaluationClockMs).toISOString(),
  };

  const displayTier = deriveMarketFeedDisplayTier(telemetry, input.evaluationClockMs);

  if (displayTier === "stale" || displayTier === "unknown" || displayTier === "connecting") {
    return { ok: false, rejectReason: "FEED_DELAY_UNSUPPORTED" };
  }

  if (rawMode === "delayed" || displayTier === "delayed") {
    return {
      ok: true,
      dataDeliveryPolicy: "documented_delayed",
      verifiedExpectedProviderDelayMs: PENNY_DOCUMENTED_PROVIDER_DELAY_MS,
    };
  }

  if (
    latencyMs !== null &&
    latencyMs >= PENNY_DOCUMENTED_PROVIDER_DELAY_MS
  ) {
    return { ok: false, rejectReason: "FEED_DELAY_UNSUPPORTED" };
  }

  return {
    ok: true,
    dataDeliveryPolicy: "near_real_time",
    verifiedExpectedProviderDelayMs: 0,
  };
}