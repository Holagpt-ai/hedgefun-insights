import { describe, expect, it } from "vitest";
import { formatEconomicSourceAttribution } from "@/lib/calendar-v4/economic-source-attribution";

describe("formatEconomicSourceAttribution", () => {
  it("uses displayed event providers, not Finnhub when absent", () => {
    const line = formatEconomicSourceAttribution({
      events: [
        {
          id: "1",
          dedupe_key: null,
          event_name: "CPI",
          country: "US",
          event_date: "2026-12-10",
          event_time: null,
          importance: null,
          actual_value: null,
          consensus_estimate: null,
          previous_value: null,
          units: null,
          source: null,
          source_url: null,
          provider: "bls",
          description: null,
          actual_reported_at: null,
          fetched_at: null,
        },
      ],
      syncProvider: "us_government",
    });
    expect(line).toMatch(/BLS/i);
    expect(line).not.toMatch(/Finnhub/i);
  });

  it("falls back to government ingestion label when rows empty but sync metadata exists", () => {
    const line = formatEconomicSourceAttribution({
      events: [],
      syncProvider: "us_government",
      lastSyncAt: "2026-12-01T00:00:00Z",
    });
    expect(line).toMatch(/government/i);
    expect(line).not.toMatch(/Finnhub/i);
  });
});