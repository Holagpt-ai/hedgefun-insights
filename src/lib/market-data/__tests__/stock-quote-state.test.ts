import { describe, expect, it } from "vitest";
import { MarketDataRequestError } from "@/lib/market-data/market-data-request-error";
import {
  buildStockQuoteViewModel,
  classifyQuoteFetchError,
  resolveSecurityListingState,
} from "@/lib/market-data/stock-quote-state";

describe("stock quote state", () => {
  it("does not classify listed securities as pre-IPO when snapshot fetch fails", () => {
    const listing = resolveSecurityListingState({
      snapshot: null,
      details: { list_date: "2010-01-01" },
      quoteFetchFailed: true,
    });
    expect(listing).toBe("unknown");
  });

  it("classifies confirmed pre-IPO only with future list date and no prints", () => {
    const listing = resolveSecurityListingState({
      snapshot: { day: { c: 0, v: 0 } },
      details: { list_date: "2099-01-01" },
    });
    expect(listing).toBe("confirmed_pre_ipo");
  });

  it("maps HTTP 429 to rate_limited without treating as IPO", () => {
    expect(classifyQuoteFetchError(new MarketDataRequestError(429, "limited", "1"))).toBe("rate_limited");
    const view = buildStockQuoteViewModel({
      ticker: "AAPL",
      session: "market",
      snapshot: null,
      details: { list_date: "2010-01-01", name: "Apple" },
      snapshotLoading: false,
      snapshotError: new MarketDataRequestError(429, "limited", "1"),
    });
    expect(view.isConfirmedPreIpo).toBe(false);
    expect(view.fetchStatus).toBe("rate_limited");
    expect(view.hasReliablePrice).toBe(false);
    expect(view.userMessage).toMatch(/rate limited/i);
  });

  it("maps HTTP 502 to temporarily unavailable", () => {
    expect(classifyQuoteFetchError(new MarketDataRequestError(502, "bad", null))).toBe(
      "temporarily_unavailable",
    );
  });

  it("uses valid snapshot for price and change", () => {
    const view = buildStockQuoteViewModel({
      ticker: "AAPL",
      session: "market",
      snapshot: {
        day: { c: 190 },
        prevDay: { c: 185 },
        todaysChange: 5,
        todaysChangePerc: 2.7,
      },
      details: { list_date: "2010-01-01" },
      snapshotLoading: false,
      snapshotError: null,
    });
    expect(view.hasReliablePrice).toBe(true);
    expect(view.header?.displayedPrice).toBe(190);
    expect(view.header?.change).toBe(5);
  });

  it("does not fabricate price from zero day close", () => {
    const view = buildStockQuoteViewModel({
      ticker: "AAPL",
      session: "market",
      snapshot: { day: { c: 0, v: 0 }, prevDay: { c: 0 } },
      details: { list_date: "2010-01-01" },
      snapshotLoading: false,
      snapshotError: null,
    });
    expect(view.hasReliablePrice).toBe(false);
    expect(view.isConfirmedPreIpo).toBe(false);
  });
});