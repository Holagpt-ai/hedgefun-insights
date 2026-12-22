import { describe, expect, it } from "vitest";
import { parseChartRenderer, isTradeCanvasEnabled, isChartCopilotEnabled } from "@/config/chart-renderer.config";
import { intervalFromAggregateRequest } from "@/lib/chart/intervals";
import { honestDelayClass, parseMarketSession } from "@/lib/chart/session";
import { chartFeedCacheKey } from "@/lib/chart/market-data-feed";

describe("VI-01 chart contracts", () => {
  it("defaults the renderer to TradeCanvas", () => {
    expect(parseChartRenderer(undefined)).toBe("tradecanvas");
    expect(parseChartRenderer("")).toBe("tradecanvas");
    expect(parseChartRenderer("nope")).toBe("tradecanvas");
    expect(isTradeCanvasEnabled({})).toBe(true);
    expect(isTradeCanvasEnabled({ VITE_STOCKSIST_CHART_RENDERER: "lightweight" })).toBe(false);
    expect(isChartCopilotEnabled({})).toBe(false);
  });

  it("enables TradeCanvas only with an explicit env value", () => {
    expect(isTradeCanvasEnabled({ VITE_STOCKSIST_CHART_RENDERER: "tradecanvas" })).toBe(true);
    expect(parseChartRenderer("tradecanvas")).toBe("tradecanvas");
  });

  it("never upgrades delayed equity meta to realtime", () => {
    expect(honestDelayClass("realtime")).toBe("unknown");
    expect(honestDelayClass("delayed")).toBe("delayed");
    expect(honestDelayClass("live")).toBe("unknown");
  });

  it("parses session aliases without inventing overnight support", () => {
    expect(parseMarketSession("rth")).toBe("regular");
    expect(parseMarketSession("extended")).toBe("extended");
    expect(parseMarketSession("overnight")).toBe("unknown");
  });

  it("maps aggregate requests to canonical intervals", () => {
    expect(intervalFromAggregateRequest({ multiplier: 5, timespan: "minute" })).toBe("5m");
    expect(intervalFromAggregateRequest({ multiplier: 1, timespan: "hour" })).toBe("1h");
    expect(intervalFromAggregateRequest({ multiplier: 1, timespan: "day" })).toBe("1d");
  });

  it("builds cache keys from symbol, interval, session and data timestamp", () => {
    expect(chartFeedCacheKey({
      symbol: "aapl",
      interval: "5m",
      session: "regular",
      dataTimestamp: "2026-12-19T20:00:00.000Z",
    })).toBe("AAPL|5m|regular|2026-12-19T20:00:00.000Z");
  });
});
