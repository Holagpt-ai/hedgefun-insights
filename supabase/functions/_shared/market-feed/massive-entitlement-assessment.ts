/**
 * Bounded Massive/Polygon entitlement assessment (R07).
 * Never logs API keys or raw provider bodies.
 */

export type MassiveCapabilityStatus =
  | "verified"
  | "supported_technically"
  | "account_entitled"
  | "commercially_licensed"
  | "production_verified"
  | "unknown"
  | "not_entitled";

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
  snapshot_delay_observed_ms: number | null;
  owner_actions: string[];
  probe_errors: string[];
};

const POLYGON_REST = "https://api.polygon.io";

function polygonUpdatedToMs(updated: number | null | undefined): number | null {
  if (updated === null || updated === undefined || !Number.isFinite(updated)) {
    return null;
  }
  if (updated > 1e15) return Math.trunc(updated / 1_000_000);
  if (updated > 1e12) return Math.trunc(updated / 1_000);
  return Math.trunc(updated);
}

export function assessMassiveEntitlementFromSnapshotProbe(input: {
  httpStatus: number;
  responseOk: boolean;
  serverTimeMs: number | null;
  tickerUpdatedMs: number | null;
  resultsCount: number;
}): Pick<
  MassiveEntitlementReport,
  "realtime_trades" | "delayed_trades" | "snapshot_delay_observed_ms" | "probe_errors"
> {
  const errors: string[] = [];
  if (!input.responseOk) {
    errors.push(`snapshot_http_${input.httpStatus}`);
    return {
      realtime_trades: "unknown",
      delayed_trades: "unknown",
      snapshot_delay_observed_ms: null,
      probe_errors: errors,
    };
  }
  if (input.resultsCount === 0) {
    errors.push("snapshot_empty_results");
  }
  let delay: number | null = null;
  if (input.serverTimeMs !== null && input.tickerUpdatedMs !== null) {
    delay = input.serverTimeMs - input.tickerUpdatedMs;
    if (!Number.isFinite(delay) || delay < 0) delay = null;
  }
  const realtimeLikely = delay !== null && delay <= 60_000;
  const delayedLikely = delay !== null && delay >= 10 * 60_000;
  return {
    realtime_trades: realtimeLikely ? "account_entitled" : delayedLikely
      ? "not_entitled"
      : "unknown",
    delayed_trades: delayedLikely || !realtimeLikely ? "account_entitled" : "unknown",
    snapshot_delay_observed_ms: delay,
    probe_errors: errors,
  };
}

/** At most one REST request — safe for engineering entitlement checks. */
export async function runBoundedMassiveEntitlementProbe(
  fetchImpl: typeof fetch,
  apiKey: string,
  nowMs: number = Date.now(),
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
    snapshot_delay_observed_ms: null,
    owner_actions: [],
    probe_errors: [],
  };
  if (!key) {
    base.owner_actions.push("Configure POLYGON_API_KEY in Fly/Lovable secrets for entitlement probe.");
    base.probe_errors.push("missing_api_key");
    return base;
  }
  const url =
    `${POLYGON_REST}/v2/snapshot/locale/us/markets/stocks/tickers/AAPL?apiKey=${encodeURIComponent(key)}`;
  try {
    const res = await fetchImpl(url, { method: "GET" });
    const body = await res.json().catch(() => ({})) as {
      ticker?: { updated?: number };
      results?: unknown[];
      status?: string;
    };
    const tickerUpdatedMs = polygonUpdatedToMs(body.ticker?.updated);
    const resultsCount = Array.isArray(body.results)
      ? body.results.length
      : body.ticker
      ? 1
      : 0;
    const partial = assessMassiveEntitlementFromSnapshotProbe({
      httpStatus: res.status,
      responseOk: res.ok,
      serverTimeMs: nowMs,
      tickerUpdatedMs,
      resultsCount,
    });
    return {
      ...base,
      ...partial,
      realtime_quotes: partial.realtime_trades,
      realtime_aggregates: partial.realtime_trades,
      overnight_session: "unknown",
      owner_actions: partial.realtime_trades === "not_entitled"
        ? [
          "Confirm Massive Stocks Business plan includes consolidated real-time trades (not FMV-only).",
          "Verify overnight 21:00–04:00 ET session entitlement with provider support.",
          "Obtain commercial display/redistribution approval before claiming live market data in product UI.",
        ]
        : [
          "Validate WebSocket latency during an active RTH session before production_verified.",
          "Confirm overnight trades/volume semantics with provider before STOCKSIST_EQUITY_23X5_PROVIDER_OVERNIGHT_CONFIRMED.",
        ],
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch_failed";
    return {
      ...base,
      probe_errors: [msg.slice(0, 120)],
      owner_actions: ["Retry bounded probe from authorized environment; do not infer realtime from HTTP 200 alone."],
    };
  }
}