import { useMemo } from "react";
import { TradeCanvas } from "@tradecanvas/react";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND } from "@/config/brand";
import { calcHeikinAshi } from "@/lib/chart/indicators";
import type { ChartSeriesType, OHLCVData } from "@/lib/chart/types";

export interface TradeCanvasRendererProps {
  data: OHLCVData[];
  ticker: string;
  companyName?: string;
  height?: number;
  loading?: boolean;
  chartType?: ChartSeriesType;
  isDark?: boolean;
}

function toTradeCanvasBars(data: OHLCVData[], chartType: ChartSeriesType) {
  const source = chartType === "heikinashi" ? calcHeikinAshi(data).map((bar, i) => ({
    ...bar,
    volume: data[i]?.volume ?? 0,
  })) : data;
  return source.map((bar) => ({
    time: typeof bar.time === "number"
      ? (bar.time > 1e12 ? bar.time : bar.time * 1000)
      : Date.parse(String(bar.time)),
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    volume: "volume" in bar ? bar.volume : 0,
  }));
}

function tradeCanvasChartType(chartType: ChartSeriesType): "candlestick" | "line" | "area" | "heikinAshi" {
  if (chartType === "line") return "line";
  if (chartType === "area") return "area";
  if (chartType === "heikinashi") return "heikinAshi";
  return "candlestick";
}

/**
 * Candidate renderer only. Never pass an exchange adapter, stream, paper broker,
 * or trading overlay. Static delayed Stocksist bars only.
 */
export default function TradeCanvasRenderer({
  data,
  ticker,
  companyName,
  height = 400,
  loading = false,
  chartType = "candlestick",
  isDark = document.documentElement.classList.contains("dark"),
}: TradeCanvasRendererProps) {
  const seoTitle = companyName
    ? `${companyName} (${ticker}) Chart & Technical Analysis | ${BRAND.name}`
    : `${ticker} Technical Analysis Chart | ${BRAND.name}`;
  const bars = useMemo(() => toTradeCanvasBars(data, chartType), [data, chartType]);

  if (loading) {
    return <Skeleton className="w-full rounded-[var(--radius)]" style={{ height }} aria-label={seoTitle} />;
  }
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground border border-border rounded-[var(--radius)]"
        style={{ height }}
        aria-label={seoTitle}
        role="img"
      >
        No chart data available
      </div>
    );
  }

  return (
    <div
      className="w-full max-w-full overflow-hidden"
      style={{ height }}
      aria-label={seoTitle}
      role="img"
      data-testid="tradecanvas-renderer"
      data-stream="off"
      data-paper-broker="off"
    >
      <TradeCanvas
        symbol={ticker}
        data={bars}
        stream={false}
        chartType={tradeCanvasChartType(chartType)}
        theme={isDark ? "dark" : "light"}
        watermarkText={ticker}
        features={{ trading: false, tradingContextMenu: false, depth: false }}
        style={{ height: "100%", width: "100%" }}
      />
    </div>
  );
}
