import { describe, expect, it } from "vitest";
import {
  classifyStockCatalogLookup,
  stockDetailCanonicalFromCatalog,
} from "../../../../middleware-stock-catalog.ts";

const SITE = "https://stocksist.com";

describe("middleware stock catalog classification", () => {
  it("confirms unknown when both lookups succeed with zero rows", () => {
    const resolution = classifyStockCatalogLookup({
      credentialsPresent: true,
      etf: { ok: true, rowCount: 0 },
      stock: { ok: true, rowCount: 0 },
    });
    expect(resolution.kind).toBe("unknown_confirmed");
    const meta = stockDetailCanonicalFromCatalog("ZZZZQQ", resolution, SITE);
    expect(meta.robotsNoindex).toBe(true);
    expect(meta.canonicalUrl).toBeNull();
  });

  it("classifies valid stock and ETF securities", () => {
    const stock = classifyStockCatalogLookup({
      credentialsPresent: true,
      etf: { ok: true, rowCount: 0 },
      stock: { ok: true, rowCount: 1 },
    });
    expect(stock.kind).toBe("stock");
    expect(stockDetailCanonicalFromCatalog("AAPL", stock, SITE).canonicalUrl).toBe(
      "https://stocksist.com/stocks/AAPL",
    );

    const etf = classifyStockCatalogLookup({
      credentialsPresent: true,
      etf: { ok: true, rowCount: 1 },
      stock: { ok: true, rowCount: 0 },
    });
    expect(etf.kind).toBe("etf");
    expect(stockDetailCanonicalFromCatalog("SPY", etf, SITE).canonicalUrl).toBe(
      "https://stocksist.com/etf/SPY",
    );
  });

  it("treats missing credentials and failed lookups as unavailable (not unknown)", () => {
    const missing = classifyStockCatalogLookup({
      credentialsPresent: false,
      etf: { ok: false, rowCount: 0 },
      stock: { ok: false, rowCount: 0 },
    });
    expect(missing.kind).toBe("unavailable");
    const meta = stockDetailCanonicalFromCatalog("AAPL", missing, SITE);
    expect(meta.robotsNoindex).toBe(false);
    expect(meta.cachePolicy).toBe("no-store");

    const timeout = classifyStockCatalogLookup({
      credentialsPresent: true,
      fetchError: true,
      etf: { ok: false, rowCount: 0 },
      stock: { ok: false, rowCount: 0 },
    });
    expect(timeout.kind).toBe("unavailable");
    if (timeout.kind === "unavailable") expect(timeout.reason).toBe("timeout");

    const failed = classifyStockCatalogLookup({
      credentialsPresent: true,
      etf: { ok: false, rowCount: 0 },
      stock: { ok: true, rowCount: 1 },
    });
    expect(failed.kind).toBe("unavailable");
  });
});