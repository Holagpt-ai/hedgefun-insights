/** Stock catalog lookup classification for Vercel middleware (testable, no fetch). */

export type StockCatalogKind = "stock" | "etf" | "unknown_confirmed" | "unavailable";

export type StockCatalogResolution =
  | { kind: "stock" | "etf" | "unknown_confirmed" }
  | { kind: "unavailable"; reason: "missing_credentials" | "request_failed" | "timeout" };

export function classifyStockCatalogLookup(input: {
  credentialsPresent: boolean;
  fetchError?: boolean;
  etf: { ok: boolean; rowCount: number };
  stock: { ok: boolean; rowCount: number };
}): StockCatalogResolution {
  if (!input.credentialsPresent) {
    return { kind: "unavailable", reason: "missing_credentials" };
  }
  if (input.fetchError) {
    return { kind: "unavailable", reason: "timeout" };
  }
  if (!input.etf.ok || !input.stock.ok) {
    return { kind: "unavailable", reason: "request_failed" };
  }
  if (input.etf.rowCount > 0) return { kind: "etf" };
  if (input.stock.rowCount > 0) return { kind: "stock" };
  return { kind: "unknown_confirmed" };
}

export function isConfirmedUnknownStockCatalog(resolution: StockCatalogResolution): boolean {
  return resolution.kind === "unknown_confirmed";
}

export function stockDetailCanonicalFromCatalog(
  symbol: string,
  resolution: StockCatalogResolution,
  siteOrigin: string,
): { canonicalUrl: string | null; robotsNoindex: boolean; cachePolicy: "default" | "no-store" } {
  if (resolution.kind === "unavailable") {
    return {
      canonicalUrl: `${siteOrigin}/stocks/${symbol}`,
      robotsNoindex: false,
      cachePolicy: "no-store",
    };
  }
  if (resolution.kind === "unknown_confirmed") {
    return { canonicalUrl: null, robotsNoindex: true, cachePolicy: "default" };
  }
  if (resolution.kind === "etf") {
    return {
      canonicalUrl: `${siteOrigin}/etf/${symbol}`,
      robotsNoindex: false,
      cachePolicy: "default",
    };
  }
  return {
    canonicalUrl: `${siteOrigin}/stocks/${symbol}`,
    robotsNoindex: false,
    cachePolicy: "default",
  };
}