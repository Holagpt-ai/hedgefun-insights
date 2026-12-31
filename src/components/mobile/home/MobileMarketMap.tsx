import { lazy, Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";
import { HomepageTabs, useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { SignificantMarketMovesV21 } from "@/components/home/v21/SignificantMarketMovesV21";
import { MobileEmpty, MobileLoading, MobilePriceChange, MobileSection, MobileSectionLink, useNearViewport } from "../primitives";
import { MobileSheet } from "../MobileSheet";
import { useOpenTicker } from "../MobileTickerSheet";
import { formatPct } from "../format";
import type { MapStock } from "./MobileTreemap";

const MobileTreemap = lazy(() => import("./MobileTreemap"));
const fill = (change: number | null) => change === null ? "#e5e7eb" : change >= 0 ? (change > 2 ? "#9aca89" : "#d8edcc") : (change < -2 ? "#e6a2ac" : "#f1cbd2");

function Heatmap() {
  const { copy, lang } = useHomepageCopy();
  const es = lang === "es";
  const { ref, near } = useNearViewport<HTMLDivElement>();
  const [table, setTable] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const openTicker = useOpenTicker();
  // Same query and cache key as the desktop heatmap.
  const query = useQuery({
    queryKey: ["homepage-heatmap-stocks", 80],
    queryFn: async () => {
      const { data, error } = await supabase.from("stocks")
        .select("symbol, name, price, change_percent, market_cap, sector, industry")
        .not("sector", "is", null).not("market_cap", "is", null).gt("market_cap", 0)
        .order("market_cap", { ascending: false }).order("symbol").limit(80);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    enabled: near,
  });
  const stocks = (query.data ?? []) as (MapStock & { name: string; price: number | null })[];
  const select = (symbol: string) => {
    const row = stocks.find((item) => item.symbol === symbol);
    if (row) openTicker({ symbol, name: row.name, price: row.price, changePercent: row.change_percent });
  };

  return (
    <div ref={ref}>
      <div className="flex items-center justify-between gap-2 pt-2">
        <span className="m-note">1D</span>
        <span className="flex gap-2">
          <button type="button" className="m-button" aria-pressed={table} onClick={() => setTable(!table)}>{table ? (es ? "Mapa" : "Map view") : copy.tableView}</button>
          <button type="button" className="m-button" aria-haspopup="dialog" disabled={!stocks.length} onClick={() => setExpanded(true)}>{copy.expand}</button>
        </span>
      </div>
      {query.isError ? <MobileEmpty onRetry={() => void query.refetch()} retryLabel={es ? "Reintentar" : "Retry"}>{copy.heatmapError}</MobileEmpty>
        : !query.data ? <MobileLoading rows={5} label={copy.loadingData} />
        : !stocks.length ? <MobileEmpty>{copy.heatmapEmpty}</MobileEmpty>
        : table ? (
          <ul className="m-rows">
            {stocks.slice(0, 10).map((row) => (
              <li key={row.symbol}>
                <button type="button" className="m-row" onClick={() => select(row.symbol)}>
                  <span className="m-row-id"><b>{row.symbol}</b><small>{row.name}</small></span>
                  <MobilePriceChange value={row.change_percent} className="font-bold" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="m-map">
              <Suspense fallback={<MobileLoading rows={5} label={copy.loadingData} />}>
                <MobileTreemap stocks={stocks.slice(0, 14)} onSelect={select} />
              </Suspense>
            </div>
            <div className="m-legend">
              <i style={{ background: "#e6a2ac" }} />−<i style={{ background: "#e5e7eb" }} />{es ? "sin dato" : "no data"}<i style={{ background: "#9aca89" }} />+
              <span>· {copy.tileSize}</span>
            </div>
          </>
        )}
      <p className="m-note mt-1">{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
      <MobileSectionLink to="/markets/heatmap">{es ? "Mapa de calor completo →" : "Full market heatmap →"}</MobileSectionLink>
      <MobileSheet full open={expanded} onOpenChange={setExpanded} title={copy.heatmapTitle} closeLabel={copy.close}>
        <div className="m-map-grid">
          {stocks.map((row) => (
            <button key={row.symbol} type="button" className="m-tile" style={{ background: fill(row.change_percent) }} onClick={() => { setExpanded(false); select(row.symbol); }}>
              {row.symbol}<span className="m-num text-xs font-semibold">{formatPct(row.change_percent)}</span>
            </button>
          ))}
        </div>
        <p className="m-note mt-2">1D · {es ? "Ordenado por capitalización" : "Ordered by market cap"} · {PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
      </MobileSheet>
    </div>
  );
}

export function MobileMarketMap() {
  const { copy } = useHomepageCopy();
  const [tab, setTab] = useState("heatmap");
  const tabs = [{ id: "heatmap", label: copy.heatmapTitle }, { id: "moves", label: copy.significantMoves }];
  return (
    <MobileSection id="m-map" title={copy.marketOverview}>
      <HomepageTabs id="m-overview" label={copy.marketOverview} tabs={tabs} value={tab} onChange={setTab} />
      <div role="tabpanel" id={`m-overview-panel-${tab}`} aria-labelledby={`m-overview-tab-${tab}`}>
        {tab === "heatmap" ? <Heatmap /> : <div className="pt-2"><SignificantMarketMovesV21 /></div>}
      </div>
    </MobileSection>
  );
}
