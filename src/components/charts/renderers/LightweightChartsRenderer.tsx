import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  CandlestickSeries,
  LineSeries,
  AreaSeries,
  HistogramSeries,
} from "lightweight-charts";
import type { IChartApi, MouseEventParams } from "lightweight-charts";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND } from "@/config/brand";
import {
  calcHeikinAshi,
  seriesUsesIntradayTimestamps,
} from "@/lib/chart/indicators";
import { buildIndicatorDrawPlan, RENDERER_TOOLBAR_INDICATORS } from "@/lib/chart/indicator-draw-plan";
import type { ChartIndicatorId, ChartSeriesType, OHLCVData } from "@/lib/chart/types";

export interface LightweightChartsRendererProps {
  data: OHLCVData[];
  ticker: string;
  companyName?: string;
  isPositive?: boolean;
  height?: number;
  loading?: boolean;
  chartType?: ChartSeriesType;
  onChartTypeChange?: (type: ChartSeriesType) => void;
  hideToolbar?: boolean;
  activeIndicators?: Set<ChartIndicatorId>;
  onToggleIndicator?: (indicator: ChartIndicatorId) => void;
  showCrosshairTooltip?: boolean;
}

export default function LightweightChartsRenderer({
  data,
  ticker,
  companyName,
  isPositive = true,
  height = 400,
  loading = false,
  chartType: controlledChartType,
  onChartTypeChange,
  hideToolbar = false,
  activeIndicators: controlledIndicators,
  onToggleIndicator,
  showCrosshairTooltip = false,
}: LightweightChartsRendererProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [internalChartType, setInternalChartType] = useState<ChartSeriesType>(controlledChartType ?? "area");
  const chartType = controlledChartType ?? internalChartType;
  const setChartType = (type: ChartSeriesType) => {
    setInternalChartType(type);
    onChartTypeChange?.(type);
  };
  const [internalIndicators, setInternalIndicators] = useState<Set<ChartIndicatorId>>(new Set(["volume"]));
  const activeIndicators = controlledIndicators ?? internalIndicators;
  const [isDark, setIsDark] = useState(document.documentElement.classList.contains("dark"));
  const [tooltip, setTooltip] = useState<OHLCVData | null>(null);

  const seoTitle = companyName
    ? `${companyName} (${ticker}) Chart & Technical Analysis | ${BRAND.name}`
    : `${ticker} Technical Analysis Chart | ${BRAND.name}`;

  useEffect(() => {
    const timer = setTimeout(() => setInView(true), 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || !chartContainerRef.current || !data.length) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const bg = isDark ? "#1e293b" : "#ffffff";
    const textColor = isDark ? "#94a3b8" : "#64748b";
    const gridColor = isDark ? "#334155" : "#f1f5f9";
    const borderColor = isDark ? "#334155" : "#e2e8f0";
    const upColor = "#16a34a";
    const downColor = "#dc2626";
    const accentColor = isPositive ? upColor : downColor;

    const rect = chartContainerRef.current.getBoundingClientRect();
    const measured = rect.width > 0 ? rect.width : chartContainerRef.current.clientWidth;
    const containerWidth =
      measured > 0
        ? Math.min(measured, typeof window !== "undefined" ? window.innerWidth : measured)
        : 0;
    if (containerWidth <= 0) return;
    const chart = createChart(chartContainerRef.current, {
      width: containerWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor,
        fontFamily: "DM Sans, sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        borderColor,
        scaleMargins: { top: 0.1, bottom: 0.2 },
      },
      timeScale: {
        borderColor,
        timeVisible: seriesUsesIntradayTimestamps(data),
        secondsVisible: false,
      },
    });

    chartRef.current = chart;
    if (!chartRef.current) return;

    if (chartType === "candlestick" || chartType === "heikinashi") {
      const series = chart.addSeries(CandlestickSeries, {
        upColor,
        downColor,
        borderUpColor: upColor,
        borderDownColor: downColor,
        wickUpColor: upColor,
        wickDownColor: downColor,
      });
      const seriesData = chartType === "heikinashi"
        ? calcHeikinAshi(data)
        : data.map((d) => ({ time: d.time, open: d.open, high: d.high, low: d.low, close: d.close }));
      series.setData(seriesData as never);
    } else if (chartType === "line") {
      const series = chart.addSeries(LineSeries, { color: accentColor, lineWidth: 2 });
      series.setData(data.map((d) => ({ time: d.time, value: d.close })) as never);
    } else {
      const series = chart.addSeries(AreaSeries, {
        lineColor: accentColor,
        topColor: accentColor + "40",
        bottomColor: accentColor + "00",
        lineWidth: 2,
      });
      series.setData(data.map((d) => ({ time: d.time, value: d.close })) as never);
    }

    const drawPlan = buildIndicatorDrawPlan(data, activeIndicators);

    if (activeIndicators.has("volume")) {
      const volSeries = chart.addSeries(HistogramSeries, {
        color: "#94a3b826",
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      volSeries.setData(data.map((d) => ({
        time: d.time,
        value: d.volume,
        color: d.close >= d.open ? upColor + "60" : downColor + "60",
      })) as never);
    }

    for (const item of drawPlan) {
      if (item.id === "volume" || item.kind === "pane") continue;
      const series = chart.addSeries(LineSeries, {
        color: item.color,
        lineWidth: 1,
        title: item.title,
      });
      series.setData(item.points as never);
    }

    const paneIds = [...new Set(drawPlan.filter((item) => item.kind === "pane").map((item) => item.id))];
    for (const paneId of paneIds) {
      const rows = drawPlan.filter((item) => item.id === paneId && item.points.length > 0);
      if (!rows.length) continue;
      const pane = chart.addPane();
      pane.setStretchFactor(0.28);
      for (const row of rows) {
        if (row.style === "histogram") {
          const series = pane.addSeries(HistogramSeries, { title: row.title });
          series.setData(row.points.map((point) => ({
            time: point.time,
            value: point.value,
            color: point.value >= 0 ? upColor + "90" : downColor + "90",
          })) as never);
        } else {
          const series = pane.addSeries(LineSeries, {
            color: row.color,
            lineWidth: 1,
            title: row.title,
          });
          series.setData(row.points as never);
        }
      }
    }
    if (paneIds.length > 0) {
      chart.panes()[0]?.setStretchFactor(1);
    }

    chart.timeScale().fitContent();

    const onMove = (param: MouseEventParams) => {
      if (!showCrosshairTooltip || !param.time) {
        setTooltip(null);
        return;
      }
      const match = data.find((d) => d.time === param.time);
      setTooltip(match ?? null);
    };
    if (showCrosshairTooltip) {
      chart.subscribeCrosshairMove(onMove);
    }

    const resizeObserver = new ResizeObserver(() => {
      if (chartContainerRef.current) {
        const newWidth = chartContainerRef.current.clientWidth;
        if (newWidth > 0) {
          chart.applyOptions({ width: newWidth });
        }
      }
    });
    resizeObserver.observe(chartContainerRef.current);

    return () => {
      if (showCrosshairTooltip) {
        chart.unsubscribeCrosshairMove(onMove);
      }
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [inView, data, chartType, activeIndicators, isDark, isPositive, height, ticker, showCrosshairTooltip]);

  const toggleIndicator = (ind: ChartIndicatorId) => {
    if (onToggleIndicator) {
      onToggleIndicator(ind);
      return;
    }
    setInternalIndicators((prev) => {
      const next = new Set(prev);
      if (next.has(ind)) next.delete(ind);
      else next.add(ind);
      return next;
    });
  };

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
        title={seoTitle}
      >
        No chart data available
      </div>
    );
  }

  const CHART_TYPES: { type: ChartSeriesType; label: string }[] = [
    { type: "area", label: "Area" },
    { type: "line", label: "Line" },
    { type: "candlestick", label: "Candles" },
    { type: "heikinashi", label: "Heikin-Ashi" },
  ];

  const INDICATORS = RENDERER_TOOLBAR_INDICATORS;

  return (
    <div
      ref={sentinelRef}
      className={`w-full max-w-full ${hideToolbar ? "overflow-hidden" : "border border-border rounded-[var(--radius)] overflow-hidden"}`}
      aria-label={seoTitle}
      title={seoTitle}
      role="img"
    >
      {!inView ? (
        <div className="animate-pulse bg-muted rounded-[var(--radius)]" style={{ height }} />
      ) : (
        <>
          {!hideToolbar && (
            <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-border bg-muted/30">
              <span className="text-[0.6875rem] font-semibold text-muted-foreground mr-1">Type:</span>
              {CHART_TYPES.map(({ type, label }) => (
                <button
                  key={type}
                  onClick={() => setChartType(type)}
                  className={`px-2.5 py-1 text-[0.75rem] rounded border transition-colors ${
                    chartType === type
                      ? "bg-accent-blue text-primary-foreground border-accent-blue"
                      : "border-border text-muted-foreground hover:border-accent-blue hover:text-accent-blue"
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="text-[0.6875rem] font-semibold text-muted-foreground ml-2 mr-1">Indicators:</span>
              {INDICATORS.map(({ id, label, color }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`chart-indicator-${id}`}
                  aria-pressed={activeIndicators.has(id)}
                  onClick={() => toggleIndicator(id)}
                  className={`px-2.5 py-1 text-[0.75rem] rounded border transition-colors ${
                    activeIndicators.has(id)
                      ? "text-white border-transparent"
                      : "border-border text-muted-foreground hover:border-accent-blue"
                  }`}
                  style={activeIndicators.has(id) ? { backgroundColor: color } : {}}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div ref={chartContainerRef} className="w-full max-w-full" style={{ height, position: "relative" }}>
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                fontSize: "clamp(32px, 6vw, 56px)",
                fontWeight: 700,
                color: isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(15, 23, 42, 0.09)",
                pointerEvents: "none",
                userSelect: "none",
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
                zIndex: 2,
              }}
            >
              {ticker}
            </div>
            {showCrosshairTooltip && tooltip ? (
              <div
                className="absolute left-2 top-2 z-10 rounded border border-border bg-background/95 px-2 py-1 text-[11px] text-foreground shadow-sm"
                data-testid="chart-ohlcv-tooltip"
              >
                O {tooltip.open} H {tooltip.high} L {tooltip.low} C {tooltip.close} V {tooltip.volume}
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
