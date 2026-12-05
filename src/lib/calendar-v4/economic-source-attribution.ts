import type { EconomicCalendarRow } from "@/lib/calendar-v4/economic-types";

const PROVIDER_LABELS: Record<string, string> = {
  bls: "U.S. Bureau of Labor Statistics (BLS)",
  federal_reserve: "Federal Reserve",
  fed: "Federal Reserve",
  finnhub: "Finnhub",
  us_government: "U.S. government schedules",
};

function labelForProvider(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return PROVIDER_LABELS[key] ?? raw;
}

/** Attribution for macro events from displayed rows + optional sync metadata (no inactive providers). */
export function formatEconomicSourceAttribution(input: {
  events: readonly EconomicCalendarRow[];
  syncProvider?: string | null;
  lastSyncAt?: string | null;
}): string | null {
  const fromRows = new Set<string>();
  for (const row of input.events) {
    const provider = labelForProvider(row.provider ?? row.source);
    if (provider) fromRows.add(provider);
  }

  if (fromRows.size === 0) {
    const syncLabel = labelForProvider(input.syncProvider);
    if (syncLabel && syncLabel !== "Finnhub") return `Macro schedule source: ${syncLabel}.`;
    if (input.lastSyncAt) return "Macro schedule source: U.S. government ingestion (BLS and Federal Reserve).";
    return null;
  }

  const labels = [...fromRows].sort();
  if (labels.length === 1) return `Macro schedule source: ${labels[0]}.`;
  return `Macro schedule sources: ${labels.join("; ")}.`;
}