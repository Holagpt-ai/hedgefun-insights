import { lazy, Suspense, useState, type ReactNode } from "react";
import { HomepageTabs, useHomepageCopy } from "./HomepageTabs";

const HomepageHeatmap = lazy(() => import("./HomepageHeatmap").then(
  ({ HomepageHeatmap }) => ({ default: HomepageHeatmap }),
));

export function MarketOverviewCard({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState("heatmap");
  const { copy } = useHomepageCopy();
  const tabs = [{ id: "heatmap", label: copy.heatmapTitle }, { id: "moves", label: copy.significantMoves }];
  return <section className="hp-card hp-overview" aria-label={copy.marketOverview}>
    <div className="hp-head"><HomepageTabs id="overview" label={copy.marketOverview} tabs={tabs} value={tab} onChange={setTab} /></div>
    {tabs.map((item) => <div key={item.id} role="tabpanel" id={`overview-panel-${item.id}`} aria-labelledby={`overview-tab-${item.id}`} hidden={tab !== item.id}>
      {item.id === "heatmap" ? (
        <Suspense fallback={<p className="hp-empty" role="status">{copy.loadingData}</p>}>
          <HomepageHeatmap />
        </Suspense>
      ) : children}
    </div>)}
  </section>;
}
