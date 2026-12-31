import { useQuery } from "@tanstack/react-query";
import { fetchPublicCatalystCalendarRange } from "@/lib/catalyst/public-catalyst-calendar";

/**
 * One complete day, sharing the Calendar page's cache key. A month-wide read is
 * capped and ordered by date, so late-month days would look empty.
 */
export function useCalendarDay(day: string) {
  return useQuery({
    queryKey: ["public-catalyst-calendar-complete", day, day],
    queryFn: ({ signal }) => fetchPublicCatalystCalendarRange(day, day, { complete: true, signal }),
    staleTime: 60_000,
    retry: 1,
  });
}
