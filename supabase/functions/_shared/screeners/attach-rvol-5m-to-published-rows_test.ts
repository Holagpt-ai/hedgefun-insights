import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  attachPersistedRvol5mToRows,
  SCREENER_RVOL_5M_PUBLISH_TAB_IDS,
} from "./attach-rvol-5m-to-published-rows.ts";
import type { ScreenerResultRow } from "./rows.ts";

function baseRow(tabId: string, symbol: string, providerAsOf: string): ScreenerResultRow {
  return {
    tab_id: tabId,
    symbol,
    company_name: symbol,
    price: 10,
    change_percent: 5,
    volume: 1_000_000,
    avg_volume: null,
    rvol: null,
    float_shares: null,
    gap_percent: null,
    high_52w: null,
    low_52w: null,
    range_event: null,
    market_cap: null,
    prior_session_volume: 100_000,
    volume_ratio_prior_session: 10,
    avg_volume_20d: null,
    rvol_20d: null,
    day_high: null,
    day_low: null,
    provider_as_of: providerAsOf,
    sync_run_id: "run",
    updated_at: providerAsOf,
  };
}

Deno.test("attachPersistedRvol5m: coherent donor fills standard tab only", () => {
  const rows = [
    baseRow("gappers", "ABC", "2026-09-30T14:00:00.000Z"),
    baseRow("day_trade_radar", "ABC", "2026-09-30T14:00:00.000Z"),
  ];
  const donors = [
    {
      symbol: "ABC",
      provider_as_of: "2026-09-30T14:05:00.000Z",
      rvol_5m: 6.21,
    },
  ];
  const out = attachPersistedRvol5mToRows(rows, donors);
  assertEquals(out[0].rvol_5m, 6.21);
  assertEquals("rvol_5m" in out[1], false);
});

Deno.test("attachPersistedRvol5m: stale donor leaves null", () => {
  const rows = [baseRow("volume_spikes", "XYZ", "2026-09-30T11:35:00.000Z")];
  const donors = [
    {
      symbol: "XYZ",
      provider_as_of: "2026-09-30T12:11:00.000Z",
      rvol_5m: 4.5,
    },
  ];
  const out = attachPersistedRvol5mToRows(rows, donors);
  assertEquals(out[0].rvol_5m, null);
});

Deno.test("attachPersistedRvol5m: cross-session donor ignored (premarket vs RTH)", () => {
  const rows = [baseRow("gappers", "XYZ", "2026-11-28T14:15:00.000Z")];
  const donors = [
    {
      symbol: "XYZ",
      provider_as_of: "2026-11-28T15:00:00.000Z",
      rvol_5m: 3.3,
    },
  ];
  const out = attachPersistedRvol5mToRows(rows, donors);
  assertEquals(out[0].rvol_5m, null);
});

Deno.test("attachPersistedRvol5m: session-mismatch donor ignored", () => {
  const rows = [baseRow("unusual_volume", "LMN", "2026-09-30T14:00:00.000Z")];
  const donors = [
    {
      symbol: "LMN",
      provider_as_of: "2026-09-29T14:00:00.000Z",
      rvol_5m: 3.3,
    },
  ];
  const out = attachPersistedRvol5mToRows(rows, donors);
  assertEquals(out[0].rvol_5m, null);
});

Deno.test("attachPersistedRvol5m: does not manufacture values without donors", () => {
  const rows = [baseRow("gappers", "NOP", "2026-09-30T14:00:00.000Z")];
  const out = attachPersistedRvol5mToRows(rows, []);
  assertEquals(out[0].rvol_5m, null);
});

Deno.test("publish tab allowlist matches product standard tabs", () => {
  assertEquals(SCREENER_RVOL_5M_PUBLISH_TAB_IDS.has("gappers"), true);
  assertEquals(SCREENER_RVOL_5M_PUBLISH_TAB_IDS.has("day_trade_radar"), false);
});