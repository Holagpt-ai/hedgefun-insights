import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCalendarV4Feed } from "@/hooks/useCalendarV4Feed";
import type { CatalystEvent } from "@/types/catalyst";

const fetchRange = vi.hoisted(() => vi.fn());

vi.mock("@/lib/catalyst/public-catalyst-calendar", () => ({
  PUBLIC_CATALYST_MAX_RANGE_DAYS: 62,
  fetchPublicCatalystCalendarRange: fetchRange,
}));
vi.mock("@/hooks/useEconomicCalendarMonth", () => ({
  useEconomicCalendarMonth: () => ({ data: undefined, isLoading: false }),
}));

function event(id: string, date: string): CatalystEvent {
  return {
    id,
    dedupe_key: id,
    symbol: "DDC",
    event_type: "other",
    event_date: date,
    event_time: null,
    title: id,
    facts: {},
    related_symbols: [],
  } as unknown as CatalystEvent;
}

function feed(events: CatalystEvent[], coverageIncomplete = false) {
  return { events, coverageIncomplete, totalCount: events.length, catalystFetchedCount: events.length };
}

function render(date = "2026-12-23") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(({ selected }) => useCalendarV4Feed(2026, 12, selected), {
    initialProps: { selected: date },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

const ids = (events: { eventId: string }[]) => events.map((e) => e.eventId);

describe("useCalendarV4Feed selected-day supplement", () => {
  beforeEach(() => {
    fetchRange.mockReset();
  });

  it("restores omitted rows once, and follows the selected date", async () => {
    fetchRange.mockImplementation(async (from: string, to: string) => {
      if (from !== to) return feed([event("early", "2026-12-01")], true);
      if (from === "2026-12-23") return feed([event("early", "2026-12-01"), event("ddc", from)]);
      return feed([event("other", from)]);
    });
    const { result, rerender } = render();
    await waitFor(() => expect(ids(result.current.events)).toEqual(["early", "ddc"]));

    rerender({ selected: "2026-12-22" });
    await waitFor(() => expect(ids(result.current.events)).toEqual(["early", "other"]));
    expect(fetchRange).toHaveBeenCalledWith("2026-12-22", "2026-12-22", {
      complete: true,
      signal: expect.any(AbortSignal),
    });
  });

  it("does not fetch the day when the month is complete", async () => {
    fetchRange.mockResolvedValue(feed([event("early", "2026-12-01")]));
    const { result } = render();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchRange).toHaveBeenCalledTimes(1);
  });

  it("keeps the month view while the day loads", async () => {
    fetchRange.mockImplementation((from: string, to: string) =>
      from !== to ? Promise.resolve(feed([event("early", "2026-12-01")], true)) : new Promise(() => {}),
    );
    const { result } = render();
    await waitFor(() => expect(result.current.selectedDayLoading).toBe(true));
    expect(result.current.isLoading).toBe(false);
    expect(ids(result.current.events)).toEqual(["early"]);
  });

  it("retains month results when the day fetch fails", async () => {
    fetchRange.mockImplementation(async (from: string, to: string) => {
      if (from !== to) return feed([event("early", "2026-12-01")], true);
      throw new Error("day_failed");
    });
    const { result } = render();
    await waitFor(() => expect(result.current.selectedDayUnavailable).toBe(true));
    expect(result.current.isError).toBe(false);
    expect(ids(result.current.events)).toEqual(["early"]);
  });
});
