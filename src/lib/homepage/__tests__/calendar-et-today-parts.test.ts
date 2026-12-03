import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMonthGrid, etTodayParts } from "@/lib/homepage/calendar-month";

/** 05:00 UTC is midnight Eastern when EST (UTC-5) applies. */
const ET_MIDNIGHT_UTC_HOUR = 5;

describe("etTodayParts", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns zero-padded YYYY-MM-DD for every calendar month", () => {
    vi.useFakeTimers();
    for (let month = 1; month <= 12; month += 1) {
      vi.setSystemTime(
        new Date(Date.UTC(2026, month - 1, 15, ET_MIDNIGHT_UTC_HOUR, 30, 0)),
      );
      const p = etTodayParts();
      expect(p.iso).toMatch(/^2026-\d{2}-\d{2}$/);
      expect(p.month).toBe(month);
      expect(p.iso).toBe(`2026-${String(month).padStart(2, "0")}-15`);
    }
  });

  it("rolls ET calendar date across year boundary (New Year's Eve → New Year's Day)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 0, 1, ET_MIDNIGHT_UTC_HOUR, 0, 0)));
    expect(etTodayParts().iso).toBe("2026-01-01");

    vi.setSystemTime(new Date(Date.UTC(2026, 0, 1, ET_MIDNIGHT_UTC_HOUR - 1, 0, 0)));
    expect(etTodayParts().iso).toBe("2025-12-31");
  });

  it("marks homepage month grid today cell using ET iso", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 5, 10, ET_MIDNIGHT_UTC_HOUR + 2, 0, 0)));
    const today = etTodayParts();
    const grid = buildMonthGrid(today.year, today.month, today.iso);
    const todayCells = grid.filter((c) => c.isToday);
    expect(todayCells).toHaveLength(1);
    expect(todayCells[0]?.iso).toBe(today.iso);
    expect(todayCells[0]?.inMonth).toBe(true);
  });

  it("initializes public calendar month from ET today parts", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 0, 2, ET_MIDNIGHT_UTC_HOUR, 0, 0)));
    const { year, month, iso } = etTodayParts();
    expect(iso).toBe("2026-01-02");
    expect(year).toBe(2026);
    expect(month).toBe(1);
  });
});