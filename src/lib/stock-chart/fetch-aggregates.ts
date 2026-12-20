import { loadCanonicalChartSeries } from "@/lib/chart/market-data-feed";
import type { ChartAggregateRequest } from "./chart-ranges";
import type { NormalizedBar } from "./normalize-bars";

export interface ChartAggregateResult {
  request: ChartAggregateRequest;
  bars: NormalizedBar[];
  usesPriorSessionFallback: boolean;
}

export async function fetchChartAggregateBars(
  ticker: string,
  rangeId: string,
  now = new Date(),
): Promise<ChartAggregateResult> {
  const series = await loadCanonicalChartSeries({ symbol: ticker, rangeId, now });
  return {
    request: series.request,
    bars: series.bars,
    usesPriorSessionFallback: series.usesPriorSessionFallback,
  };
}
