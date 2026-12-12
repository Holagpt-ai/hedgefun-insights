import { MARKET_EARLY_CLOSES, marketHolidayName } from "@/lib/market-calendar";
import type { CatalystEvent } from "@/types/catalyst";
import type { HomepageCalendarTab } from "@/config/homepage-v21";

export interface CalendarMonthCell {
  iso: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  holidayName: string | null;
  earlyClose: boolean;
}

/** Calendar month label from explicit year/month — independent of browser local TZ. */
export function formatCalendarMonthTitle(year: number, month: number): string {
  const anchor = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(anchor);
}

function utcIsoFromParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function buildMonthGrid(year: number, month: number, todayIso: string): CalendarMonthCell[] {
  const startDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7;
  const cells: CalendarMonthCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - startDow + 1;
    const d = new Date(Date.UTC(year, month - 1, dayOffset));
    const iso = utcIsoFromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    const inMonth = d.getUTCMonth() === month - 1;
    const dow = d.getUTCDay();
    cells.push({
      iso,
      day: d.getUTCDate(),
      inMonth,
      isToday: iso === todayIso,
      isWeekend: dow === 0 || dow === 6,
      holidayName: inMonth ? marketHolidayName(iso) : null,
      earlyClose: inMonth ? iso in MARKET_EARLY_CLOSES && !marketHolidayName(iso) : false,
    });
  }

  return cells;
}

export function eventCountForDay(
  events: CatalystEvent[] | undefined,
  iso: string,
  tab: HomepageCalendarTab,
): number {
  if (!events?.length) return 0;
  const day = events.filter((e) => e.event_date === iso);
  if (tab === "earnings") return day.filter((e) => e.event_type === "earnings").length;
  if (tab === "catalyst") return day.filter((e) => e.event_type !== "earnings").length;
  return 0;
}

export function shiftCalendarMonthEt(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  let y = year;
  let m = month + delta;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return { year: y, month: m };
}

export function etTodayParts(): { year: number; month: number; iso: string } {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return { year: y, month: m, iso };
}