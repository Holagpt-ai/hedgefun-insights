import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  loadRadarIntradayMetricOverlay,
  RADAR_INTRADAY_OVERLAY_DEADLINE_MS,
} from "./load-radar-intraday-metric-overlay.ts";

type Row = Record<string, unknown>;

function mockClient(handlers: {
  feed?: () => Promise<{ data: Row[] | null; error: { message: string } | null }>;
  candidates?: (
    args: { generationId: string; symbols: string[] },
  ) => Promise<{ data: Row[] | null; error: { message: string } | null }>;
}): Parameters<typeof loadRadarIntradayMetricOverlay>[0] {
  return {
    from: (table: string) => {
      const query = {
        _genId: "",
        _symbols: [] as string[],
        select: () => query,
        eq: (col: string, value: string) => {
          if (col === "generation_id") query._genId = value;
          if (col === "state_key") return query;
          return query;
        },
        in: (col: string, values: readonly string[]) => {
          if (col === "symbol") query._symbols = [...values];
          return query;
        },
        limit: async () => {
          if (table === "radar_v22_feed_state") {
            return handlers.feed?.() ?? { data: null, error: { message: "none" } };
          }
          return handlers.candidates?.({
            generationId: query._genId,
            symbols: query._symbols,
          }) ?? { data: null, error: { message: "none" } };
        },
        range: async () => ({ data: [], error: null }),
      };
      return { select: () => query };
    },
  };
}

Deno.test("loadRadarIntradayMetricOverlay: filters to publication symbols", async () => {
  const sb = mockClient({
    feed: async () => ({ data: [{ v2_generation_id: "gen-1" }], error: null }),
    candidates: async ({ symbols }) => {
      assertEquals(symbols, ["AAA", "BBB"]);
      return {
        data: [
          { symbol: "AAA", provider_as_of: "2026-11-28T15:00:00.000Z", rvol_5m: 2.5 },
          { symbol: "ZZZ", provider_as_of: "2026-11-28T15:00:00.000Z", rvol_5m: 9 },
        ],
        error: null,
      };
    },
  });
  const out = await loadRadarIntradayMetricOverlay(sb, { symbols: ["AAA", "BBB"] });
  assertEquals(out.length, 1);
  assertEquals(out[0].symbol, "AAA");
});

Deno.test("loadRadarIntradayMetricOverlay: candidate read error returns empty (no partial)", async () => {
  const sb = mockClient({
    feed: async () => ({ data: [{ v2_generation_id: "gen-1" }], error: null }),
    candidates: async () => ({ data: null, error: { message: "db" } }),
  });
  const out = await loadRadarIntradayMetricOverlay(sb, { symbols: ["AAA"] });
  assertEquals(out, []);
});

Deno.test("loadRadarIntradayMetricOverlay: expired deadline before candidates returns empty", async () => {
  const sb = mockClient({
    feed: async () => ({ data: [{ v2_generation_id: "gen-1" }], error: null }),
    candidates: async () => {
      throw new Error("should not be called");
    },
  });
  const started = Date.now() - RADAR_INTRADAY_OVERLAY_DEADLINE_MS - 1;
  const out = await loadRadarIntradayMetricOverlay(sb, {
    symbols: ["AAA"],
    startedAtMs: started,
    deadlineMs: RADAR_INTRADAY_OVERLAY_DEADLINE_MS,
  });
  assertEquals(out, []);
});