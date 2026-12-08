/**
 * Evidence provenance for catalyst distribution (ISS-067).
 * SEC freeze follows registered source type on evidence rows, not event-type labels.
 */

import type { CatalystIntelStore } from "./persistence.ts";
import type { CatalystSourceType, EvidenceRecord } from "./types.ts";

export type DistributionEvidenceProvenance = "non_sec" | "sec_derived" | "unestablished";

export function classifyEvidenceProvenance(
  evidence: readonly EvidenceRecord[],
  sourceTypeById: ReadonlyMap<string, CatalystSourceType>,
): DistributionEvidenceProvenance {
  if (evidence.length === 0) return "unestablished";
  for (const row of evidence) {
    const sourceId = row.sourceId?.trim() ?? "";
    if (!sourceId || !sourceTypeById.has(sourceId)) return "unestablished";
    if (sourceTypeById.get(sourceId) === "SEC_FILINGS") return "sec_derived";
  }
  return "non_sec";
}

/** Load authoritative source types. Returns null when the source catalog cannot be read. */
export async function loadEvidenceSourceTypeMap(
  store: CatalystIntelStore,
): Promise<Map<string, CatalystSourceType> | null> {
  try {
    const sources = await store.listSources({});
    const map = new Map<string, CatalystSourceType>();
    for (const source of sources) {
      if (source.id) map.set(source.id, source.sourceType);
    }
    return map;
  } catch {
    return null;
  }
}
