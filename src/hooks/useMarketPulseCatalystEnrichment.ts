import type { CatalystEnrichmentEntry } from "@/lib/catalyst/enrichment";
import { useRecentCatalystEnrichment } from "@/hooks/useRecentCatalystEnrichment";

export type { CatalystEnrichmentEntry };

/** Recent-only catalyst lookup for homepage Market Pulse (authenticated only — no anon table reads). */
export function useMarketPulseCatalystEnrichment(
  symbols: string[],
  enabled = true,
) {
  return useRecentCatalystEnrichment(symbols, "market_pulse", enabled);
}
