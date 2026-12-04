import {
  normalizeWarmSymbolList,
  symbolsMissingFloatCache,
  warmVerifiedFreeFloatBatch,
} from "./warm-free-float-batch.ts";

Deno.test("symbolsMissingFloatCache respects limit and cache", () => {
  const missing = symbolsMissingFloatCache(["AAPL", "MSFT", "AAPL"], new Set(["MSFT"]), 1);
  if (missing.length !== 1 || missing[0] !== "AAPL") throw new Error("cache miss selection wrong");
});

Deno.test("warmVerifiedFreeFloatBatch persists verified float only", async () => {
  const upserts: unknown[] = [];
  const db = {
    from: () => ({
      select: () => ({ in: async () => ({ data: [], error: null }) }),
      upsert: async (rows: unknown[]) => {
        upserts.push(...rows);
        return { error: null };
      },
    }),
  };
  const result = await warmVerifiedFreeFloatBatch({
    symbols: ["AAPL", "INVALID!!"],
    limit: 5,
    db: db as never,
    observedAtIso: "2026-12-03T00:00:00.000Z",
    minIntervalMs: 0,
    fetchFloat: async (ticker) => ({
      ok: true,
      status: 200,
      json: {
        results: {
          ticker,
          free_float: 1_000_000_000,
          effective_date: "2026-01-01",
        },
      },
    }),
  });
  if (result.persisted !== 1) throw new Error(`expected 1 persisted, got ${result.persisted}`);
  if (upserts.length !== 1) throw new Error("expected single upsert");
});

Deno.test("normalizeWarmSymbolList dedupes", () => {
  const list = normalizeWarmSymbolList(["aapl", "AAPL", "MSFT"], 10);
  if (list.length !== 2) throw new Error("dedupe failed");
});