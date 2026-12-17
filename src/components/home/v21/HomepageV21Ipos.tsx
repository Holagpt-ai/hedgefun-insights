import { useState } from "react";
import { RecentIpos, UpcomingIpos } from "@/components/home/IpoTables";
import { HomepageTabs, useHomepageCopy } from "./HomepageTabs";

export function HomepageV21Ipos() {
  const [tab, setTab] = useState("recent");
  const { copy } = useHomepageCopy();
  const tabs = [{ id: "recent", label: copy.ipoRecent }, { id: "upcoming", label: copy.ipoUpcoming }];
  return <section className="hp-card hp-grow" aria-labelledby="hp-ipo-heading">
    <div className="hp-head"><h2 id="hp-ipo-heading">{copy.ipoTitle}</h2><HomepageTabs id="ipo" label={copy.ipoTitle} tabs={tabs} value={tab} onChange={setTab} /></div>
    {tabs.map((item) => <div key={item.id} role="tabpanel" id={`ipo-panel-${item.id}`} aria-labelledby={`ipo-tab-${item.id}`} hidden={tab !== item.id}>
      {item.id === "recent" ? <RecentIpos /> : <UpcomingIpos />}
    </div>)}
  </section>;
}