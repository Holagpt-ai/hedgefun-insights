import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { useHomepagePublicMovers } from "@/hooks/useHomepagePublicMovers";
import { clockSessionToMoverSession, fetchPublicMostActiveRows } from "@/lib/markets/movers-page-fetch";
import { moversFetchErrorMessage, moversSuccessfulEmptyMessage } from "@/lib/markets/movers-provenance";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE, resolveMarketSession } from "@/lib/price-utils";
import { HOMEPAGE_V21_MOVERS_TABS, type HomepageMoversTab } from "@/config/homepage-v21";
import { applyPriceFilter, applyVolumeFilter, type MoversPriceFilter } from "@/components/home/v21/MarketMoversV21";
import { HomepageTabs, useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { MobileEmpty, MobileLoading, MobilePriceChange, MobileSection, MobileSectionLink } from "../primitives";
import { MobileSheet } from "../MobileSheet";
import { useOpenTicker } from "../MobileTickerSheet";
import { formatCompact, formatPrice } from "../format";

const DEFAULTS = { price: "gt1" as MoversPriceFilter, volume: 0 };
const TAB_ES = { gainers: "Suben", losers: "Bajan", active: "Activas" };

export function MobileMovers() {
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const session = resolveMarketSession();
  const movers = useHomepagePublicMovers();
  const [tab, setTab] = useState<HomepageMoversTab>("gainers");
  const [filters, setFilters] = useState(DEFAULTS);
  const [draft, setDraft] = useState(DEFAULTS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const openTicker = useOpenTicker();
  const active = useQuery({
    queryKey: ["homepage-movers-active", session],
    queryFn: () => fetchPublicMostActiveRows(session),
    enabled: tab === "active",
    staleTime: 60_000,
  });
  const source = tab === "active" ? active : movers;
  const raw = tab === "gainers" ? movers.data?.gainers.rows ?? [] : tab === "losers" ? movers.data?.losers.rows ?? [] : active.data?.rows ?? [];
  const rows = applyVolumeFilter(applyPriceFilter(raw, filters.price), filters.volume).slice(0, 5);
  const provenance = tab === "active" ? active.data?.provenance : movers.data?.combinedProvenance;
  const priceLabel = { all: copy.moversPriceFilterAll, gt1: copy.moversPriceFilterGt1, gt10: copy.moversPriceFilterGt10 };
  const volumeLabel: Record<number, string> = { 0: copy.volumeAny, 100000: copy.volume100k, 1000000: copy.volume1m };

  return (
    <MobileSection id="m-movers" title={copy.moversTitle} action={
      <button type="button" className="m-section-action gap-1" aria-haspopup="dialog" onClick={() => { setDraft(filters); setFiltersOpen(true); }}>
        <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />{es ? "Filtros" : "Filters"}
      </button>
    }>
      <HomepageTabs id="m-movers" label={copy.moversTitle} tabs={HOMEPAGE_V21_MOVERS_TABS.map((t) => ({ id: t.id, label: es ? TAB_ES[t.id] : t.label }))} value={tab} onChange={(value) => setTab(value)} />
      <p className="m-note mt-1">{priceLabel[filters.price]} · {volumeLabel[filters.volume]}</p>
      <div role="tabpanel" id={`m-movers-panel-${tab}`} aria-labelledby={`m-movers-tab-${tab}`}>
        {source.isLoading ? <MobileLoading rows={5} label={copy.loadingData} />
          : source.isError ? <MobileEmpty onRetry={() => void source.refetch()} retryLabel={es ? "Reintentar" : "Retry"}>{moversFetchErrorMessage()}</MobileEmpty>
          : !rows.length ? <MobileEmpty>{moversSuccessfulEmptyMessage({ marketClosed: session === "closed" })}</MobileEmpty>
          : (
            <>
              <div className="m-cols m-cols-head" aria-hidden="true"><span>{copy.symbol}</span><span>{es ? "Precio" : "Price"}</span><span>{copy.change}</span><span>Vol</span></div>
              <ul className="m-rows">
                {rows.map((row) => (
                  <li key={row.symbol}>
                    <button type="button" className="m-cols" onClick={() => openTicker({ symbol: row.symbol, name: row.name, price: row.price, changePercent: row.changePercent, volume: row.volume, observation: row.priceObservationLine })}>
                      <b>{row.symbol}</b>
                      <span className="m-num">{formatPrice(row.price)}</span>
                      <MobilePriceChange value={row.changePercent} className="font-bold" />
                      <span className="m-num" title={row.volume?.toLocaleString("en-US")}>{formatCompact(row.volume)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
      </div>
      <details className="m-note">
        <summary>{es ? "Información de los datos" : "Data information"}</summary>
        <p>{clockSessionToMoverSession(session)} · {PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
        {provenance?.observationLine && <p>{provenance.observationLine}</p>}
        {provenance?.sessionLine && <p>{provenance.sessionLine}</p>}
      </details>
      <MobileSectionLink to={HOMEPAGE_V21_MOVERS_TABS.find((t) => t.id === tab)?.href ?? "/markets/gainers"}>{copy.moversViewAll}</MobileSectionLink>
      <MobileSheet open={filtersOpen} onOpenChange={setFiltersOpen} title={es ? "Filtros" : "Filters"} closeLabel={copy.close}>
        <div className="m-stack">
          <label className="text-sm font-semibold">{es ? "Precio" : "Price"}
            <select className="m-input mt-1" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value as MoversPriceFilter })}>
              {(["gt1", "all", "gt10"] as const).map((value) => <option key={value} value={value}>{priceLabel[value]}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">{copy.volumeLabel}
            <select className="m-input mt-1" value={draft.volume} onChange={(e) => setDraft({ ...draft, volume: Number(e.target.value) })}>
              {[0, 100000, 1000000].map((value) => <option key={value} value={value}>{volumeLabel[value]}</option>)}
            </select>
          </label>
          <div className="m-grid-2">
            <button type="button" className="m-button" onClick={() => { setDraft(DEFAULTS); setFilters(DEFAULTS); setFiltersOpen(false); }}>{es ? "Restablecer" : "Reset"}</button>
            <button type="button" className="m-button m-button-primary" onClick={() => { setFilters(draft); setFiltersOpen(false); }}>{es ? "Aplicar" : "Apply"}</button>
          </div>
        </div>
      </MobileSheet>
    </MobileSection>
  );
}
