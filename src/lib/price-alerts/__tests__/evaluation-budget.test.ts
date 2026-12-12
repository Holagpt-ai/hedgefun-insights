import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_SYMBOL_QUOTES,
  orderSymbolsForQuoteFetch,
  parseMaxSymbolQuotes,
  partitionSymbolQuoteBudget,
} from "@/lib/price-alerts/evaluation-budget";

describe("price alert evaluation budget", () => {
  it("parses and validates max symbol quotes", () => {
    expect(parseMaxSymbolQuotes(undefined)).toBe(DEFAULT_MAX_SYMBOL_QUOTES);
    expect(parseMaxSymbolQuotes("0")).toBe(DEFAULT_MAX_SYMBOL_QUOTES);
    expect(parseMaxSymbolQuotes("12.9")).toBe(12);
  });

  it("orders symbols by oldest evaluation first", () => {
    const order = orderSymbolsForQuoteFetch(
      ["ZZZ", "AAA", "MMM"],
      new Map([
        ["ZZZ", 100],
        ["AAA", 50],
        ["MMM", 200],
      ]),
    );
    expect(order).toEqual(["AAA", "ZZZ", "MMM"]);
  });

  it("defers symbols beyond the configured cap", () => {
    const { symbolsToFetch, deferredSymbols } = partitionSymbolQuoteBudget(
      ["A", "B", "C", "D"],
      2,
    );
    expect(symbolsToFetch).toEqual(["A", "B"]);
    expect([...deferredSymbols]).toEqual(["C", "D"]);
  });
});