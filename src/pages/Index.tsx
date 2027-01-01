import { lazy, Suspense } from "react";
import { HomepageIntelligenceProvider } from "@/components/home/v21/HomepageIntelligenceContext";
import { usePageSeo } from "@/hooks/usePageSeo";
import { BRAND } from "@/config/brand";
import { marketPulseDelayDisclosure } from "@/lib/markets/market-pulse-select";
import { HOMEPAGE_V21_HEADLINE } from "@/config/homepage-v21";
import { GlobalMarketClocks } from "@/components/home/GlobalMarketClocks";
import Disclaimer from "@/components/layout/Disclaimer";
import { HomepageHeroV21 } from "@/components/home/v21/HomepageHeroV21";
import { FilingsCard } from "@/components/home/v21/FilingsCard";
import { FilingDetailHost } from "@/components/filings/FilingDetailHost";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { HomepageV21Footer } from "@/components/home/v21/HomepageV21Footer";
import "@/components/home/v21/homepage-v21.css";
import { useIsPhone } from "@/components/mobile/useIsPhone";

const MarketSections = lazy(() => import("@/components/home/v21/HomepageMarketSections").then(
  ({ HomepageMarketSections }) => ({ default: HomepageMarketSections }),
));
const NewsSections = lazy(() => import("@/components/home/v21/HomepageMarketSections").then(
  ({ HomepageNewsSections }) => ({ default: HomepageNewsSections }),
));
const TrendingRail = lazy(() => import("@/components/home/v21/TrendingNowRail").then(
  ({ TrendingNowRail }) => ({ default: TrendingNowRail }),
));

const MobileHome = lazy(() => import("@/components/mobile/home/MobileHome"));

const Index = () => {
  const isPhone = useIsPhone();
  const { lang, copy } = useHomepageCopy();

  usePageSeo({
    title: `${BRAND.name} — ${HOMEPAGE_V21_HEADLINE}`,
    description: `Discover session movers, research stocks, and continue into the Stocksist dashboard. ${marketPulseDelayDisclosure()}`,
    canonical: "/",
  });

  // Phones get their own presentation; only one tree is ever mounted.
  if (isPhone) {
    return (
      <HomepageIntelligenceProvider>
        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground" role="status">{copy.loadingData}</p>}>
          <MobileHome />
        </Suspense>
      </HomepageIntelligenceProvider>
    );
  }

  return (
    <HomepageIntelligenceProvider>
    <div className="homepage-v21 min-h-full w-full min-w-0">
      <div className="hidden" aria-hidden>
        <GlobalMarketClocks />
      </div>

      <div className="hp-page">
      <HomepageHeroV21 />

      <Suspense fallback={<div className="hp-card hp-empty" role="status">{copy.loadingData}</div>}>
        <MarketSections />
      </Suspense>

      <div className="hp-cols layout-bottom">
        <div className="hp-stack">
          <Suspense fallback={<p className="hp-empty" role="status">{copy.loadingData}</p>}>
            <NewsSections />
          </Suspense>
        </div>
        <div className="hp-stack">
          <Suspense fallback={null}>
            <TrendingRail />
          </Suspense>
          <FilingsCard />
        </div>
      </div>
      <FilingDetailHost lang={lang} />

      <div className="hp-disclaimer">
        <Disclaimer />
      </div>

      <HomepageV21Footer />
      </div>
    </div>
    </HomepageIntelligenceProvider>
  );
};

export default Index;
