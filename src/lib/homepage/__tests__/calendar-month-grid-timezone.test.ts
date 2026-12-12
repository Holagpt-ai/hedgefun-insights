import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMonthGrid, etTodayParts } from "@/lib/homepage/calendar-month";

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "UTC",
] as const;

describe("buildMonthGrid day display (UTC-stable)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  for (const timeZone of TIMEZONES) {
    it(`displayed day matches iso in ${timeZone}`, () => {
      vi.stubEnv("TZ", timeZone);
      const grid = buildMonthGrid(2026, 3, "2026-03-15");
      for (const cell of grid) {
        if (!cell.inMonth) continue;
        const isoDay = Number(cell.iso.slice(8, 10));
        expect(cell.day).toBe(isoDay);
      }
    });
  }

  it("month/year boundaries and leap day February 2024", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    const grid = buildMonthGrid(2024, 2, "2024-02-29");
    const feb29 = grid.find((c) => c.iso === "2024-02-29");
    expect(feb29?.inMonth).toBe(true);
    expect(feb29?.day).toBe(29);
    const inFeb = grid.filter((c) => c.inMonth);
    expect(inFeb).toHaveLength(29);
  });

  it("US DST spring-forward month keeps iso/day alignment (March 2026)", () => {
    vi.stubEnv("TZ", "America/New_York");
    const grid = buildMonthGrid(2026, 3, "2026-03-08");
    expect(grid.find((c) => c.iso === "2026-03-08")?.day).toBe(8);
    expect(grid.find((c) => c.iso === "2026-03-01")?.day).toBe(1);
  });

  it("ET today parts iso day matches grid today cell", () => {
    vi.stubEnv("TZ", "UTC");
    const { year, month, iso } = etTodayParts();
    const grid = buildMonthGrid(year, month, iso);
    const todayCell = grid.find((c) => c.iso === iso);
    expect(todayCell?.isToday).toBe(true);
    expect(todayCell?.day).toBe(Number(iso.slice(8, 10)));
  });
});