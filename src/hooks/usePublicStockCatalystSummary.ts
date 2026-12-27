import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useRecentCatalystEnrichment } from "@/hooks/useRecentCatalystEnrichment";
import { enrichmentFetchWindow, selectRecentEnrichmentEntries } from "@/lib/catalyst/enrichment";
import { fetchPublicCatalystCalendarRange } from "@/lib/catalyst/public-catalyst-calendar";
import {
  MARKET_PULSE_CAUSATION_DISCLAIMER,
  resolveVerifiedCatalystForPulse,
} from "@/lib/markets/market-pulse-catalyst";
import type { MarketPulseVerifiedCatalyst } from "@/lib/markets/market-pulse-contract";

export type PublicStockCatalystState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "unavailable" }
  | { status: "none" }
  | { status: "verified"; catalyst: MarketPulseVerifiedCatalyst; disclaimer: string };

export function usePublicStockCatalystSummary(
  symbol: string,
  observationMs: number | null,
): PublicStockCatalystState {
  const sym = symbol.trim().toUpperCase();
  const { user, loading } = useAuth();
  const signedInQuery = useRecentCatalystEnrichment(sym ? [sym] : [], "market_pulse", !loading && !!user);
  const guestQuery = useQuery({
    queryKey: ["public_stock_recent_catalyst", sym],
    enabled: !loading && !user && !!sym,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const nowMs = Date.now();
      const { eventDateFrom } = enrichmentFetchWindow(nowMs);
      const today = new Date(nowMs).toISOString().slice(0, 10);
      const feed = await fetchPublicCatalystCalendarRange(eventDateFrom, today, { complete: true, signal });
      if (feed.coverageIncomplete) throw new Error("Incomplete public catalyst coverage");
      return selectRecentEnrichmentEntries(feed.events, [sym], nowMs);
    },
  });
  const query = user ? signedInQuery : guestQuery;
  return useMemo(() => {
    if (!sym) return { status: "idle" };
    if (query.isError) return { status: "unavailable" };
    if (query.isPending || (query.isFetching && !query.data)) return { status: "pending" };
    const entry = query.data?.get(sym);
    const verified = resolveVerifiedCatalystForPulse({
      symbol: sym,
      entry,
      observationMs,
      sessionEvidence: "delayed_snapshot",
      nowMs: Date.now(),
      requirePriceObservationMs: false,
    });
    if (verified) {
      return {
        status: "verified",
        catalyst: verified,
        disclaimer: MARKET_PULSE_CAUSATION_DISCLAIMER,
      };
    }
    return { status: "none" };
  }, [sym, query.data, query.isError, query.isFetching, query.isPending, observationMs]);
}
