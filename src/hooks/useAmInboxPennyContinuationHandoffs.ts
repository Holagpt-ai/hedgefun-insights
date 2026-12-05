import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchPennyContinuationHandoffsForCandidates } from "@/lib/am-inbox/penny-continuation-handoff-client";
import type { AmInboxLateSessionCandidate } from "@/lib/am-inbox/late-session-continuation-types";

export function useAmInboxPennyContinuationHandoffs(
  amSessionDate: string,
  candidates: readonly AmInboxLateSessionCandidate[],
) {
  const { user } = useAuth();
  const pairs = useMemo(() => {
    const seen = new Set<string>();
    const out: { symbol: string; sourceSessionDate: string }[] = [];
    for (const entry of candidates) {
      const symbol = entry.context.symbol.trim().toUpperCase();
      const sourceSessionDate = entry.context.sourceSessionDate;
      const key = `${sourceSessionDate}:${symbol}`;
      if (!symbol || seen.has(key)) continue;
      seen.add(key);
      out.push({ symbol, sourceSessionDate });
    }
    return out;
  }, [candidates]);

  return useQuery({
    queryKey: ["am-inbox-penny-handoffs", user?.id ?? null, amSessionDate, pairs],
    enabled: !!user?.id && !!amSessionDate && pairs.length > 0,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
    queryFn: () => fetchPennyContinuationHandoffsForCandidates(amSessionDate, pairs),
  });
}