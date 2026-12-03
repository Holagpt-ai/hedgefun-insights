export type EtTodayParts = { year: number; month: number; iso: string };

export function resolveCalendarSelectedDateEt(
  explicitDateParam: string | null,
  today: EtTodayParts,
): { selectedDate: string; explicit: boolean } {
  if (explicitDateParam && /^\d{4}-\d{2}-\d{2}$/.test(explicitDateParam)) {
    return { selectedDate: explicitDateParam, explicit: true };
  }
  return { selectedDate: today.iso, explicit: false };
}

/** Align the visible month with ET "today" on fresh /calendar visits (no calDate query). */
export function initialCalendarViewMonthEt(
  selectedDate: string,
  today: EtTodayParts,
  explicitDate: boolean,
): { year: number; month: number; selectedDate: string } {
  if (!explicitDate) {
    return { year: today.year, month: today.month, selectedDate: today.iso };
  }
  const year = Number(selectedDate.slice(0, 4));
  const month = Number(selectedDate.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return { year: today.year, month: today.month, selectedDate: today.iso };
  }
  return { year, month, selectedDate };
}