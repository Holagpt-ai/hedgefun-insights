import { describe, expect, it } from "vitest";
import {
  initialCalendarViewMonthEt,
  resolveCalendarSelectedDateEt,
} from "@/lib/calendar-v4/calendar-default-month";

describe("calendar default month (ET)", () => {
  const today = { year: 2026, month: 12, iso: "2026-12-03" };

  it("uses ET today on fresh /calendar visits without calDate", () => {
    const resolved = resolveCalendarSelectedDateEt(null, today);
    expect(resolved.explicit).toBe(false);
    const view = initialCalendarViewMonthEt(resolved.selectedDate, today, resolved.explicit);
    expect(view.year).toBe(2026);
    expect(view.month).toBe(12);
    expect(view.selectedDate).toBe("2026-12-03");
  });

  it("preserves explicit deep-link month", () => {
    const resolved = resolveCalendarSelectedDateEt("2026-11-15", today);
    expect(resolved.explicit).toBe(true);
    const view = initialCalendarViewMonthEt(resolved.selectedDate, today, resolved.explicit);
    expect(view.month).toBe(11);
    expect(view.selectedDate).toBe("2026-11-15");
  });

  it("rolls year on December → January ET boundary", () => {
    const decToday = { year: 2026, month: 12, iso: "2026-12-31" };
    const resolved = resolveCalendarSelectedDateEt(null, decToday);
    const view = initialCalendarViewMonthEt(resolved.selectedDate, decToday, resolved.explicit);
    expect(view.month).toBe(12);
    expect(view.year).toBe(2026);
  });
});