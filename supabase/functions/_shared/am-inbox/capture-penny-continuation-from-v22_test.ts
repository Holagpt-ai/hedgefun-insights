import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  capturePennyContinuationHandoffsFromV22,
  filterPennyPricedRadarCandidates,
} from "./capture-penny-continuation-from-v22.ts";
import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";

function radarRow(over: Partial<RadarV22CandidateRow> = {}): RadarV22CandidateRow {
  return {
    symbol: "PNY",
    last_price: 0.85,
    session_kind: "regular",
    session_date: "2026-12-05",
    ...over,
  } as RadarV22CandidateRow;
}

Deno.test("penny capture disabled by default", async () => {
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => undefined,
    tradingDate: "2026-12-05",
    sessionKind: "regular",
    syncedAt: new Date().toISOString(),
    generationId: "gen-1",
    candidates: [radarRow()],
    persistRows: async () => 0,
  });
  assertEquals(summary.stop_reason, "disabled");
  assertEquals(summary.enabled, false);
});

Deno.test("penny price filter respects band", () => {
  assertEquals(filterPennyPricedRadarCandidates([radarRow({ last_price: 0.5 })]).length, 1);
  assertEquals(filterPennyPricedRadarCandidates([radarRow({ last_price: 1.01 })]).length, 0);
  assertEquals(filterPennyPricedRadarCandidates([radarRow({ last_price: null })]).length, 0);
});

Deno.test("penny capture skips non-regular session when enabled", async () => {
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => "true",
    tradingDate: "2026-12-05",
    sessionKind: "after-hours",
    syncedAt: new Date().toISOString(),
    generationId: "gen-1",
    candidates: [radarRow()],
    persistRows: async () => 0,
  });
  assertEquals(summary.stop_reason, "session_kind_unsupported");
});