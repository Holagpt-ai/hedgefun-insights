import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { HOMEPAGE_V21_INDEX_SYMBOLS } from "@/config/homepage-v21";
import { indexDisplayLabel } from "@/lib/market-indexes/display-labels";
import { etfPriceChartPath } from "@/lib/etf/price-chart-path";
import { MARKET_EARLY_CLOSES, marketHolidayName, resolveMarketClock } from "@/lib/market-calendar";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";
import { TradeCanvasSparkline } from "@/components/charts/TradeCanvasPlots";
import { publicStockDetailPath, publicInstrumentDetailPath } from "@/lib/public/public-workflow-links";
import { useHomepagePublicMovers } from "@/hooks/useHomepagePublicMovers";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";
import { etTodayParts } from "@/lib/homepage/calendar-month";
import { MobileEmpty, MobileLoading, MobilePriceChange, MobileSection, useNearViewport } from "../primitives";
import { formatCountdownShort } from "../format";
import { useCalendarDay } from "./useCalendarDay";

const SESSION = {
  closed: { en: "Markets closed", es: "Mercado cerrado", next: { en: "Opens in", es: "Abre en" }, dot: "#d43a2f" },
  "pre-market": { en: "Pre-market", es: "Preapertura", next: { en: "Ends in", es: "Termina en" }, dot: "#b7791f" },
  market: { en: "Market open", es: "Mercado abierto", next: { en: "Closes in", es: "Cierra en" }, dot: "#0a8a4d" },
  "after-hours": { en: "After hours", es: "Fuera de horario", next: { en: "Ends in", es: "Termina en" }, dot: "#b7791f" },
} as const;

export function MobileSessionStatus() {
  const { lang } = useHomepageCopy();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const clock = resolveMarketClock(now);
  const session = SESSION[clock.sessionId];
  const today = etTodayParts().iso;
  const holiday = marketHolidayName(today);
  return (
    <p className="m-session">
      <strong><i aria-hidden="true" style={{ background: session.dot }} />{session[lang]}</strong>
      {clock.countdown && <span>· {session.next[lang]} {formatCountdownShort(clock.countdown)}</span>}
      {holiday && <span className="m-note">· {holiday}</span>}
      {!holiday && today in MARKET_EARLY_CLOSES && <span className="m-note">· {lang === "es" ? "Cierre anticipado hoy (ET)" : "Early close today (ET)"}</span>}
      <span className="m-note">· {lang === "es" ? "Datos diferidos" : "Delayed data"}</span>
    </p>
  );
}

/** Only real wall-clock values; some sources store a placeholder timestamp. */
export const clockTime = (value: string | null | undefined) => (value && /^\d{1,2}:\d{2}/.test(value) ? ` ${value.slice(0, 5)} ET` : "");

function useIndexRows() {
  return useQuery({
    queryKey: ["homepage-v21-indexes", ...HOMEPAGE_V21_INDEX_SYMBOLS],
    queryFn: async () => {
      const { data, error } = await supabase.from("market_indexes").select("*").in("symbol", [...HOMEPAGE_V21_INDEX_SYMBOLS]);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
}

type IndexRow = NonNullable<ReturnType<typeof useIndexRows>["data"]>[number];

/** Same values the desktop strip shows. */
function indexValues(row: IndexRow) {
  const spark = Array.isArray(row.sparkline_data) ? (row.sparkline_data as number[]) : [];
  const last = spark.length ? spark[spark.length - 1] : 0;
  const previous = spark.length >= 2 ? spark[spark.length - 2] : spark[0] ?? 0;
  const stored = row.change_percent ?? 0;
  const change = stored !== 0 ? stored : previous > 0 && last > 0 ? ((last - previous) / previous) * 100 : 0;
  return { spark, change, value: row.current_value ?? last };
}

function IndexCard({ row }: { row: IndexRow }) {
  const { ref, near } = useNearViewport<HTMLDivElement>("0px 120px");
  const { spark, change, value } = indexValues(row);
  return (
    <Link to={etfPriceChartPath(row.symbol)} className="m-index">
      <b>{indexDisplayLabel(row.symbol, row.name)}</b>
      <strong className="m-num">{value.toFixed(2)}</strong>
      <MobilePriceChange value={change} />
      <div ref={ref} className="m-index-spark">
        {near && spark.length > 1 && <TradeCanvasSparkline values={spark} positive={change >= 0} label={`${row.name} price trend`} />}
      </div>
    </Link>
  );
}

export function MobileIndexStrip() {
  const { lang } = useHomepageCopy();
  const es = lang === "es";
  const query = useIndexRows();
  const bySymbol = new Map((query.data ?? []).map((row) => [row.symbol, row]));
  const rows = HOMEPAGE_V21_INDEX_SYMBOLS.map((symbol) => bySymbol.get(symbol)).filter((row): row is IndexRow => Boolean(row));
  const latest = rows.reduce<string | null>((acc, row) => (row.updated_at && (!acc || row.updated_at > acc) ? row.updated_at : acc), null);
  return (
    <section aria-label={es ? "Principales índices (ETF)" : "Major indexes (ETF proxies)"}>
      {query.isLoading ? <MobileLoading rows={2} label={es ? "Cargando índices" : "Loading indexes"} />
        : query.isError || !rows.length ? <MobileEmpty onRetry={() => void query.refetch()} retryLabel={es ? "Reintentar" : "Retry"}>{es ? "Los datos de índices no están disponibles." : "Index data is unavailable right now."}</MobileEmpty>
        : <div className="m-index-strip">{rows.map((row) => <IndexCard key={row.symbol} row={row} />)}</div>}
      <p className="m-note mt-1">
        {es ? "Precios de ETF representativos" : "ETF proxy prices"}
        {latest ? ` · ${es ? "Actualizado" : "Updated"} ${new Date(latest).toLocaleString(es ? "es-US" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}
        {" · "}{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}
      </p>
    </section>
  );
}

export function MobileBrief() {
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const { availability, explain } = useHomepageIntelligence();
  const indexes = useIndexRows();
  const movers = useHomepagePublicMovers();
  const today = etTodayParts().iso;
  const day = useCalendarDay(today);
  const index = indexes.isError ? undefined : indexes.data?.find((row) => row.change_percent !== null);
  const mover = movers.isError ? undefined : movers.data?.gainers.rows.find((row) => row.changePercent !== null);
  const event = day.isError ? undefined : day.data?.events.find((row) => row.event_date === today);
  return (
    <MobileSection id="m-brief" title={copy.briefTitle} action={availability !== "gated" && (
      <button type="button" className="m-section-action" onClick={() => explain(null, es ? "¿Qué datos importan hoy en el mercado?" : "What matters in the market today?")}>
        ✦ {es ? "Explicar" : "Explain"}
      </button>
    )}>
      <ul className="m-rows">
        {index && (
          <li><Link className="m-row" to={publicInstrumentDetailPath(index.symbol, "ETF") ?? `/etf/${index.symbol.toLowerCase()}`}>
            <span className="m-row-id"><b>{indexDisplayLabel(index.symbol, index.name)}</b><small>Stock Indexes{index.updated_at ? ` · ${new Date(index.updated_at).toLocaleTimeString(es ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit" })}` : ""}</small></span>
            <MobilePriceChange value={index.change_percent} className="font-bold" />
          </Link></li>
        )}
        {mover && (
          <li><Link className="m-row" to={publicStockDetailPath(mover.symbol)}>
            <span className="m-row-id"><b>{mover.symbol}</b><small>{[copy.moversTitle, movers.data?.combinedProvenance?.observationLine].filter(Boolean).join(" · ")}</small></span>
            <MobilePriceChange value={mover.changePercent} className="font-bold" />
          </Link></li>
        )}
        {event && (
          <li><Link className="m-row" to="/calendar">
            <span className="m-row-id"><span className="m-clamp-2 text-sm font-semibold">{event.title}</span><small>{event.source_name ?? copy.calendarTitle} · {event.event_date}{clockTime(event.event_time)}</small></span>
          </Link></li>
        )}
      </ul>
      {!index && !mover && !event && (indexes.isLoading || movers.isLoading
        ? <MobileLoading label={copy.loadingData} />
        : <MobileEmpty>{copy.briefEmpty}</MobileEmpty>)}
    </MobileSection>
  );
}
