import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Maximize } from "lucide-react";
import { useLocation, useParams } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import type { VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import { useQuery } from "@tanstack/react-query";
import { slugToTicker } from "@/lib/ticker-utils";
import { usePageSeo } from "@/hooks/usePageSeo";
import { generateMetaTitle, generateMetaDescription } from "@/lib/agentic-seo";
import { MarketDataRequestError } from "@/lib/market-data/market-data-request-error";
import { getTickerSnapshot, getTickerDetails, getTickerNews, getAggregates, getDividends, getSplits } from "@/lib/polygon";
import { fetchChartAggregateBars } from "@/lib/stock-chart/fetch-aggregates";
import { normalizeAggregateBars, toOhlcvSeries, chartSeriesMeta } from "@/lib/stock-chart/normalize-bars";
import { resolveChartAggregateRequest } from "@/lib/stock-chart/chart-ranges";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import StockHeader from "@/components/stock/StockHeader";
import StockStatsTable from "@/components/stock/StockStatsTable";
import TradingViewChart from "@/components/charts/TradingViewChart";
import type { OHLCVData } from "@/components/charts/TradingViewChart";

import StockAbout from "@/components/stock/StockAbout";
import StockNews from "@/components/stock/StockNews";
import StockFinancialsTab from "@/components/stock/StockFinancialsTab";
import StockStatisticsTab from "@/components/stock/StockStatisticsTab";
import StockForecastTab from "@/components/stock/StockForecastTab";
import StockDividendsTab from "@/components/stock/StockDividendsTab";
import StockSplitsTab from "@/components/stock/StockSplitsTab";
import { AdBanner } from "@/components/layout/AdBanner";
import { StockPublicIntelligence } from "@/components/stock/StockPublicIntelligence";
import { StockHistoricalRadarLink } from "@/components/stock/StockHistoricalRadarLink";
import { buildStockDetailJsonLd, stockDetailCanonicalPath } from "@/lib/seo/stock-json-ld";
import { trackPublicStockResearch } from "@/lib/analytics/public-events";
import { shouldNoindexStockDetail } from "@/lib/seo/stock-indexability";
import { buildStockQuoteViewModel } from "@/lib/market-data/stock-quote-state";
import { resolveMarketSession } from "@/lib/price-utils";
import { chartFreshnessFromBars } from "@/lib/visual-intelligence/envelope-builders";

const ChartIntelligencePanel = lazy(() =>
  import("@/components/charts/ChartIntelligencePanel").then((m) => ({ default: m.ChartIntelligencePanel })),
);

const TABS = ["Overview", "Financials", "Statistics", "Forecast", "Chart", "News", "Dividends", "Splits"];

const CHART_RANGES = ["1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "MAX"];

const StockDetail = () => {
  const { ticker: slug } = useParams<{ ticker: string }>();
  const { pathname } = useLocation();
  const { language } = useLanguage();
  const viLang = getEffectiveLanguage(language, pathname) as VisualIntelligenceLang;
  const ticker = slugToTicker(slug ?? "");
  const [activeTab, setActiveTab] = useState("Overview");
  const [chartRange, setChartRange] = useState({ ticker, range: "1D" });
  const timeRange = chartRange.ticker === ticker ? chartRange.range : "1D";
  const [chartExpanded, setChartExpanded] = useState(false);
  const [expandedChartHeight, setExpandedChartHeight] = useState(320);
  const fullscreenLabel = viLang === "es" ? "Pantalla completa" : "Fullscreen";

  useEffect(() => {
    if (!chartExpanded) return;
    const resize = () => setExpandedChartHeight(Math.max(160, window.innerHeight - 160));
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [chartExpanded]);

  const companyName = undefined as string | undefined; // populated after details fetch below


  const {
    data: snapshot,
    isLoading: snapLoading,
    isFetched: snapshotFetched,
    error: snapshotError,
  } = useQuery({
    queryKey: ["snapshot", ticker],
    queryFn: () => getTickerSnapshot(ticker),
    enabled: !!ticker,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 30_000,
  });

  const { data: details, isLoading: detailsLoading } = useQuery({
    queryKey: ["details", ticker],
    queryFn: () => getTickerDetails(ticker),
    enabled: !!ticker && snapshotFetched,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!ticker) return;
    trackPublicStockResearch({ symbol: ticker, source: "stock_detail" });
  }, [ticker]);

  const { data: news } = useQuery({
    queryKey: ["ticker-news", ticker],
    queryFn: () => getTickerNews(ticker, 10),
    enabled: !!ticker && snapshotFetched,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 60_000,
  });

  const { data: dividends, isLoading: dividendsLoading } = useQuery({
    queryKey: ["dividends", ticker],
    queryFn: () => getDividends(ticker, 20),
    enabled: !!ticker && snapshotFetched,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 300_000,
  });

  const { data: splits, isLoading: splitsLoading } = useQuery({
    queryKey: ["splits", ticker],
    queryFn: () => getSplits(ticker, 20),
    enabled: !!ticker && snapshotFetched,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 300_000,
  });

  const yearRange = resolveChartAggregateRequest("1Y");
  const { data: yearAggsRaw } = useQuery({
    queryKey: ["year-aggs", ticker],
    queryFn: async () => {
      const payload = await getAggregates(ticker, yearRange.multiplier, yearRange.timespan, yearRange.from, yearRange.to);
      return normalizeAggregateBars(
        Array.isArray(payload) ? payload : (payload as { results?: unknown[] })?.results ?? payload,
      );
    },
    enabled: !!ticker && snapshotFetched,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 60_000,
  });

  const { data: chartBundle, isLoading: chartLoading } = useQuery({
    queryKey: ["chart-aggregates", ticker, timeRange],
    queryFn: () => fetchChartAggregateBars(ticker, timeRange),
    enabled: !!ticker && snapshotFetched,
    retry: (count, error) =>
      count < 1 && !(error instanceof MarketDataRequestError && error.isRateLimited()),
    staleTime: 60_000,
  });

  const yearAggs = yearAggsRaw ?? [];

  const quoteView = useMemo(
    () =>
      buildStockQuoteViewModel({
        ticker,
        session: resolveMarketSession(),
        snapshot,
        details,
        snapshotLoading: snapLoading,
        snapshotError,
      }),
    [ticker, snapshot, details, snapLoading, snapshotError],
  );

  const noindexDetail =
    !!ticker &&
    snapshotFetched &&
    shouldNoindexStockDetail({
      pathname: `/stocks/${ticker}`,
      fetchStatus: quoteView.fetchStatus,
      listingState: quoteView.listingState,
    });

  usePageSeo({
    title: generateMetaTitle(ticker, details?.name),
    description: generateMetaDescription(ticker, details?.name),
    canonical: noindexDetail ? undefined : stockDetailCanonicalPath(ticker),
    jsonLd:
      ticker && !noindexDetail
        ? buildStockDetailJsonLd({
            symbol: ticker,
            name: details?.name,
            exchange: details?.primary_exchange ?? undefined,
          })
        : undefined,
  });

  const displaySnapshot = quoteView.snapshot ?? snapshot;
  const positive = ((displaySnapshot as { todaysChangePerc?: number } | null)?.todaysChangePerc ?? 0) >= 0;
  const currentPrice =
    quoteView.header?.displayedPrice
    ?? ((displaySnapshot as { prevDay?: { c?: number } } | null)?.prevDay?.c != null
      && (displaySnapshot as { prevDay?: { c?: number } }).prevDay!.c! > 0
      ? (displaySnapshot as { prevDay?: { c?: number } }).prevDay!.c!
      : null);

  const chartMeta = chartBundle
    ? chartSeriesMeta(chartBundle.bars, chartBundle.request.granularity, chartBundle.usesPriorSessionFallback)
    : null;

  const ohlcvData: OHLCVData[] = chartBundle
    ? toOhlcvSeries(chartBundle.bars, chartBundle.request.granularity)
    : [];

  const chartFreshness = chartBundle
    ? chartFreshnessFromBars(chartBundle.bars, chartBundle.usesPriorSessionFallback)
    : chartFreshnessFromBars([]);

  const ohlcvYearData: OHLCVData[] = toOhlcvSeries(yearAggs, "daily");

  const rangePicker = (
    <div className="flex items-center gap-1 flex-wrap">
      {CHART_RANGES.map((range) => (
        <button
          key={range}
          type="button"
          aria-pressed={timeRange === range}
          onClick={() => setChartRange({ ticker, range })}
          className={cn(
            "px-2.5 py-1 text-xs font-medium rounded border transition-colors",
            timeRange === range
              ? "bg-accent-blue text-white border-accent-blue"
              : "border-border text-muted-foreground hover:border-accent-blue hover:text-accent-blue",
          )}
        >
          {range}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col min-w-0 max-w-full">
      <StockHeader
        snapshot={displaySnapshot}
        details={details}
        loading={snapLoading || detailsLoading}
        ticker={ticker}
        quoteView={quoteView}
      />

      <div className="border-b-2 border-border sticky top-header z-10 bg-surface-card px-4 overflow-x-auto">
        <div className="flex gap-0 min-w-max">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-3 py-2.5 text-sm font-medium transition-colors relative",
                activeTab === tab ? "text-accent-blue" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab}
              {activeTab === tab && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent-blue" />}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "Overview" && (
        <div className="px-4 py-4 space-y-6">
          <StockPublicIntelligence
            ticker={ticker}
            observationMs={null}
            observationLabel={null}
          />
          <StockHistoricalRadarLink ticker={ticker} />
          {/* Two-column layout: stats left, chart right */}
          <div className="grid grid-cols-1 lg:grid-cols-[45%_55%] gap-6 items-start min-w-0 max-w-full">
            {/* Left: Stats Table */}
            <div className="min-w-0 max-w-full">
              <StockStatsTable
                snapshot={displaySnapshot}
                details={details}
                dividends={dividends}
                yearAggs={yearAggs}
                loading={snapLoading || detailsLoading}
                quoteReliable={quoteView.hasReliablePrice}
              />
            </div>
            {/* Right: Time range + Chart + CTA buttons */}
            <div className="flex flex-col gap-3 min-w-0 max-w-full overflow-hidden">
              <div className="flex items-start justify-between gap-2">
                {rangePicker}
                <Dialog open={chartExpanded} onOpenChange={setChartExpanded}>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
                    >
                      <Maximize className="h-3.5 w-3.5" aria-hidden="true" />
                      {fullscreenLabel}
                    </button>
                  </DialogTrigger>
                  <DialogContent
                    className="h-[100dvh] max-h-none w-screen max-w-none content-start rounded-none p-4"
                    aria-describedby={undefined}
                  >
                    <DialogTitle className="pr-8">{ticker} · {fullscreenLabel}</DialogTitle>
                    {rangePicker}
                    <TradingViewChart
                      data={ohlcvData}
                      ticker={ticker}
                      companyName={details?.name}
                      isPositive={positive}
                      height={expandedChartHeight}
                      loading={chartLoading}
                      showCrosshairTooltip
                    />
                  </DialogContent>
                </Dialog>
              </div>
              {/* Chart */}
              {chartMeta?.lastObservedAt && (
                <p className="text-[0.6875rem] text-muted-foreground">
                  Chart data as of {new Date(chartMeta.lastObservedAt).toLocaleString("en-US", { timeZone: "America/New_York", timeZoneName: "short" })}
                  {chartMeta.usesPriorSessionFallback ? " · Prior regular session" : ""}
                </p>
              )}
              <TradingViewChart
                data={ohlcvData}
                ticker={ticker}
                companyName={details?.name}
                isPositive={positive}
                height={320}
                loading={chartLoading}
                hideToolbar={true}
              />
              <Suspense fallback={null}>
                <ChartIntelligencePanel
                  ticker={ticker}
                  data={ohlcvData}
                  freshness={chartFreshness}
                  rangeId={timeRange}
                  lang={viLang}
                />
              </Suspense>
            </div>
          </div>
          {/* Full-width sections below */}
          <StockAbout details={details} ticker={ticker} />
          <StockNews news={news} ticker={ticker} />
        </div>
      )}

      {activeTab === "Financials" && (
        <div className="px-4 py-4">
          <StockFinancialsTab />
        </div>
      )}

      {activeTab === "Statistics" && (
        <div className="px-4 py-4">
          <StockStatisticsTab />
        </div>
      )}

      {activeTab === "Forecast" && (
        <div className="px-4 py-4">
          <StockForecastTab />
        </div>
      )}

      {activeTab === "Chart" && (
        <div className="px-4 py-4 space-y-6">
          {rangePicker}
          <TradingViewChart data={ohlcvData} ticker={ticker} companyName={details?.name} isPositive={positive} height={480} loading={chartLoading} />
          <Suspense fallback={null}>
            <ChartIntelligencePanel
              ticker={ticker}
              data={ohlcvData}
              freshness={chartFreshness}
              rangeId={timeRange}
              lang={viLang}
            />
          </Suspense>
        </div>
      )}

      {activeTab === "News" && (
        <div className="px-4 py-4">
          <StockNews news={news} ticker={ticker} />
        </div>
      )}

      {activeTab === "Dividends" && (
        <div className="px-4 py-4">
          <StockDividendsTab dividends={dividends} loading={dividendsLoading} ticker={ticker} currentPrice={currentPrice} />
        </div>
      )}

      {activeTab === "Splits" && (
        <div className="px-4 py-4">
          <StockSplitsTab splits={splits} loading={splitsLoading} ticker={ticker} />
        </div>
      )}
      <div className="w-full flex flex-col items-center border-t border-border bg-surface py-1 mt-8">
        <AdBanner slot="bottom" />
      </div>
    </div>
  );
};

export default StockDetail;
