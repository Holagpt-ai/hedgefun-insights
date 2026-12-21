import { useState } from "react";
import { useLocation } from "react-router-dom";
import { publicStockDetailPath } from "@/lib/public/public-workflow-links";
import { useTickerQuickViewSeries } from "@/hooks/useTickerQuickViewSeries";
import { TickerQuickView } from "@/components/charts/TickerQuickView";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { useLanguage } from "@/contexts/LanguageContext";
import { prefetchCanonicalChartSeries } from "@/lib/chart/market-data-feed";
import type { VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";

export function TickerQuickViewLink({
  symbol,
  href,
  children,
  className,
}: {
  symbol: string;
  href?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { language } = useLanguage();
  const { pathname } = useLocation();
  const lang = getEffectiveLanguage(language, pathname) as VisualIntelligenceLang;
  const upper = symbol.trim().toUpperCase();
  const [open, setOpen] = useState(false);
  const seriesQuery = useTickerQuickViewSeries(upper, open);

  return (
    <TickerQuickView
      symbol={upper}
      href={href ?? publicStockDetailPath(upper)}
      lang={lang}
      series={seriesQuery.data?.ohlcv ?? []}
      freshness={seriesQuery.data?.freshness}
      onPrefetch={() => {
        setOpen(true);
        void prefetchCanonicalChartSeries({ symbol: upper, rangeId: "5D" });
      }}
    >
      <span className={className} data-testid={`ticker-link-${upper}`}>{children ?? upper}</span>
    </TickerQuickView>
  );
}