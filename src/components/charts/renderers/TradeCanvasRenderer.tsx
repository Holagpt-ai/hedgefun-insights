import { useEffect, useMemo, useRef, useState } from "react";
import type { IndicatorSpec, OHLCBar } from "@tradecanvas/chart";
import { TradeCanvas, type TradeCanvasProps } from "@tradecanvas/react";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND } from "@/config/brand";
import { seriesUsesIntradayTimestamps } from "@/lib/chart/indicators";
import type { ChartIndicatorId, ChartSeriesType, OHLCVData } from "@/lib/chart/types";
import type { StocksistChartProps } from "../StocksistChart";
import ChartRendererToolbar from "./ChartRendererToolbar";

const defaultIndicators = new Set<ChartIndicatorId>(["volume"]);
const indicatorSpecs: Record<Exclude<ChartIndicatorId, "volume">, IndicatorSpec> = {
  sma20: { id: "sma", params: { period: 20 } },
  sma50: { id: "sma", params: { period: 50 } },
  sma200: { id: "sma", params: { period: 200 } },
  ema20: { id: "ema", params: { period: 20 } },
  vwap: { id: "vwap", params: { anchor: "all" } },
  rsi: "rsi",
  macd: "macd",
};

function toTradeCanvasBars(data: OHLCVData[]): OHLCBar[] {
  return data.map((bar) => ({
    ...bar,
    time: typeof bar.time === "number"
      ? (Math.abs(bar.time) >= 1e12 ? bar.time : bar.time * 1000)
      : Date.parse(bar.time),
  })).filter(({ time }) => Number.isFinite(time));
}

/** Render only the delayed snapshots supplied by Stocksist. */
export default function TradeCanvasRenderer({
  data,
  ticker,
  companyName,
  height = 400,
  loading = false,
  chartType: controlledChartType,
  onChartTypeChange,
  hideToolbar = false,
  activeIndicators: controlledIndicators,
  onToggleIndicator,
  showCrosshairTooltip = false,
}: Omit<StocksistChartProps, "renderer">) {
  const [localChartType, setLocalChartType] = useState<ChartSeriesType>(controlledChartType ?? "area");
  const [localIndicators, setLocalIndicators] = useState(defaultIndicators);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));
  const chartType = controlledChartType ?? localChartType;
  const activeIndicators = controlledIndicators ?? localIndicators;
  const bars = useMemo(() => toTradeCanvasBars(data), [data]);
  const indicators = useMemo(
    () => Array.from(activeIndicators).flatMap((id) => id === "volume" ? [] : [indicatorSpecs[id]]),
    [activeIndicators],
  );
  const chartRef = useRef<Parameters<NonNullable<TradeCanvasProps["onReady"]>>[0] | null>(null);
  const firstBarTime = bars[0]?.time;
  const secondBarTime = bars[1]?.time;
  const intraday = seriesUsesIntradayTimestamps(data);
  const seoTitle = companyName
    ? `${companyName} (${ticker}) Chart & Technical Analysis | ${BRAND.name}`
    : `${ticker} Technical Analysis Chart | ${BRAND.name}`;

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setIsDark(root.classList.contains("dark")));
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!loading && firstBarTime !== undefined) chartRef.current?.fitContent();
  }, [ticker, intraday, loading, firstBarTime, secondBarTime]);

  function setChartType(type: ChartSeriesType) {
    setLocalChartType(type);
    onChartTypeChange?.(type);
  }

  function toggleIndicator(id: ChartIndicatorId) {
    if (onToggleIndicator) {
      onToggleIndicator(id);
      return;
    }
    setLocalIndicators((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (loading) {
    return <Skeleton className="w-full rounded-[var(--radius)]" style={{ height }} aria-label={seoTitle} />;
  }
  if (!bars.length) {
    return (
      <div className="flex items-center justify-center text-sm text-muted-foreground" style={{ height }} role="img" aria-label={seoTitle}>
        No chart data available
      </div>
    );
  }


  return (
    <div className="w-full max-w-full overflow-hidden" aria-label={seoTitle} role="img" data-testid="tradecanvas-renderer">
      {!hideToolbar && (
        <ChartRendererToolbar
          chartType={chartType}
          setChartType={setChartType}
          activeIndicators={activeIndicators}
          toggleIndicator={toggleIndicator}
        />
      )}
      <div className="relative" style={{ height }}>
        <TradeCanvas
          key={`${ticker}:${intraday}`}
          symbol={ticker}
          data={bars}
          onReady={(chart) => { chartRef.current = chart; }}
          stream={false}
          chartType={chartType === "heikinashi" ? "heikinAshi" : chartType}
          theme={isDark ? "dark" : "light"}
          watermarkText={ticker}
          indicators={indicators}
          options={{ timeZone: intraday ? "America/New_York" : "UTC", numberLocale: "en-US" }}
          features={{
            trading: false,
            tradingContextMenu: false,
            depth: false,
            alerts: false,
            barCountdown: false,
            volume: activeIndicators.has("volume"),
            crosshairTooltip: showCrosshairTooltip,
          }}
          style={{ height: "100%", width: "100%" }}
        />

      </div>
    </div>
  );
}
