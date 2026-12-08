/** Whether a ticker is a known listed stock or ETF in the public catalog (not unknown). */

export type PublicSecurityCatalogKind = "stock" | "etf" | "unknown";

export function classifyPublicSecurityCatalogSymbol(
  symbol: string,
  input: { stockSymbols: ReadonlySet<string>; etfSymbols: ReadonlySet<string> },
): PublicSecurityCatalogKind {
  const key = symbol.trim().toUpperCase();
  if (!key) return "unknown";
  if (input.etfSymbols.has(key)) return "etf";
  if (input.stockSymbols.has(key)) return "stock";
  return "unknown";
}

export function shouldNoindexUnknownStockDetailPath(input: {
  pathname: string;
  catalogKind: PublicSecurityCatalogKind;
}): boolean {
  if (!input.pathname.startsWith("/stocks/")) return false;
  return input.catalogKind === "unknown";
}