import { TradeCanvasSparkline } from "@/components/charts/TradeCanvasPlots";
import type { IntradayBar } from "@/lib/watchlist-v2/parsers";

interface Props {
  bars: IntradayBar[];
  className?: string;
  height?: number;
  vwap?: number | null;
  priorClose?: number | null;
}

export function V2IntradayChart({ bars, className = "", height = 48, vwap, priorClose }: Props) {
  if (bars.length < 2) {
    return (
      <div
        className={`flex items-center justify-center text-[10px] text-muted-foreground text-center px-1 ${className}`}
        style={{ height }}
      >
        {bars.length === 0 ? "No intraday bars for this session" : "Not enough bars for a chart"}
      </div>
    );
  }

  const closes = bars.map(({ c }) => c);
  const maxVolume = Math.max(...bars.map(({ v }) => v));
  const levels = [
    vwap != null ? `VWAP ${vwap.toFixed(2)}` : "",
    priorClose != null ? `Previous close ${priorClose.toFixed(2)}` : "",
  ].filter(Boolean).join(" · ");
  const label = levels ? `Intraday price · ${levels}` : "Intraday price";

  return (
    <div className={`flex w-full flex-col ${className}`} style={{ height }} title={levels || undefined}>
      <div className="min-h-0 flex-1">
        <TradeCanvasSparkline values={closes} positive={closes[closes.length - 1] >= closes[0]} label={label} />
      </div>
      {maxVolume > 0 && (
        <div className="flex h-1/4 items-end gap-px overflow-hidden" aria-label="Intraday volume" role="img">
          {bars.map(({ t, v }) => (
            <span key={t} className="min-w-0 flex-1 bg-muted-foreground/25" style={{ height: `${Math.max(0, v / maxVolume) * 100}%` }} />
          ))}
        </div>
      )}
    </div>
  );
}
