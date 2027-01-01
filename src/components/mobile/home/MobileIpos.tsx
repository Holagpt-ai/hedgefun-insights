import { useState } from "react";
import { Link } from "react-router-dom";
import { useIpoRows } from "@/components/home/IpoTables";
import { HomepageTabs, useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { MobileEmpty, MobileLoading, MobileSection, MobileSectionLink } from "../primitives";

export function MobileIpos() {
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const [tab, setTab] = useState("recent");
  const { rows, isLoading, isError } = useIpoRows(tab);
  const tabs = [{ id: "recent", label: copy.ipoRecent }, { id: "upcoming", label: copy.ipoUpcoming }];
  const date = (value: string | null) => value
    ? new Date(value).toLocaleDateString(es ? "es-US" : "en-US", { month: "short", day: "numeric" })
    : "TBD";
  return (
    <MobileSection id="m-ipos" title={copy.ipoTitle} action={<MobileSectionLink to={tab === "recent" ? "/ipos/recent" : "/ipos/upcoming"}>{copy.viewAll}</MobileSectionLink>}>
      <HomepageTabs id="m-ipo" label={copy.ipoTitle} tabs={tabs} value={tab} onChange={setTab} />
      <div role="tabpanel" id={`m-ipo-panel-${tab}`} aria-labelledby={`m-ipo-tab-${tab}`}>
        {isLoading ? <MobileLoading rows={5} label={copy.loadingData} />
          : isError ? <MobileEmpty>{es ? "Los datos de OPV no están disponibles." : "IPO data is temporarily unavailable."}</MobileEmpty>
          : !rows.length ? <MobileEmpty>{tab === "recent" ? (es ? "No hay OPV recientes en los últimos 90 días." : "No recent IPOs in the last 90 days.") : (es ? "No hay OPV programadas." : "No upcoming IPOs scheduled.")}</MobileEmpty>
          : (
            <ul className="m-rows">
              {rows.slice(0, 5).map((ipo: { id?: string; symbol: string | null; name: string; ipo_date: string | null }, index: number) => {
                const content = (
                  <>
                    <span className="m-note m-num w-14 flex-none">{date(ipo.ipo_date)}</span>
                    <b className="w-16 flex-none truncate text-sm">{ipo.symbol ?? "TBD"}</b>
                    <span className="min-w-0 flex-1 truncate text-sm">{ipo.name}</span>
                  </>
                );
                return (
                  <li key={ipo.id ?? index}>
                    {ipo.symbol ? <Link className="m-row" to={`/stocks/${ipo.symbol}`}>{content}</Link> : <div className="m-row">{content}</div>}
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </MobileSection>
  );
}
