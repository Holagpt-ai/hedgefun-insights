import { stockDetailSymbolFromPath } from "../../../seo-boundaries.ts";
import type { QuoteFetchStatus } from "@/lib/market-data/stock-quote-state";

/** Public stock detail pages should not be indexed when the ticker is invalid or unknown-listed. */
export function shouldNoindexStockDetail(input: {
  pathname: string;
  fetchStatus: QuoteFetchStatus;
  listingState: "listed" | "confirmed_pre_ipo" | "unknown";
}): boolean {
  const symbol = stockDetailSymbolFromPath(input.pathname);
  if (!symbol) return true;
  if (input.fetchStatus === "invalid_ticker") return true;
  if (input.listingState === "confirmed_pre_ipo") return true;
  return false;
}