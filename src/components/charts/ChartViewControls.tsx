import { useSearchParams } from "react-router-dom";
import { CHART_INDICATORS, CHART_SERIES_TYPES, type ChartIndicatorId, type ChartSeriesType } from "@/lib/chart/types";
import { resolveChartAggregateRequest } from "@/lib/stock-chart/chart-ranges";

const ranges = ["1D", "5D", "1W", "1M", "3M", "6M", "YTD", "1Y", "5Y", "MAX"];
const minuteIntervals = ["5", "15", "30"];

export function useChartView(defaultRange: string, defaultType: ChartSeriesType) {
  const [params, setParams] = useSearchParams();
  const range = ranges.find((value) => value === params.get("range")) ?? defaultRange;
  const request = resolveChartAggregateRequest(range);
  const intraday = request.granularity === "intraday";
  const selectedInterval = minuteIntervals.find((value) => value === params.get("interval"));
  const interval = intraday ? selectedInterval ?? String(request.multiplier) : undefined;
  const session = params.get("session") === "regular" ? "regular" : "extended";
  const type = CHART_SERIES_TYPES.find((value) => value === params.get("type")) ?? defaultType;
  const indicators = new Set(CHART_INDICATORS.filter((id) => (params.get("indicators") ?? "volume").split(",").includes(id)));
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  }
  const settings = new URLSearchParams({ range, type, indicators: [...indicators].join(","), session });
  const savedInterval = interval ?? selectedInterval;
  if (savedInterval) settings.set("interval", savedInterval);
  return {
    range, request, interval, session, settings, update,
    rendererProps: {
      chartType: type,
      onChartTypeChange: (value: ChartSeriesType) => update("type", value),
      activeIndicators: indicators,
      onToggleIndicator: (id: ChartIndicatorId) => {
        const selected = new Set(indicators);
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
        update("indicators", [...selected].join(","));
      },
    },
  } as const;
}

export function ChartViewControls({ view }: { view: ReturnType<typeof useChartView> }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
      <div role="group" aria-label="Chart range" className="flex flex-wrap gap-1">
        {ranges.map((range) => (
          <button key={range} type="button" aria-pressed={view.range === range}
            onClick={() => view.update("range", range)}
            className="rounded border border-border px-2 py-1 aria-pressed:bg-accent-blue aria-pressed:text-white">
            {range}
          </button>
        ))}
      </div>
      {view.interval ? (
        <>
          <label className="flex items-center gap-1">
            Interval
            <select className="rounded border bg-background px-1 py-1" value={view.interval}
              onChange={(event) => view.update("interval", event.target.value)}>
              {minuteIntervals.map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Session
            <select className="rounded border bg-background px-1 py-1" value={view.session}
              onChange={(event) => view.update("session", event.target.value)}>
              <option value="extended">Include extended hours</option>
              <option value="regular">Regular hours</option>
            </select>
          </label>
        </>
      ) : <span className="text-muted-foreground">{{ minute: "Minute", hour: "Hourly", day: "Daily", week: "Weekly", month: "Monthly" }[view.request.timespan ]} bars</span>}
    </div>
  );
}
