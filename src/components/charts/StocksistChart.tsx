import React, { Component, lazy, Suspense, type ReactNode } from "react";
import { isTradeCanvasCandidateEnabled, resolveChartRenderer } from "@/config/chart-renderer.config";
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
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export default function StocksistChart({ renderer, ...props }: StocksistChartProps) {
  const [tradeCanvasFailed, setTradeCanvasFailed] = React.useState(false);
  const requested = renderer ?? resolveChartRenderer();
  const useTradeCanvas = requested === "tradecanvas"
    && isTradeCanvasCandidateEnabled()
    && !tradeCanvasFailed;
  const fallback = <LightweightChartsRenderer {...props} />;

  if (useTradeCanvas) {
    return (
      <Suspense fallback={fallback}>
        <RendererErrorBoundary fallback={fallback} onError={() => setTradeCanvasFailed(true)}>
          <TradeCanvasRenderer
            data={props.data}
            ticker={props.ticker}
            companyName={props.companyName}
            height={props.height}
            loading={props.loading}
            chartType={props.chartType}
          />
        </RendererErrorBoundary>
      </Suspense>
    );
  }

  return fallback;
}
