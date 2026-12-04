import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { overlayVerifiedFloatOnScreenerRows } from "./overlay-verified-float.ts";
import type { ScreenerResultRow } from "./rows.ts";

const baseRow = (): ScreenerResultRow => ({
  tab_id: "gappers",
  symbol: "AAA",
  company_name: "AAA",
  price: 10,
  change_percent: 5,
  volume: 1_000_000,
  avg_volume: null,
  rvol: null,
  float_shares: null,
  gap_percent: 2,
  high_52w: null,
  low_52w: null,
  range_event: null,
  market_cap: null,
  prior_session_volume: null,
  volume_ratio_prior_session: null,
  day_high: null,
  day_low: null,
  avg_volume_20d: null,
  rvol_20d: null,
  provider_as_of: "2026-10-06T14:00:00.000Z",
  sync_run_id: "run",
  updated_at: "2026-10-06T14:00:00.000Z",
});

Deno.test("overlay applies fresh verified float only", () => {
  const now = Date.parse("2026-10-06T15:00:00.000Z");
  const map = new Map([["AAA", {
    symbol: "AAA",
    security_id: null,
    float_shares: 4_000_000,
    measurement_date: "2026-09-23",
    source: "massive_float",
    observed_at: "2026-10-05T12:00:00.000Z",
    provider_status: "ok",
  }]]);
  const out = overlayVerifiedFloatOnScreenerRows([baseRow()], map, now);
  assertEquals(out[0]?.float_shares, 4_000_000);
});

Deno.test("stale float observation is not overlaid", () => {
  const now = Date.parse("2026-12-01T15:00:00.000Z");
  const map = new Map([["AAA", {
    symbol: "AAA",
    security_id: null,
    float_shares: 4_000_000,
    measurement_date: "2026-09-23",
    source: "massive_float",
    observed_at: "2026-08-01T12:00:00.000Z",
    provider_status: "ok",
  }]]);
  const out = overlayVerifiedFloatOnScreenerRows([baseRow()], map, now);
  assertEquals(out[0]?.float_shares, null);
});