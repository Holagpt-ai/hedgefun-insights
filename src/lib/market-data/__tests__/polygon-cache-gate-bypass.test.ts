import { afterEach, describe, expect, it, vi } from "vitest";
import {
  marketDataClientCacheKey,
  resetMarketDataClientCacheForTests,
  writeMarketDataClientCache,
} from "@/lib/market-data/client-session-cache";
import * as gate from "@/lib/market-data/market-data-client-gate";

describe("polygon cache bypasses network gate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    resetMarketDataClientCacheForTests();
  });

  it("returns cached snapshot without acquiring the client gate", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://test-project.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
    const url =
      "https://test-project.supabase.co/functions/v1/market-data?type=snapshot&ticker=MSFT";
    writeMarketDataClientCache(marketDataClientCacheKey(url), { day: { c: 99 } }, {
      freshness: "fresh",
      cache: "session",
      sourceAsOfMs: null,
      cacheAgeMs: 0,
      maxAgeSeconds: 30,
      providerDelay: "delayed",
      marketSession: null,
    });
    const spy = vi.spyOn(gate, "withMarketDataClientGate");
    const { getTickerSnapshot } = await import("@/lib/polygon");
    const body = await getTickerSnapshot("MSFT");
    expect(body).toEqual({ day: { c: 99 } });
    expect(spy).not.toHaveBeenCalled();
  });

  it("dedupes concurrent stock snapshot requests through one inflight fetch", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://test-project.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
    let fetches = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        fetches += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(JSON.stringify({ day: { c: 1 } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );
    const { getTickerSnapshot } = await import("@/lib/polygon");
    const [a, b] = await Promise.all([getTickerSnapshot("NVDA"), getTickerSnapshot("NVDA")]);
    expect(a).toEqual({ day: { c: 1 } });
    expect(b).toEqual({ day: { c: 1 } });
    expect(fetches).toBe(1);
  });
});