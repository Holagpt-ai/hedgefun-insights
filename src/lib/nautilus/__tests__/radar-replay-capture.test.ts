import { describe, expect, it } from "vitest";
import { serializeRadarReplayCapture } from "../radar-replay-capture";

const at = (time: string) => `2024-06-03T${time}:00Z`;
const ms = (time: string) => Date.parse(at(time));

function capture() {
  return {
    schema_version: "1", data_delay: "delayed", venue: "XNAS",
    event: {
      symbol: "TEST", generation_id: "synthetic-generation", trading_date: "2024-06-03",
      session_kind: "market", event_type: "HOD_BREAK", event_at: at("14:32"),
    },
    candidate: {
      symbol: "TEST", generation_id: "synthetic-generation", trading_date: "2024-06-03",
      session_kind: "market", last_price: 10.45, last_price_at: at("14:32"),
      session_vwap: 10, session_high: 10.45, session_low: 9.8,
      geometry_partial: false, vwap_partial: false,
      provider_as_of: at("14:32"), updated_at: at("14:33"),
    },
    minute_bars: {
      symbol: "TEST", interval: "1m", data_delay: "delayed",
      session_open_utc_ms: ms("13:30"), session_close_utc_ms: ms("20:00"),
      bars: ["14:32", "14:33", "14:34", "14:35"].map((time, index) => ({
        utcMs: ms(time), open: 10.45 + index * 0.2, high: 10.55 + index * 0.2,
        low: 10.40 + index * 0.2, close: 10.45 + index * 0.2, volume: 200_000,
      })),
    },
  };
}

describe("serializeRadarReplayCapture", () => {
  it("uses the persisted trigger and the later candidate observation independently", () => {
    const output = JSON.parse(serializeRadarReplayCapture(capture()));
    expect(output.signal).toMatchObject({
      event_at: "2024-06-03T14:32:00.000Z",
      provider_at: "2024-06-03T14:32:00.000Z",
      detected_at: "2024-06-03T14:33:00.000Z",
      source_snapshot_version: "synthetic-generation",
      hod: 10.45,
    });
    expect(output.strategy_config.slippage_bps).toBe(0);
  });

  it("rejects a candidate from a later generation", () => {
    const input = capture();
    input.candidate.generation_id = "later-generation";
    expect(() => serializeRadarReplayCapture(input)).toThrow("generation");
  });

  it("rejects provider data recorded after the candidate observation", () => {
    const input = capture();
    input.candidate.provider_as_of = at("14:36");
    expect(() => serializeRadarReplayCapture(input)).toThrow("clocks");
  });

  it("rejects bars outside the regular-session window and unknown delay", () => {
    const input = capture();
    input.minute_bars.bars[0].utcMs = ms("13:29");
    expect(() => serializeRadarReplayCapture(input)).toThrow("session");
    input.minute_bars.data_delay = "unknown";
    expect(() => serializeRadarReplayCapture(input)).toThrow("delayed");
  });
});
