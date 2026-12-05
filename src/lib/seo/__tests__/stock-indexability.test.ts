import { describe, expect, it } from "vitest";
import { shouldNoindexStockDetail } from "@/lib/seo/stock-indexability";

describe("stock detail indexability", () => {
  it("noindexes invalid tickers and reserved routes", () => {
    expect(
      shouldNoindexStockDetail({
        pathname: "/stocks/compare",
        fetchStatus: "success",
        listingState: "listed",
      }),
    ).toBe(true);
    expect(
      shouldNoindexStockDetail({
        pathname: "/stocks/FAKECO",
        fetchStatus: "invalid_ticker",
        listingState: "unknown",
      }),
    ).toBe(true);
  });

  it("allows listed symbols with successful quotes", () => {
    expect(
      shouldNoindexStockDetail({
        pathname: "/stocks/AAPL",
        fetchStatus: "success",
        listingState: "listed",
      }),
    ).toBe(false);
  });
});