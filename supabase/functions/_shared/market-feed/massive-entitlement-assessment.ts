/**
 * Bounded Massive/Polygon entitlement assessment (R07).
 * Snapshot probes supply **observational latency only** — never contractual entitlement.
 */

import { polygonEpochToMs } from "./polygon-epoch-ms.ts";

export type MassiveCapabilityStatus =
  | "verified"
  | "supported_technically"
  | "account_entitled"
  | "commercially_licensed"
  | "production_verified"
  | "unknown"
  | "not_entitled";

export type TradeTimestampProvenance = "last_trade_t" | "minute_aggregate_t";

export type MassiveObservationLatency = {
  trade_observation_ms: number | null;
  trade_timestamp_provenance: TradeTimestampProvenance | null;
  /** Provider metadata refresh — not a trade print clock. */
  provider_metadata_updated_ms: number | null;
  receive_to_trade_latency_ms: number | null;
};

export type MassiveEntitlementReport = {
  provider: "polygon";
  assessed_at: string;
  api_key_present: boolean;
  realtime_trades: MassiveCapabilityStatus;
  realtime_quotes: MassiveCapabilityStatus;
  realtime_aggregates: MassiveCapabilityStatus;
  delayed_trades: MassiveCapabilityStatus;
  overnight_session: MassiveCapabilityStatus;
  websocket_realtime_endpoint: MassiveCapabilityStatus;
  websocket_delayed_endpoint: MassiveCapabilityStatus;
  observation: MassiveObservationLatency | null;
  owner_actions: string[];
  probe_errors: string[];
};

const POLYGON_REST = "https://api.polygon.io";
const PROBE_TIMEOUT_MS = 10_000;
const MAX_RESPONSE_BYTES = 512_000;

export type SnapshotTickerBody = {
  ticker?: {
    updated?: number;
    lastTrade?: { t?: number; p?: number };
    min?: { t?: number; av?: number };
  };
  results?: unknown[];
  status?: string;
};

/** Extract trade-clock observations; never treat `updated` as last trade time. */
export function extractSnapshotObservationLatency(
  body: SnapshotTickerBody,
  receiveMs: number,
  options?: { activeTradingSession?: boolean },
): MassiveObservationLatency | null {
  const ticker = body.ticker;
  if (!ticker || typeof ticker !== "object") return null;

  const metadataUpdated = polygonEpochToMs(ticker.updated, receiveMs);
  const lastTradeMs = polygonEpochToMs(ticker.lastTrade?.t, receiveMs);
  const minMs = polygonEpochToMs(ticker.min?.t, receiveMs);

  let tradeMs: number | null = null;
  let provenance: TradeTimestampProvenance | null = null;
  if (lastTradeMs !== null) {
    tradeMs = lastTradeMs;
    provenance = "last_trade_t";
  } else if (minMs !== null) {
    tradeMs = minMs;
    provenance = "minute_aggregate_t";
  }

  const active = options?.activeTradingSession === true;
  let latency: number | null = null;
  if (active && tradeMs !== null && Number.isFinite(receiveMs)) {
    const delta = receiveMs - tradeMs;
    if (Number.isFinite(delta) && delta >= 0) latency = Math.trunc(delta);
  }

  if (tradeMs === null && metadataUpdated === null) return null;

  return {
    trade_observation_ms: tradeMs,
    trade_timestamp_provenance: provenance,
    provider_metadata_updated_ms: metadataUpdated,
    receive_to_trade_latency_ms: latency,
  };
}

/**
 * Snapshot HTTP outcome — entitlement dimensions stay UNKNOWN unless supported
 * by capability-specific contractual evidence (not provided here).
 */
export function assessMassiveEntitlementFromSnapshotProbe(input: {
  httpStatus: number;
  responseOk: boolean;
  resultsCount: number;
  observation: MassiveObservationLatency | null;
}): Pick<
  MassiveEntitlementReport,
  | "realtime_trades"
  | "realtime_quotes"
  | "realtime_aggregates"
  | "delayed_trades"
  | "observation"
  | "probe_errors"
> {
  const errors: string[] = [];
  if (!input.responseOk) {
    errors.push(`probe_http_${input.httpStatus}`);
  }
  if (input.responseOk && input.resultsCount === 0) {
    errors.push("snapshot_empty_results");
  }
  return {
    realtime_trades: "unknown",
    realtime_quotes: "unknown",
    realtime_aggregates: "unknown",
    delayed_trades: "unknown",
    observation: input.observation,
    probe_errors: errors,
  };
}

const DEFAULT_OWNER_ACTIONS = [
  "Confirm plan entitlements with Massive/Polygon (trades, quotes, aggregates, overnight) — snapshot latency does not prove subscription tier.",
  "Obtain commercial display/redistribution rights before non-delayed customer-facing labels.",
  "Validate WebSocket observation latency during an active RTH session; separate provider feed latency from Stocksist publication cadence.",
  "Attest overnight cumulative volume semantics before STOCKSIST_EQUITY_23X5_PROVIDER_OVERNIGHT_CONFIRMED.",
  "Review Massive Dec 2026 snapshot reset semantics (full-market vs single-ticker snapshot docs) for session volume interpretation only — not entitlement.",
];

export function sanitizeProbeFailure(_cause: unknown): string {
  return "probe_network_error";
}

/** At most one REST request — header auth, timeout, no redirects, no retries. */
export async function runBoundedMassiveEntitlementProbe(
  fetchImpl: typeof fetch,
  apiKey: string,
  nowMs: number = Date.now(),
  options?: { activeTradingSession?: boolean },
): Promise<MassiveEntitlementReport> {
  const key = apiKey.trim();
  const base: MassiveEntitlementReport = {
    provider: "polygon",
    assessed_at: new Date(nowMs).toISOString(),
    api_key_present: key.length > 0,
    realtime_trades: "unknown",
    realtime_quotes: "unknown",
    realtime_aggregates: "unknown",
    delayed_trades: "unknown",
    overnight_session: "unknown",
    websocket_realtime_endpoint: "supported_technically",
    websocket_delayed_endpoint: "supported_technically",
    observation: null,
    owner_actions: [...DEFAULT_OWNER_ACTIONS],
    probe_errors: [],
  };
  if (!key) {
    base.probe_errors.push("missing_api_key");
    return base;
  }

  const url =
    `${POLYGON_REST}/v2/snapshot/locale/us/markets/stocks/tickers/AAPL`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      return { ...base, probe_errors: ["probe_redirect_blocked"] };
    }
    const text = await res.text();
    if (text.length > MAX_RESPONSE_BYTES) {
      return { ...base, probe_errors: ["probe_response_too_large"] };
    }
    let body: SnapshotTickerBody = {};
    try {
      body = JSON.parse(text) as SnapshotTickerBody;
    } catch {
      return {
        ...base,
        probe_errors: [`probe_http_${res.status}`, "probe_json_invalid"],
      };
    }
    const resultsCount = Array.isArray(body.results)
      ? body.results.length
      : body.ticker
      ? 1
      : 0;
    const observation = extractSnapshotObservationLatency(body, nowMs, {
      activeTradingSession: options?.activeTradingSession,
    });
    const partial = assessMassiveEntitlementFromSnapshotProbe({
      httpStatus: res.status,
      responseOk: res.ok,
      resultsCount,
      observation,
    });
    return { ...base, ...partial, overnight_session: "unknown" };
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      return { ...base, probe_errors: ["probe_timeout"] };
    }
    return { ...base, probe_errors: [sanitizeProbeFailure(e)] };
  } finally {
    clearTimeout(timer);
  }
}