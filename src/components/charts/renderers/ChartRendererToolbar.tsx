import { RENDERER_TOOLBAR_INDICATORS } from "@/lib/chart/indicator-draw-plan";
import type { ChartIndicatorId, ChartSeriesType } from "@/lib/chart/types";

const chartTypes: { type: ChartSeriesType; label: string }[] = [
  { type: "area", label: "Area" },
  { type: "line", label: "Line" },
  { type: "candlestick", label: "Candles" },
  { type: "heikinashi", label: "Heikin-Ashi" },
];

interface ChartRendererToolbarProps {
  chartType: ChartSeriesType;
  setChartType: (value: ChartSeriesType) => void;
  activeIndicators: Set<ChartIndicatorId>;
  toggleIndicator: (value: ChartIndicatorId) => void;
}

export default function ChartRendererToolbar({
  chartType,
  setChartType,
  activeIndicators,
  toggleIndicator,
}: ChartRendererToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-border bg-muted/30">
      <span className="text-[0.6875rem] font-semibold text-muted-foreground mr-1">Type:</span>
      {chartTypes.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          aria-pressed={chartType === type}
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
      {RENDERER_TOOLBAR_INDICATORS.map(({ id, label, color }) => (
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
  );
}
