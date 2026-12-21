import type { CanonicalBar } from "../chart/types";
import type { ScannerSignalEnvelope } from "./contracts";

const MAX_EXPORT_BYTES = 512 * 1024;
const MAX_BARS = 390;

/** Serialize an existing chart bar slice and scanner envelope for offline native replay. */
export function serializeNativeReplayExport(
  bars: readonly CanonicalBar[],
  signal: ScannerSignalEnvelope,
  sessionCloseUtcMs: number,
): string {
  if (signal.data_delay !== "delayed" || signal.session !== "regular") {
    throw new Error("Strategy Lab requires a regular-session delayed scanner signal.");
  }
  if (bars.length < 2 || bars.length > MAX_BARS) {
    throw new Error("Select 2 to 390 completed one-minute bars.");
  }
  const ordered = [...bars].sort((left, right) => left.utcMs - right.utcMs);
  const first = ordered[0].utcMs;
  const last = ordered[ordered.length - 1].utcMs;
  const detectedMs = Date.parse(signal.detected_at);
  if (!Number.isSafeInteger(sessionCloseUtcMs) || !Number.isFinite(detectedMs)
    || detectedMs < first || detectedMs > last || last + 60_000 > sessionCloseUtcMs
    || sessionCloseUtcMs - first > 390 * 60_000) {
    throw new Error("Signal, bars and close must fit within the same replay window.");
  }
  let previous = 0;
  for (const bar of ordered) {
    const { utcMs, open, high, low, close, volume } = bar;
    if (!Number.isSafeInteger(utcMs) || utcMs <= previous || utcMs % 60_000 !== 0
      || ![open, high, low, close, volume].every(Number.isFinite)
      || low <= 0 || low > Math.min(open, close) || Math.max(open, close) > high || volume < 0) {
      throw new Error("Replay requires unique, valid one-minute OHLCV bars.");
    }
    previous = utcMs;
  }

  const json = JSON.stringify({
    schema_version: "1",
    interval: "1m",
    symbol: signal.symbol,
    venue: signal.venue,
    session_close_utc_ms: sessionCloseUtcMs,
    signal,
    bars: ordered,
    strategy_config: {
      strategy_version: signal.strategy_candidate,
      risk_policy_version: "paper-native-bar-close-v1",
      slippage_bps: 0,
    },
  });
  if (new TextEncoder().encode(json).byteLength > MAX_EXPORT_BYTES) {
    throw new Error("Replay export exceeds the 512 KiB worker limit.");
  }
  return json;
}
