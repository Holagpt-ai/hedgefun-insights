import StocksistChart from "@/components/charts/StocksistChart";
import { cn } from "@/lib/utils";
import type { OHLCVData } from "@/lib/chart/types";

const TIME_RANGES = ["1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "MAX"];

interface Props {
  ticker: string;
  chartData: OHLCVData[];
  chartLoading: boolean;
  timeRange: string;
  setTimeRange: (range: string) => void;
  positive: boolean;
  prevClose: number | null;
}

export default function StockChart({ ticker, chartData, chartLoading, timeRange, setTimeRange, positive, prevClose }: Props) {
  return (
    <div className="fintech-card p-4">
      <div className="flex gap-1 mb-3 flex-wrap">
        {TIME_RANGES.map((r) => (
          <button
            key={r}
            onClick={() => setTimeRange(r)}
            className={cn(
              "text-xs px-2.5 py-1 rounded-full transition-colors",
              timeRange === r
                ? "bg-accent-blue text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            {r}
          </button>
        ))}
      </div>
      <StocksistChart
        ticker={ticker}
        data={chartData}
        loading={chartLoading}
        chartType="area"
        isPositive={positive}
        height={280}
        hideToolbar
        showCrosshairTooltip
      />
      {prevClose != null && (
        <p className="mt-1 text-xs text-muted-foreground">Previous close ${prevClose.toFixed(2)}</p>
      )}
    </div>
  );
}
