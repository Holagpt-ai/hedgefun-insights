import { describe, expect, it } from "vitest";
import { buildMonthGrid, formatCalendarMonthTitle } from "@/lib/homepage/calendar-month";

describe("calendar month title (timezone independent)", () => {
  it("December 2026 title matches explicit calendar month grid", () => {
    const title = formatCalendarMonthTitle(2026, 12);
    expect(title).toBe("December 2026");

    const grid = buildMonthGrid(2026, 12, "2026-12-05");
    const inMonth = grid.filter((c) => c.inMonth);
    expect(inMonth.length).toBe(31);
    expect(inMonth.every((c) => c.iso.startsWith("2026-12"))).toBe(true);
  });

  it("January boundary rolls year in title and grid", () => {
    expect(formatCalendarMonthTitle(2027, 1)).toBe("January 2027");
    const grid = buildMonthGrid(2027, 1, "2027-01-15");
    expect(grid.filter((c) => c.inMonth).every((c) => c.iso.startsWith("2027-01"))).toBe(true);
  });
});