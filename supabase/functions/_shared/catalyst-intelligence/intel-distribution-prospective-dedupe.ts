import { earningsDedupeKey } from "../catalyst/contract.ts";
import type { IntelDistributionBundle } from "./distribution-bridge.ts";
import { earningsCalendarCollisionDates } from "./earnings-distribution-semantics.ts";
import {
  intelDistributionDedupeKey,
  projectIntelToPublicCatalystRow,
} from "./distribution-projection.ts";

/** Prospective public dedupe keys for preload — must stay in parity with collision evaluation. */
export function collectIntelDistributionProspectiveDedupeKeys(
  bundle: IntelDistributionBundle,
): string[] {
  const keys = new Set<string>();
  keys.add(intelDistributionDedupeKey(bundle.event.id));

  const projected = projectIntelToPublicCatalystRow({
    event: bundle.event,
    tickers: bundle.tickers,
    evidence: bundle.evidence,
    persistMetadata: bundle.persistMetadata,
  });
  if (!projected.row) return [...keys];

  if (projected.row.event_type === "earnings") {
    const calendarDates = earningsCalendarCollisionDates({
      projectedEventDate: projected.row.event_date,
      event: bundle.event,
    });
    for (const ymd of calendarDates) {
      keys.add(earningsDedupeKey(projected.row.symbol, ymd));
    }
  }

  return [...keys];
}