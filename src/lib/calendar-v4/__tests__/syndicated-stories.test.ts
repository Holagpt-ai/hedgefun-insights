import { describe, expect, it } from "vitest";
import type { CalendarV4Event } from "@/lib/calendar-v4/contract";
import { dedupeSyndicatedCalendarStories } from "@/lib/calendar-v4/normalize";

const release: CalendarV4Event = {
  eventId: "wire-original", dedupeKey: "wire-original", securityId: null,
  symbols: ["DDC"], companyName: null, feedType: "catalyst", legendCategory: "product",
  title: "DDC announces financing", description: null, eventDate: "2026-12-23",
  eventTime: null, publishedAt: null, status: "reported", impact: "unknown",
  hasImpactEvidence: false, source: "globenewswire", sourceUrl: "https://www.globenewswire.com/",
  retrievedAt: null, provider: "polygon", aiSummaryId: null,
};

describe("Calendar wire story deduplication", () => {
  it("combines wire label variants and preserves the linked copy and ticker filtering", () => {
    const syndicated = {
      ...release, eventId: "syndicated", dedupeKey: "syndicated", source: "GlobeNewswire Inc.",
      title: "DDC  announces financing", symbols: ["DDC", "OTHER"],
    };
    expect(dedupeSyndicatedCalendarStories([release, syndicated], null)).toEqual([
      { ...release, symbols: ["DDC", "OTHER"] },
    ]);
    expect(dedupeSyndicatedCalendarStories([release, syndicated], syndicated.eventId)).toEqual([syndicated]);
  });

  it("keeps distinct headlines, days, issuers, editorial coverage, and filings", () => {
    const events: CalendarV4Event[] = [
      release,
      { ...release, eventId: "headline", title: "DDC closes financing" },
      { ...release, eventId: "date", eventDate: "2026-12-24" },
      { ...release, eventId: "issuer", symbols: ["XYZ"] },
      { ...release, eventId: "editorial", source: "Reuters" },
      { ...release, eventId: "filing", legendCategory: "sec_filing" },
    ];
    expect(dedupeSyndicatedCalendarStories(events, null)).toEqual(events);
  });
});
