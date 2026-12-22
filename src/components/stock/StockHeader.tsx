import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatPriceObservationTime,
  formatStockHeaderSessionLine,
  PUBLIC_MARKET_DATA_DELAY_DISCLOSURE,
  stockHeaderPriceSourceLabel,
  stockHeaderSessionContext,
} from "@/lib/price-utils";
import type { StockQuoteViewModel } from "@/lib/market-data/stock-quote-state";
import StockCtaButtons from "@/components/stock/StockCtaButtons";


const EXCHANGE_MAP: Record<string, string> = {
  XNAS: "NASDAQ", XNYS: "NYSE", XASE: "NYSE American", ARCX: "NYSE Arca", BATS: "CBOE BZX",
};

interface Props {
  snapshot: any;
  details: any;
  loading: boolean;
  ticker: string;
  quoteView: StockQuoteViewModel;
  chartSearch?: string;
}

export default function StockHeader({ snapshot, details, loading, ticker, quoteView, chartSearch }: Props) {
  if (loading) {
    return (
      <div className="px-4 pt-4 pb-2 space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-4 w-56" />
      </div>
    );
  }

  const companyName = details?.name ?? ticker;
  const exchange = details?.primary_exchange ?? "";
  const exchangeLabel = EXCHANGE_MAP[exchange] || exchange;

  const now = new Date();
  const header = quoteView.header;
  const observationLine = header
    ? formatPriceObservationTime(snapshot, header.timestampSource, now)
    : null;
  const sourceLabel = header ? stockHeaderPriceSourceLabel(header.timestampSource) : null;
  const sessionLine = formatStockHeaderSessionLine(now);
  const mainPrice = header?.displayedPrice ?? null;
  const mainChange = header?.change ?? null;
  const mainChangePct = header?.changePercent ?? null;
  const showMove =
    quoteView.hasReliablePrice
    && mainPrice != null
    && mainChange != null
    && mainChangePct != null;
  const positive = (mainChange ?? 0) >= 0;
  const sessionContext = header ? stockHeaderSessionContext(header) : null;
  const isPreIPO = quoteView.isConfirmedPreIpo;

  return (
    <div className="px-4 pt-4 pb-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col min-w-0 flex-1">
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-xl font-bold text-foreground">{companyName}</h1>
        <span className="text-accent-blue text-sm font-semibold">({ticker})</span>
        {exchangeLabel && (
          <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded">{exchangeLabel}</span>
        )}
      </div>
      <div className="flex items-baseline gap-2 mt-1">
        <span className="text-2xl font-bold text-foreground tabular-nums">
          {isPreIPO && details?.offer_price
            ? `$${Number(details.offer_price).toFixed(2)}`
            : mainPrice != null
              ? `$${mainPrice.toFixed(2)}`
              : "—"}
        </span>
        {isPreIPO && details?.offer_price ? (
          <span className="text-sm text-muted-foreground">Expected offer price</span>
        ) : showMove && mainChange != null && mainChangePct != null ? (
          <span className={cn("text-sm font-medium tabular-nums", positive ? "price-positive" : "price-negative")}>
            {positive ? "+" : ""}{mainChange.toFixed(2)} ({positive ? "+" : ""}{mainChangePct.toFixed(2)}%)
          </span>
        ) : null}
      </div>
      {isPreIPO && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted border border-border text-[0.75rem] text-muted-foreground mt-2">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 inline-block" />
          IPO Filed — Not Yet Trading
        </div>
      )}
      {!isPreIPO && quoteView.userMessage ? (
        <p className="text-sm text-muted-foreground mt-1">{quoteView.userMessage}</p>
      ) : null}
      {!isPreIPO && (
        <p className="text-[0.8125rem] text-muted-foreground mt-0.5">
          {sessionLine}
          {sourceLabel && header?.basis !== "official_close" ? ` · ${sourceLabel}` : ""}
        </p>
      )}
      {!isPreIPO && sessionContext && (
        <p className="text-xs text-muted-foreground mt-1">{sessionContext}</p>
      )}
      {!isPreIPO && quoteView.staleDisclosure ? (
        <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">{quoteView.staleDisclosure}</p>
      ) : null}
      {!isPreIPO && observationLine && (
        <p className="text-xs text-muted-foreground mt-0.5">{observationLine}</p>
      )}
      {!isPreIPO && (
        <p className="text-[0.6875rem] text-muted-foreground mt-0.5">{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
      )}
        </div>
        {!loading && (
          <div className="flex w-full sm:w-auto min-w-0 max-w-full pt-1">
            <StockCtaButtons ticker={ticker} chartSearch={chartSearch} />
          </div>
        )}
      </div>
    </div>
  );
}
