import { z } from "zod";
import type { ScannerSignalEnvelope } from "./contracts";
import { serializeNativeReplayExport } from "./replay-export";

const timestamp = z.iso.datetime({ offset: true });
const tradeDate = z.iso.date();
const generation = z.string().trim().min(1).max(128);
const symbol = z.string().regex(/^[A-Z0-9][A-Z0-9.-]{0,23}$/);
const marketClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
});
const captureSchema = z.object({
  schema_version: z.literal("1"),
  data_delay: z.literal("delayed"),
  venue: z.string().regex(/^[A-Z0-9]{4}$/),
  event: z.object({
    symbol,
    generation_id: generation,
    trading_date: tradeDate,
    session_kind: z.literal("market"),
    event_type: z.enum(["HOD_BREAK", "VWAP_RECLAIM"]),
    event_at: timestamp,
  }),
  candidate: z.object({
    symbol,
    generation_id: generation,
    trading_date: tradeDate,
    session_kind: z.literal("market"),
    last_price: z.number().positive(),
    last_price_at: timestamp,
    session_vwap: z.number().positive(),
    session_high: z.number().positive(),
    session_low: z.number().positive(),
    geometry_partial: z.literal(false),
    vwap_partial: z.literal(false),
    provider_as_of: timestamp,
    updated_at: timestamp,
  }),
  minute_bars: z.object({
    symbol,
    interval: z.literal("1m"),
    data_delay: z.literal("delayed"),
    session_open_utc_ms: z.number().int().positive(),
    session_close_utc_ms: z.number().int().positive(),
    bars: z.array(z.object({
      utcMs: z.number().int().positive(),
      open: z.number().positive(), high: z.number().positive(),
      low: z.number().positive(), close: z.number().positive(),
      volume: z.number().nonnegative(),
    })).min(2).max(390),
  }),
});

/** Convert a persisted event paired with its original candidate generation and delayed bars. */
export function serializeRadarReplayCapture(input: unknown): string {
  const parsed = captureSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Capture requires a delayed market-session event, complete candidate geometry, and delayed minute bars.");
  }
  const { event, candidate, minute_bars: tape, venue } = parsed.data;
  if (event.symbol !== candidate.symbol || event.symbol !== tape.symbol
    || event.trading_date !== candidate.trading_date || event.generation_id !== candidate.generation_id) {
    throw new Error("Event, candidate generation and bar instrument do not match.");
  }

  const open = tape.session_open_utc_ms;
  const close = tape.session_close_utc_ms;
  const eventMs = Date.parse(event.event_at);
  const detectedMs = Date.parse(candidate.updated_at);
  const providerMs = Date.parse(candidate.provider_as_of);
  const priceMs = Date.parse(candidate.last_price_at);
  if (new Date(open).toString() === "Invalid Date" || new Date(close).toString() === "Invalid Date"
    || marketClock.format(open) !== event.trading_date || marketClock.format(close - 1) !== event.trading_date
    || close <= open || close - open > 390 * 60_000
    || eventMs < open || detectedMs >= close || eventMs > detectedMs
    || providerMs < open || providerMs > detectedMs || priceMs < open || priceMs > providerMs
    || candidate.session_low > candidate.last_price || candidate.last_price > candidate.session_high) {
    throw new Error("Capture clocks or event-time price geometry are inconsistent.");
  }
  if (tape.bars.some((bar) => bar.utcMs < open || bar.utcMs + 60_000 > close)) {
    throw new Error("Minute bars must fall inside the captured regular session.");
  }

  const eventAt = new Date(eventMs).toISOString();
  const signal: ScannerSignalEnvelope = {
    schema_version: "1",
    signal_id: [event.trading_date, venue, event.symbol, event.event_type, eventAt].join("|"),
    strategy_candidate: "radar-hod-vwap-breakout-v1",
    symbol: event.symbol,
    venue,
    detected_at: new Date(detectedMs).toISOString(),
    event_at: eventAt,
    provider_at: new Date(providerMs).toISOString(),
    session: "regular",
    data_delay: "delayed",
    price: candidate.last_price,
    vwap: candidate.session_vwap,
    hod: candidate.session_high,
    lod: candidate.session_low,
    catalyst_evidence_ids: [],
    source_snapshot_version: event.generation_id,
  };
  return serializeNativeReplayExport(tape.bars, signal, close);
}
