import { describe, expect, it } from "vitest";
import { formatContinuationCategoryLabel } from "@/lib/am-inbox/continuation-category-labels";
import { formatAmInboxTraderTimestamp } from "@/lib/am-inbox/am-inbox-timestamp-format";

describe("AM Inbox presentation", () => {
  it("formats internal continuation categories for traders", () => {
    expect(formatContinuationCategoryLabel("DAY_TWO_WATCH")).toBe("Day-Two Watch");
    expect(formatContinuationCategoryLabel("POWER_HOUR_MOMENTUM")).toBe("Power-Hour Momentum");
    expect(formatContinuationCategoryLabel("UNKNOWN_FOO")).toBe("Unknown Foo");
  });

  it("formats ISO timestamps in Eastern Time with session context", () => {
    const formatted = formatAmInboxTraderTimestamp("2026-12-04T01:00:20.563Z");
    expect(formatted).not.toMatch(/2026-12-04T/);
    expect(formatted).toMatch(/E[SD]T/);
  });

  it("returns null for missing timestamps", () => {
    expect(formatAmInboxTraderTimestamp(null)).toBeNull();
    expect(formatAmInboxTraderTimestamp("not-a-date")).toBeNull();
  });
});