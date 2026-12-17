import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  HOMEPAGE_V21_CALENDAR_TABS,
  type HomepageCalendarTab,
} from "@/config/homepage-v21";
import {
  buildHomepageCalendarOutbound,
  calendarV4ToHomepageEvent,
  filterCatalystEventsForDay,
} from "@/lib/homepage/calendar-events";
import { buildMonthGrid, etTodayParts, eventCountForDay, formatCalendarMonthTitle, shiftCalendarMonthEt } from "@/lib/homepage/calendar-month";
import { useHomepageCalendarMonth } from "@/hooks/useHomepageCalendarMonth";
import { useEconomicCalendarMonth } from "@/hooks/useEconomicCalendarMonth";
import { economicToCalendarV4Event } from "@/lib/calendar-v4/normalize";
import { CALENDAR_MACRO_COVERAGE } from "@/lib/calendar-v4/customer-copy";
import { useLanguage } from "@/contexts/LanguageContext";
import { homepageV21Copy, type HomepageV21Lang } from "@/lib/homepage/homepage-v21-copy";
import { getEffectiveLanguage } from "@/config/locale-v1.policy";
import { cn } from "@/lib/utils";

import { HomepageTabs } from "./HomepageTabs";

const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

export function HomepageTradingCalendar() {
  const { pathname } = useLocation();
  const { language } = useLanguage();
  const lang = getEffectiveLanguage(language, pathname) as HomepageV21Lang;
  const copy = homepageV21Copy(lang);
  const today = etTodayParts();

  const [showMonth, setShowMonth] = useState(false);
  const [tab, setTab] = useState<HomepageCalendarTab>("catalyst");
  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.month);
  const [selectedDate, setSelectedDate] = useState(today.iso);

  useEffect(() => {
    setViewYear(today.year);
    setViewMonth(today.month);
    setSelectedDate((prev) => {
      const prevMonth = prev.slice(0, 7);
      const todayMonth = today.iso.slice(0, 7);
      return prevMonth === todayMonth ? prev : today.iso;
    });
  }, [today.year, today.month, today.iso]);

  const weekAnchor = new Date(`${selectedDate}T12:00:00Z`);
  const weekStart = new Date(weekAnchor); weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());
  const weekEnd = new Date(weekStart); weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const other = weekStart.getUTCMonth() + 1 !== viewMonth || weekStart.getUTCFullYear() !== viewYear ? weekStart : weekEnd;
  const otherYear = showMonth ? viewYear : other.getUTCFullYear();
  const otherMonth = showMonth ? viewMonth : other.getUTCMonth() + 1;
  const extraEventsQuery = useHomepageCalendarMonth(otherYear, otherMonth);
  const extraEconomicQuery = useEconomicCalendarMonth(otherYear, otherMonth);
  const eventsQuery = useHomepageCalendarMonth(viewYear, viewMonth);
  const allEvents = useMemo(() => [...new Map([...(eventsQuery.data ?? []), ...(extraEventsQuery.data ?? [])].map((event) => [event.id, event])).values()], [eventsQuery.data, extraEventsQuery.data]);
  const economicQuery = useEconomicCalendarMonth(viewYear, viewMonth);
  const economicEvents = useMemo(
    () =>
      [...new Map([...(economicQuery.data?.events ?? []), ...(extraEconomicQuery.data?.events ?? [])].map((event) => [event.id, event])).values()].map((row) => economicToCalendarV4Event(row, today.iso)),
    [economicQuery.data?.events, extraEconomicQuery.data?.events, today.iso],
  );
  const grid = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, today.iso),
    [viewYear, viewMonth, today.iso],
  );

  const rows = useMemo(() => {
    if (tab === "economic") {
      return economicEvents
        .filter((e) => e.eventDate === selectedDate)
        .map(calendarV4ToHomepageEvent);
    }
    return filterCatalystEventsForDay(allEvents, selectedDate, tab, today.iso);
  }, [allEvents, economicEvents, selectedDate, tab, today.iso]);

  const weekGrid = buildMonthGrid(weekAnchor.getUTCFullYear(), weekAnchor.getUTCMonth() + 1, today.iso).filter((cell) => cell.iso >= weekStart.toISOString().slice(0, 10) && cell.iso <= weekEnd.toISOString().slice(0, 10));
  const selectedCell = grid.find((c) => c.iso === selectedDate);
  const outbound = buildHomepageCalendarOutbound(tab, selectedDate);
  const fullLinkLabel =
    tab === "earnings" ? copy.calendarViewEarnings : copy.calendarViewFullCatalyst;

  const shiftMonth = (delta: number) => {
    const next = shiftCalendarMonthEt(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  return (
    <section aria-labelledby="hp-calendar-heading" className="hp-card band-calendar flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <CalendarDays className="h-4 w-4 text-[var(--hp-blue)]" />
        <h2 id="hp-calendar-heading" className="text-base font-extrabold">
          {copy.calendarTitle}
        </h2>
        <div className="flex-1" />
        {fullLinkLabel && outbound.kind === "link" ? (
          <Link to={outbound.href} className="text-xs font-bold text-[var(--hp-blue)]">
            {fullLinkLabel}
          </Link>
        ) : fullLinkLabel ? (
          <span
            className="text-xs font-semibold text-[var(--hp-ink-3)]"
            title={`${copy.calendarHandoffDate}: ${selectedDate}`}
          >
            {fullLinkLabel}
          </span>
        ) : null}
      </div>

      <HomepageTabs id="calendar" label={copy.calendarTitle} tabs={HOMEPAGE_V21_CALENDAR_TABS.map((t) => ({ ...t, label: lang === "es" ? ({ catalyst: "Catalizadores", earnings: "Ganancias", economic: "Económico" }[t.id]) : t.label }))} value={tab} onChange={(value) => setTab(value as HomepageCalendarTab)} />
      <div className="hp-head hp-month-heading"><b>{formatCalendarMonthTitle(viewYear, viewMonth)}</b><button type="button" className="hp-textlink" aria-expanded={showMonth} aria-controls="hp-calendar-grid" onClick={() => { if (showMonth) { setViewYear(Number(selectedDate.slice(0,4))); setViewMonth(Number(selectedDate.slice(5,7))); } setShowMonth(!showMonth); }}>{showMonth ? copy.showWeek : copy.showMonth}</button></div>

      <div hidden={!showMonth} className="flex items-center justify-between border-y border-[var(--hp-line)] px-3 py-2">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => shiftMonth(-1)}
          className="rounded-lg border border-[var(--hp-line)] p-1"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs font-extrabold text-[var(--hp-ink)]">{formatCalendarMonthTitle(viewYear, viewMonth)}</span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => shiftMonth(1)}
          className="rounded-lg border border-[var(--hp-line)] p-1"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <>
          <div id="hp-calendar-grid" className={showMonth ? "tcal-grid hp-month" : "tcal-grid hp-week"}>
            {showMonth && DOW.map((d) => (
              <span key={d} className="tcal-dow text-center text-[10px] font-bold text-[var(--hp-ink-3)]">
                {d}
              </span>
            ))}
            {(showMonth ? grid : weekGrid).map((cell) => {
              const count = (!showMonth || cell.inMonth)
                ? tab === "economic"
                  ? economicEvents.filter((e) => e.eventDate === cell.iso).length
                  : eventCountForDay(allEvents, cell.iso, tab)
                : 0;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={cn(
                    "tcal-day relative min-h-9 rounded-md text-xs font-semibold",
                    showMonth && !cell.inMonth && "opacity-40",
                    cell.isWeekend && "text-[var(--hp-ink-3)]",
                    cell.isToday && "ring-2 ring-[var(--hp-blue)]",
                    selectedDate === cell.iso && "bg-[var(--hp-blue)] text-white",
                    cell.holidayName && selectedDate !== cell.iso && "underline decoration-amber-500",
                  )}
                  onClick={() => { setSelectedDate(cell.iso); if (!showMonth) { setViewYear(Number(cell.iso.slice(0,4))); setViewMonth(Number(cell.iso.slice(5,7))); } }}
                  aria-pressed={selectedDate === cell.iso}
                  aria-label={`${cell.iso}${count ? `, ${count} ${lang === "es" ? "eventos" : "events"}` : ""}`}
                  disabled={showMonth && !cell.inMonth}
                >
                  {!showMonth && <small>{new Date(`${cell.iso}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es" : "en", { weekday: "short", timeZone: "UTC" })}</small>}
                  <b>{cell.day}</b>
                  {count > 0 && (
                    <span
                      className={cn(
                        "absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full",
                        selectedDate === cell.iso ? "bg-white" : "bg-[var(--hp-blue)]",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div className="px-4 py-1 text-[10px] text-[var(--hp-ink-3)]">
            {selectedCell?.holidayName ? `${copy.calendarHoliday}: ${selectedCell.holidayName}` : null}
            {!selectedCell?.holidayName && selectedCell?.earlyClose ? copy.calendarEarlyClose : null}
          </div>
        </>

      <div className="day-label mx-4 mt-1 rounded-md border border-[var(--hp-line)] bg-muted/20 px-2 py-1 text-xs font-extrabold">
        {selectedDate === today.iso ? `${copy.calendarToday} — ` : ""}
        {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          timeZone: "America/New_York",
        })}
      </div>

      <div role="tabpanel" id={`calendar-panel-${tab}`} aria-labelledby={`calendar-tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
        {tab === "economic" && economicQuery.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : tab === "economic" && economicQuery.data?.status === "unavailable" ? (
          <p className="text-sm text-[var(--hp-ink-2)]">{CALENDAR_MACRO_COVERAGE.unavailable}</p>
        ) : tab === "economic" && economicQuery.data?.status === "never_synced" ? (
          <p className="text-sm text-[var(--hp-ink-2)]">{CALENDAR_MACRO_COVERAGE.neverSynced}</p>
        ) : tab === "economic" && economicQuery.data?.status === "empty_in_range" ? (
          <p className="text-sm text-[var(--hp-ink-2)]">{CALENDAR_MACRO_COVERAGE.emptyInRange}</p>
        ) : eventsQuery.isLoading && !eventsQuery.isFetched && tab !== "economic" ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : (tab === "economic" ? economicQuery.isError || extraEconomicQuery.isError : eventsQuery.isError || extraEventsQuery.isError) ? (
          <p className="text-sm text-[var(--hp-ink-2)]">{copy.calendarFeedError}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-[var(--hp-ink-2)]">{copy.calendarNoEvents(tab)}</p>
        ) : (
          <ul className="space-y-2">
            {rows.slice(0, 12).map((ev) => (
              <li key={ev.eventId} className="border-b border-[var(--hp-line)] pb-2 last:border-0">
                <p className="text-sm font-semibold leading-snug">{ev.title}</p>
                <p className="text-xs text-[var(--hp-ink-3)]">
                  {ev.symbols[0] ? `${ev.symbols[0]} · ` : ""}
                  {ev.eventTime ? `${ev.eventTime} ET` : "Time TBD"}
                  {ev.impact !== "unknown" ? ` · ${ev.impact} impact` : ""}
                  {" · "}
                  {ev.source}
                  {" · "}
                  {ev.status}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}