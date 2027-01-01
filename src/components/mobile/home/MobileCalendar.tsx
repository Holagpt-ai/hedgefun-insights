import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HOMEPAGE_V21_CALENDAR_TABS, type HomepageCalendarTab } from "@/config/homepage-v21";
import { buildHomepageCalendarOutbound, calendarV4ToHomepageEvent, filterCatalystEventsForDay } from "@/lib/homepage/calendar-events";
import { buildMonthGrid, etTodayParts, formatCalendarMonthTitle, shiftCalendarMonthEt } from "@/lib/homepage/calendar-month";
import { useEconomicCalendarMonth } from "@/hooks/useEconomicCalendarMonth";
import { economicToCalendarV4Event } from "@/lib/calendar-v4/normalize";
import { CALENDAR_MACRO_COVERAGE } from "@/lib/calendar-v4/customer-copy";
import { selectHomepageFiling, type FilingRow } from "@/lib/homepage/homepage-filing-selection";
import { publicFilingQuery } from "@/lib/homepage/homepage-filings";
import { filingDetailSearch } from "@/components/filings/FilingDetailHost";
import { HomepageTabs, useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { MobileEmpty, MobileLoading, MobileSection, useNearViewport } from "../primitives";
import { useCalendarDay } from "./useCalendarDay";
import { clockTime } from "./MobileMarketOverview";

const TAB_ES = { catalyst: "Catalizadores", earnings: "Ganancias", economic: "Económico" };
const PREVIEW = 3;

function shiftDay(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function MobileCalendar() {
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const today = etTodayParts();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<HomepageCalendarTab>("catalyst");
  const [selected, setSelected] = useState(today.iso);
  const [showMonth, setShowMonth] = useState(false);
  const year = Number(selected.slice(0, 4));
  const month = Number(selected.slice(5, 7));
  const { ref, near } = useNearViewport<HTMLDivElement>();
  const day = useCalendarDay(near ? selected : today.iso);
  const economic = useEconomicCalendarMonth(year, month);
  const touchX = useRef<number | null>(null);

  const weekStart = shiftDay(selected, -new Date(`${selected}T12:00:00Z`).getUTCDay());
  const cells = buildMonthGrid(year, month, today.iso);
  const week = Array.from({ length: 7 }, (_, index) => shiftDay(weekStart, index));
  const shown = showMonth ? cells.map((cell) => cell.iso) : week;
  const economicEvents = (economic.data?.events ?? []).map((row) => economicToCalendarV4Event(row, today.iso));
  const selectedCell = cells.find((cell) => cell.iso === selected);

  const catalystRows = day.data?.events ?? [];
  const rows = tab === "economic"
    ? economicEvents.filter((event) => event.eventDate === selected).map(calendarV4ToHomepageEvent)
    : filterCatalystEventsForDay(catalystRows, selected, tab, today.iso);
  const incomplete = tab !== "economic" && day.data?.coverageIncomplete === true;
  const outbound = buildHomepageCalendarOutbound(tab, selected);
  const economicStatus = economic.data?.status;
  const dateLabel = new Date(`${selected}T12:00:00Z`).toLocaleDateString(es ? "es-US" : "en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  const openFiling = (eventId: string) => {
    const source = catalystRows.find((event) => event.id === eventId);
    const filing = source ? selectHomepageFiling(source as unknown as FilingRow) : null;
    if (!filing) return undefined;
    return () => {
      queryClient.setQueryData(publicFilingQuery(filing.id, filing.date).queryKey, filing);
      setParams(new URLSearchParams(filingDetailSearch(filing.id, filing.date, params)), { replace: false });
    };
  };

  const step = (direction: number) => {
    if (!showMonth) { setSelected(shiftDay(selected, direction * 7)); return; }
    const next = shiftCalendarMonthEt(year, month, direction);
    setSelected(`${next.year}-${String(next.month).padStart(2, "0")}-01`);
  };

  const body = () => {
    if (tab === "economic") {
      if (economic.isLoading) return <MobileLoading label={copy.loadingData} />;
      if (economic.isError) return <MobileEmpty onRetry={() => void economic.refetch()} retryLabel={es ? "Reintentar" : "Retry"}>{copy.calendarFeedError}</MobileEmpty>;
      if (economicStatus === "unavailable") return <MobileEmpty>{CALENDAR_MACRO_COVERAGE.unavailable}</MobileEmpty>;
      if (economicStatus === "never_synced") return <MobileEmpty>{CALENDAR_MACRO_COVERAGE.neverSynced}</MobileEmpty>;
      if (economicStatus === "empty_in_range") return <MobileEmpty>{CALENDAR_MACRO_COVERAGE.emptyInRange}</MobileEmpty>;
    } else {
      if (day.isPending) return <MobileLoading label={copy.loadingData} />;
      if (day.isError || (incomplete && !rows.length)) {
        return <MobileEmpty onRetry={() => void day.refetch()} retryLabel={es ? "Reintentar" : "Retry"}>{es ? "Los eventos de esta fecha no están disponibles o están incompletos." : "Events for this date are temporarily unavailable or incomplete."}</MobileEmpty>;
      }
    }
    if (!rows.length) return <MobileEmpty>{copy.calendarNoEvents(tab)}</MobileEmpty>;
    return (
      <>
        <ul className="m-rows">
          {rows.slice(0, PREVIEW).map((event) => {
            const open = tab === "economic" ? undefined : openFiling(event.eventId);
            const content = (
              <span className="m-row-id">
                <span className="m-clamp-2 text-sm font-semibold">{event.title}</span>
                <small>{[event.symbols[0], clockTime(event.eventTime).trim() || null, event.source].filter(Boolean).join(" · ")}</small>
              </span>
            );
            return (
              <li key={event.eventId}>
                {open ? <button type="button" className="m-row" onClick={open}>{content}<ChevronRight aria-hidden="true" className="h-4 w-4 flex-none" /></button>
                  : <div className="m-row">{content}</div>}
              </li>
            );
          })}
        </ul>
        {rows.length > PREVIEW && <p className="m-note">{es ? `${PREVIEW} de ${rows.length} eventos` : `${PREVIEW} of ${rows.length.toLocaleString("en-US")} events`}</p>}
        {incomplete && <p className="m-note">{es ? "La lista puede estar incompleta." : "This list may be incomplete."}</p>}
      </>
    );
  };

  return (
    <MobileSection id="m-calendar" title={copy.calendarTitle} action={
      <button type="button" className="m-section-action" aria-expanded={showMonth} onClick={() => setShowMonth(!showMonth)}>{showMonth ? copy.showWeek : copy.showMonth}</button>
    }>
      <div ref={ref}>
        <HomepageTabs id="m-calendar" label={copy.calendarTitle} tabs={HOMEPAGE_V21_CALENDAR_TABS.map((t) => ({ id: t.id, label: es ? TAB_ES[t.id] : t.label }))} value={tab} onChange={(value) => setTab(value as HomepageCalendarTab)} />
        <div className="flex items-center justify-between pt-1">
          <button type="button" className="m-icon-button" aria-label={showMonth ? (es ? "Mes anterior" : "Previous month") : (es ? "Semana anterior" : "Previous week")} onClick={() => step(-1)}><ChevronLeft className="h-5 w-5" /></button>
          <b className="text-sm first-letter:uppercase inline-block">{es ? new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString("es-US", { month: "long", year: "numeric", timeZone: "UTC" }) : formatCalendarMonthTitle(year, month)}</b>
          <button type="button" className="m-icon-button" aria-label={showMonth ? (es ? "Mes siguiente" : "Next month") : (es ? "Semana siguiente" : "Next week")} onClick={() => step(1)}><ChevronRight className="h-5 w-5" /></button>
        </div>
        <div className="m-week"
          onTouchStart={(e) => { touchX.current = e.changedTouches[0].clientX; }}
          onTouchEnd={(e) => {
            const delta = touchX.current === null ? 0 : e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(delta) > 50) step(delta < 0 ? 1 : -1);
          }}>
          {shown.map((iso) => {
            const outside = showMonth && Number(iso.slice(5, 7)) !== month;
            const hasEvents = tab === "economic" && economicEvents.some((event) => event.eventDate === iso);
            return (
              <button key={iso} type="button" className="m-day" disabled={outside} data-today={iso === today.iso} aria-pressed={iso === selected} aria-label={iso} onClick={() => setSelected(iso)}>
                <small>{new Date(`${iso}T12:00:00Z`).toLocaleDateString(es ? "es" : "en", { weekday: "narrow", timeZone: "UTC" })}</small>
                {Number(iso.slice(8))}
                {hasEvents && <i aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <p className="pt-2 text-sm font-bold">
          {selected === today.iso ? `${copy.calendarToday} — ` : ""}{dateLabel}
          {selectedCell?.holidayName ? <span className="m-note"> · {copy.calendarHoliday}: {selectedCell.holidayName}</span> : selectedCell?.earlyClose ? <span className="m-note"> · {copy.calendarEarlyClose}</span> : null}
        </p>
        <div role="tabpanel" id={`m-calendar-panel-${tab}`} aria-labelledby={`m-calendar-tab-${tab}`}>{body()}</div>
        {outbound.kind === "link" && <Link className="m-section-action" to={outbound.href}>{tab === "earnings" ? copy.calendarViewEarnings : copy.calendarViewFullCatalyst}</Link>}
      </div>
    </MobileSection>
  );
}
