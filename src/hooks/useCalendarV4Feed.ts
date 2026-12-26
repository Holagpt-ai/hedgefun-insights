import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useEconomicCalendarMonth } from "@/hooks/useEconomicCalendarMonth";
import { etTodayParts } from "@/lib/homepage/calendar-month";
import { fetchPublicCatalystCalendarRange } from "@/lib/catalyst/public-catalyst-calendar";
import { calendarCatalystQueryRange } from "@/lib/calendar-v4/calendar-range";
import {
  catalystToCalendarV4Event,
  dedupeCalendarEvents,
  dedupeSyndicatedCalendarStories,
  economicToCalendarV4Event,
} from "@/lib/calendar-v4/normalize";
import type { CalendarV4Event } from "@/lib/calendar-v4/contract";

export function useCalendarV4Feed(viewYear: number, viewMonth: number, selectedDate: string, highlightedEventId: string | null = null) {
  const etToday = etTodayParts().iso;
  const { from, to } = calendarCatalystQueryRange(viewYear, viewMonth, selectedDate);
  const catalystQuery = useQuery({
    queryKey: ["public-catalyst-calendar-complete", from, to],
    queryFn: ({ signal }) => fetchPublicCatalystCalendarRange(from, to, { complete: true, signal }),
    staleTime: 60_000,
  });
  // Recover the selected date separately if the range changes while paging.
  const needsSelectedDay = catalystQuery.data?.coverageIncomplete === true && from !== to;
  const selectedDayQuery = useQuery({
    queryKey: ["public-catalyst-calendar-complete", selectedDate, selectedDate],
    queryFn: ({ signal }) => fetchPublicCatalystCalendarRange(selectedDate, selectedDate, { complete: true, signal }),
    enabled: needsSelectedDay,
    staleTime: 60_000,
  });
  const selectedDayData = needsSelectedDay ? selectedDayQuery.data : undefined;
  const economicQuery = useEconomicCalendarMonth(viewYear, viewMonth);

  const retrievedAt = catalystQuery.dataUpdatedAt
    ? new Date(catalystQuery.dataUpdatedAt).toISOString()
    : null;

  const selectedDayRetrievedAt = selectedDayQuery.dataUpdatedAt
    ? new Date(selectedDayQuery.dataUpdatedAt).toISOString()
    : null;

  const events = useMemo((): CalendarV4Event[] => {
    // Selected-day rows go first so they win over the month copy during dedupe.
    const catalystRows = [
      ...(selectedDayData?.events ?? []).map((event) =>
        catalystToCalendarV4Event(event, etToday, selectedDayRetrievedAt),
      ),
      ...(catalystQuery.data?.events ?? []).map((event) =>
        catalystToCalendarV4Event(event, etToday, retrievedAt),
      ),
    ];
    const economicRows = (economicQuery.data?.events ?? []).map((row) =>
      economicToCalendarV4Event(row, etToday),
    );
    return dedupeSyndicatedCalendarStories(
      dedupeCalendarEvents([...catalystRows, ...economicRows]),
      highlightedEventId,
    ).sort((a, b) => {
      if (a.eventDate !== b.eventDate) return a.eventDate.localeCompare(b.eventDate);
      const ta = a.eventTime ?? "";
      const tb = b.eventTime ?? "";
      if (ta !== tb) return ta.localeCompare(tb);
      return a.title.localeCompare(b.title);
    });
  }, [catalystQuery.data?.events, selectedDayData, economicQuery.data?.events, etToday, retrievedAt, selectedDayRetrievedAt, highlightedEventId]);

  // The day supplement must not blank the month view, so it has its own flag.
  const isLoading = catalystQuery.isLoading;
  const isError = catalystQuery.isError;
  const economicStatus = economicQuery.isLoading
    ? "loading"
    : economicQuery.data?.status ?? "unavailable";

  return {
    events,
    isLoading,
    isError,
    selectedDayLoading: needsSelectedDay && selectedDayQuery.isLoading,
    selectedDayUnavailable: needsSelectedDay && selectedDayQuery.isError,
    error: catalystQuery.error,
    refetch: catalystQuery.refetch,
    economicStatus,
    economicMessage: economicQuery.data?.message,
    economicEvents: economicQuery.data?.events ?? [],
    economicLastSyncAt: economicQuery.data?.lastSyncAt ?? null,
    economicSyncProvider: economicQuery.data?.syncProvider ?? null,
    highImpactCount: events.filter((e) => e.hasImpactEvidence && e.impact === "high").length,
    catalystCoverageIncomplete: catalystQuery.data?.coverageIncomplete ?? false,
    catalystTotalCount: catalystQuery.data?.totalCount ?? 0,
    catalystFetchedCount: catalystQuery.data?.catalystFetchedCount ?? 0,
  };
}
