import { describe, expect, it } from "vitest";
import { shiftCalendarMonthEt } from "@/lib/homepage/calendar-month";

describe("shiftCalendarMonthEt", () => {
  it("rolls year when shifting past December", () => {
    expect(shiftCalendarMonthEt(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });

  it("rolls back across January", () => {
    expect(shiftCalendarMonthEt(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
});