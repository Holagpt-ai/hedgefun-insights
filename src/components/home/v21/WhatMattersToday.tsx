import { HomepageMarketExplainButton } from "./HomepageIntelligenceContext";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { HOMEPAGE_V21_INDEX_SYMBOLS } from "@/config/homepage-v21";
import { useHomepagePublicMovers } from "@/hooks/useHomepagePublicMovers";
import { useHomepageCalendarMonth } from "@/hooks/useHomepageCalendarMonth";
import { etTodayParts } from "@/lib/homepage/calendar-month";
import { publicStockDetailPath } from "@/lib/public/public-workflow-links";
import { useHomepageCopy } from "./HomepageTabs";
import { PUBLIC_MARKET_DATA_DELAY_DISCLOSURE } from "@/lib/price-utils";

export function WhatMattersToday() {
  const { lang, copy } = useHomepageCopy();
  const today = etTodayParts();
  const indexes = useQuery({ queryKey: ["homepage-v21-indexes", ...HOMEPAGE_V21_INDEX_SYMBOLS], queryFn: async () => {
    const { data, error } = await supabase.from("market_indexes").select("*").in("symbol", [...HOMEPAGE_V21_INDEX_SYMBOLS]);
    if (error) throw error;
    return data ?? [];
  }, staleTime: 60_000 });
  const movers = useHomepagePublicMovers();
  const calendar = useHomepageCalendarMonth(today.year, today.month);
  const index = indexes.isError ? undefined : indexes.data?.find((row) => row.change_percent !== null);
  const mover = movers.isError ? undefined : movers.data?.gainers.rows.find((row) => row.changePercent !== null);
  const event = calendar.isError ? undefined : calendar.data?.find((row) => row.event_date === today.iso);
  const time = (value: number) => value ? `${copy.checked} ${new Date(value).toLocaleTimeString(lang === "es" ? "es-US" : "en-US", { hour: "2-digit", minute: "2-digit" })}` : "";
  return <section className="hp-card" aria-labelledby="hp-brief-heading">
    <div className="hp-head"><h2 id="hp-brief-heading">{copy.briefTitle}</h2><HomepageMarketExplainButton /></div>
    <ul className="hp-brief">
      {index && <li><Link to={`/etf/${index.symbol.toLowerCase()}`}>{index.name ?? index.symbol}</Link> <span className={index.change_percent >= 0 ? "hp-up" : "hp-down"}>{index.change_percent >= 0 ? "+" : "−"}{Math.abs(index.change_percent).toFixed(2)}%</span><small>{copy.source}: Stock Indexes · {index.updated_at ? new Date(index.updated_at).toLocaleString() : time(indexes.dataUpdatedAt)}</small></li>}
      {mover && <li><Link to={publicStockDetailPath(mover.symbol)}>{mover.symbol}</Link> <span className={mover.changePercent >= 0 ? "hp-up" : "hp-down"}>{mover.changePercent >= 0 ? "+" : "−"}{Math.abs(mover.changePercent).toFixed(2)}%</span><small>{copy.source}: {copy.moversTitle} · {movers.data?.combinedProvenance?.observationLine ?? time(movers.dataUpdatedAt)}</small></li>}
      {event && <li>{event.title}<small>{copy.source}: {event.source_name ?? copy.calendarTitle} · {event.event_date}{event.event_time ? ` ${event.event_time} ET` : ""}</small></li>}
    </ul>
    {!index && !mover && !event && <p className="hp-empty">{copy.briefEmpty}</p>}
    <p className="hp-data-note">{PUBLIC_MARKET_DATA_DELAY_DISCLOSURE}</p>
  </section>;
}
