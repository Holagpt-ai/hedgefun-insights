import { describe, expect, it } from "vitest";
import { filterFreshNewsletterMovers } from "@/lib/newsletter/movers-freshness";

describe("newsletter movers freshness", () => {
  it("rejects rows from a different session_date", () => {
    const result = filterFreshNewsletterMovers(
      [{ symbol: "AAA", change_percent: 10, session_date: "2026-08-22", updated_at: new Date().toISOString() }],
      { tradingSessionIso: "2026-12-08", nowMs: Date.parse("2026-12-08T15:00:00Z") },
    );
    expect(result.movers).toHaveLength(0);
    expect(result.stale).toBe(true);
  });

  it("keeps only fresh rows when the same session mixes fresh and stale", () => {
    const now = Date.parse("2026-12-08T15:00:00Z");
    const result = filterFreshNewsletterMovers(
      [
        {
          symbol: "FRESH",
          change_percent: 12,
          session_date: "2026-12-08",
          updated_at: new Date(now - 60_000).toISOString(),
        },
        {
          symbol: "STALE",
          change_percent: 99,
          session_date: "2026-12-08",
          updated_at: "2026-08-22T12:00:00.000Z",
        },
        {
          symbol: "BAD",
          change_percent: 50,
          session_date: "2026-12-08",
          updated_at: "not-a-date",
        },
      ],
      { tradingSessionIso: "2026-12-08", nowMs: now },
    );
    expect(result.stale).toBe(false);
    expect(result.movers.map((m) => m.symbol)).toEqual(["FRESH"]);
  });

  it("accepts current-session movers with recent updated_at", () => {
    const now = Date.parse("2026-12-08T15:00:00Z");
    const result = filterFreshNewsletterMovers(
      [{ symbol: "AAA", change_percent: 10, session_date: "2026-12-08", updated_at: new Date(now - 60_000).toISOString() }],
      { tradingSessionIso: "2026-12-08", nowMs: now },
    );
    expect(result.stale).toBe(false);
    expect(result.movers).toHaveLength(1);
  });
});