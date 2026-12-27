import { StockIndexCarousel } from "@/components/home/v21/StockIndexCarousel";
import { SignificantMarketMovesV21 } from "@/components/home/v21/SignificantMarketMovesV21";
import { MarketMoversV21 } from "@/components/home/v21/MarketMoversV21";
import { MyAssetsRail } from "@/components/home/v21/MyAssetsRail";
import { HomepageTradingCalendar } from "@/components/home/v21/HomepageTradingCalendar";
import { FeatureGridV21 } from "@/components/home/v21/FeatureGridV21";
import { MarketNewsV21 } from "@/components/home/v21/MarketNewsV21";
import { MarketOverviewCard } from "@/components/home/v21/MarketOverviewCard";
import { HomepageV21Ipos } from "@/components/home/v21/HomepageV21Ipos";

export function HomepageMarketSections() {
  return (
    <>
      <StockIndexCarousel />

      <div className="hp-cols top-band">
        <div className="hp-stack band-col-left">
          <div className="band-moves min-w-0">
            <MarketOverviewCard><SignificantMarketMovesV21 /></MarketOverviewCard>
          </div>
          <MarketMoversV21 />
        </div>
        <div className="hp-stack band-col-right">
          <div className="band-assets min-w-0">
            <MyAssetsRail />
          </div>
          <HomepageTradingCalendar />
        </div>
      </div>

      <FeatureGridV21 />
    </>
  );
}

export function HomepageNewsSections() {
  return (
    <>
      <MarketNewsV21 />
      <HomepageV21Ipos />
    </>
  );
}
