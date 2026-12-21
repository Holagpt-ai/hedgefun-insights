import { useQuery } from "@tanstack/react-query";
import { loadCanonicalChartSeries } from "@/lib/chart/market-data-feed";

export function tickerQuickViewQueryKey(symbol: string) {
  return ["ticker-quick-view", symbol.trim().toUpperCase()] as const;
}

/** Loads bars only while a quick view is open (enabled=true). */
export function useTickerQuickViewSeries(symbol: string, enabled: boolean) {
  const upper = symbol.trim().toUpperCase();
  return useQuery({
    queryKey: tickerQuickViewQueryKey(upper),
    enabled: enabled && upper.length > 0,
    staleTime: 60_000,
    queryFn: async () => loadCanonicalChartSeries({ symbol: upper, rangeId: "5D" }),
  });
}