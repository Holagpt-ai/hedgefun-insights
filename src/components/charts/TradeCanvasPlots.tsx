import { lazy, Suspense, type ComponentProps } from "react";
import type { CurveSeries } from "@tradecanvas/chart";

const Sparkline = lazy(() => import("./renderers/TradeCanvasPlotRenderers").then(
  ({ TradeCanvasSparkline }) => ({ default: TradeCanvasSparkline }),
));
const Comparison = lazy(() => import("./renderers/TradeCanvasPlotRenderers").then(
  ({ TradeCanvasComparison }) => ({ default: TradeCanvasComparison }),
));

export function TradeCanvasSparkline(props: ComponentProps<typeof Sparkline>) {
  return (
    <Suspense fallback={<div className="h-full w-full" aria-hidden />}>
      <Sparkline {...props} />
    </Suspense>
  );
}

export function TradeCanvasComparison(props: ComponentProps<typeof Comparison>) {
  return (
    <Suspense fallback={<div className="h-full w-full" role="status">Loading comparison chart…</div>}>
      <Comparison {...props} />
    </Suspense>
  );
}

export function comparisonSeries(series: { symbol: string; color: string; bars: readonly { t: number; c: number }[] }[]): CurveSeries[] {
  return series.flatMap(({ symbol, color, bars }) => {
    const chronological = bars.filter(({ t, c }) => Number.isFinite(t) && Number.isFinite(c) && c > 0)
      .sort((a, b) => a.t - b.t);
    if (chronological.length < 2) return [];
    const first = chronological[0].c;
    return [{
      name: symbol,
      color,
      points: chronological.map(({ t, c }) => ({ x: t, y: ((c - first) / first) * 100 })),
    }];
  });
}
