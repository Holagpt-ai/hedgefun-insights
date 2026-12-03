import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  loadVolumeBaselinesForSymbols,
  type VolumeBaselineDbClient,
} from "./load-volume-baselines.ts";

Deno.test("loadVolumeBaselinesForSymbols queries only requested symbols", async () => {
  const calls: string[][] = [];
  const sb = {
    from: (table: string) => ({
      select: () => ({
        eq: (_col: string, value: string) => {
          if (table === "screener_52w_baseline_state") {
            return {
              limit: async () => ({
                data: [{ current_generation_id: "gen-1", status: "available" }],
                error: null,
              }),
            };
          }
          return {
            in: async (_c: string, symbols: string[]) => {
              calls.push(symbols);
              return {
                data: symbols.map((symbol) => ({
                  symbol,
                  avg_volume_20d: 1_000_000,
                  volume_sessions_used: 20,
                  window_start_date: "2026-01-01",
                  window_end_date: "2026-01-31",
                })),
                error: null,
              };
            },
          };
        },
      }),
    }),
  } as unknown as VolumeBaselineDbClient;

  const map = await loadVolumeBaselinesForSymbols(sb, ["AAA", "BBB", "aaa"]);
  assertEquals(map.size, 2);
  assertEquals(calls.length, 1);
  assertEquals(calls[0].sort(), ["AAA", "BBB"]);
});