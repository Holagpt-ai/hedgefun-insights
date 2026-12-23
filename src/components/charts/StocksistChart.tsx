import React, { Component, lazy, Suspense, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics";
import { isTradeCanvasEnabled, resolveChartRenderer } from "@/config/chart-renderer.config";
import type { ChartIndicatorId, ChartRendererId, ChartSeriesType, OHLCVData } from "@/lib/chart/types";
import LightweightChartsRenderer from "./renderers/LightweightChartsRenderer";

const TradeCanvasRenderer = lazy(() => import("./renderers/TradeCanvasRenderer"));

export type { OHLCVData } from "@/lib/chart/types";

export interface StocksistChartProps {
  data: OHLCVData[];
  ticker: string;
  companyName?: string;
  isPositive?: boolean;
  height?: number;
  loading?: boolean;
  chartType?: ChartSeriesType;
  initialChartType?: ChartSeriesType;
  onChartTypeChange?: (type: ChartSeriesType) => void;
  hideToolbar?: boolean;
  activeIndicators?: Set<ChartIndicatorId>;
  onToggleIndicator?: (indicator: ChartIndicatorId) => void;
  showCrosshairTooltip?: boolean;
  renderer?: ChartRendererId;
}

class RendererErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onError();
    trackEvent("chart_renderer_fallback", { renderer: "tradecanvas", fallback: "lightweight" });
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export default function StocksistChart({ renderer, initialChartType, ...props }: StocksistChartProps) {
  const [tradeCanvasFailed, setTradeCanvasFailed] = React.useState(false);
  const [chartType, setChartType] = React.useState(initialChartType);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [fullscreenHeight, setFullscreenHeight] = React.useState<number>();
  const [viewportFullscreen, setViewportFullscreen] = React.useState(false);

  React.useEffect(() => {
    if (props.hideToolbar) return;
    const updateSize = () => {
      const chart = containerRef.current;
      const controls = chart?.firstElementChild;
      setFullscreenHeight(chart && (viewportFullscreen || document.fullscreenElement === chart)
        ? Math.max(160, chart.clientHeight - (controls?.clientHeight ?? 0) - 88)
        : undefined);
    };
    updateSize();
    document.addEventListener("fullscreenchange", updateSize);
    window.addEventListener("resize", updateSize);
    return () => {
      document.removeEventListener("fullscreenchange", updateSize);
      window.removeEventListener("resize", updateSize);
    };
  }, [props.hideToolbar, viewportFullscreen]);

  React.useEffect(() => {
    if (!viewportFullscreen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewportFullscreen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [viewportFullscreen]);

  async function toggleFullscreen() {
    const chart = containerRef.current;
    if (!chart) return;
    if (viewportFullscreen) {
      setViewportFullscreen(false);
      return;
    }
    if (document.fullscreenElement === chart) {
      await document.exitFullscreen();
      return;
    }
    try {
      await chart.requestFullscreen();
    } catch {
      setViewportFullscreen(true);
    }
  }

  const requested = renderer ?? resolveChartRenderer();
  const useTradeCanvas = requested === "tradecanvas"
    && isTradeCanvasEnabled()
    && !tradeCanvasFailed;
  const fullscreen = viewportFullscreen || fullscreenHeight !== undefined;
  const chartProps = {
    ...props,
    height: fullscreenHeight ?? props.height,
    chartType: props.chartType ?? chartType,
    onChartTypeChange: props.onChartTypeChange ?? setChartType,
  };
  const fallback = <LightweightChartsRenderer {...chartProps} />;
  const chart = useTradeCanvas ? (
    <Suspense fallback={fallback}>
      <RendererErrorBoundary fallback={fallback} onError={() => setTradeCanvasFailed(true)}>
        <TradeCanvasRenderer {...chartProps} />
      </RendererErrorBoundary>
    </Suspense>
  ) : fallback;

  const fallbackNotice = tradeCanvasFailed && (
    <p role="status" className="px-2 py-1 text-xs text-muted-foreground">
      TradeCanvas could not load. Showing the fallback chart.
    </p>
  );

  if (props.hideToolbar) return <>{fallbackNotice}{chart}</>;

  return (
    <div ref={containerRef} className={viewportFullscreen
      ? "fixed inset-0 z-[100] overflow-auto bg-background p-3"
      : "min-w-0 max-w-full bg-background fullscreen:overflow-auto fullscreen:p-3"}>
      <div className="flex items-center justify-end gap-2 pb-1">
        <button
          type="button"
          aria-pressed={fullscreen}
          onClick={toggleFullscreen}
          className="rounded border border-border px-2 py-1 text-xs hover:bg-muted"
        >
          {fullscreen ? "Exit fullscreen" : "Fullscreen"}
        </button>
      </div>
      {fallbackNotice}
      {chart}
    </div>
  );
}
