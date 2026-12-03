import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CalendarPinnedIntelligence } from "@/components/calendar-v4/CalendarPinnedIntelligence";
import type { CalendarV4Event } from "@/lib/calendar-v4/contract";

vi.mock("@/hooks/useCalendarTickerPreview", () => ({
  useCalendarTickerPreview: () => ({
    snapshot: { updated: "not-a-timestamp", day: { c: 12.34 }, prevDay: { c: 12 } },
    details: { name: "Acme Corp" },
    sparkline: [],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/hooks/useCalendarCachedIntelligence", () => ({
  useCalendarCachedIntelligence: () => ({ data: {}, isLoading: false }),
}));

vi.mock("@/hooks/useAddToWatchlist", () => ({
  useAddToWatchlist: () => ({ add: vi.fn(), isAdded: () => false }),
}));

const event: CalendarV4Event = {
  eventId: "ev-1",
  dedupeKey: "ev-1",
  securityId: "sec-1",
  symbols: ["AAPL"],
  companyName: "Apple Inc.",
  feedType: "earnings",
  legendCategory: "earnings",
  title: "Earnings",
  description: null,
  eventDate: "2026-12-03",
  eventTime: null,
  publishedAt: null,
  status: "scheduled",
  impact: "medium",
  hasImpactEvidence: false,
  source: "stocksist",
  sourceUrl: null,
  retrievedAt: null,
  provider: "stocksist",
  aiSummaryId: null,
};

describe("CalendarPinnedIntelligence", () => {
  it("renders with malformed provider observation timestamps without crashing", () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CalendarPinnedIntelligence symbol="AAPL" event={event} onOpenChart={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/AAPL/)).toBeInTheDocument();
    expect(screen.getByText(/observation time unavailable|Quote unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/\$12\.34/)).toBeInTheDocument();
  });
});