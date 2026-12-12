import type { MarketPulseIntelligenceRecord } from "@/lib/markets/market-pulse-contract";

export type MarketPulseEvidenceLayer =
  | "observed_movement"
  | "verified_event"
  | "related_headline"
  | "unknown_cause";

export type MarketPulseEnrichmentDraft = {
  symbol: string;
  layers: MarketPulseEvidenceLayer[];
  observationLine: string;
  verifiedEventLine: string | null;
  relatedHeadlineLine: string | null;
  causationEstablished: false;
  aiGenerationDisabled: true;
  delayedDataDisclosureRequired: true;
};

export function buildMarketPulseEnrichmentDraft(
  record: MarketPulseIntelligenceRecord,
): MarketPulseEnrichmentDraft {
  const layers: MarketPulseEvidenceLayer[] = ["observed_movement"];
  let verifiedEventLine: string | null = null;
  let relatedHeadlineLine: string | null = null;

  if (record.verifiedCatalyst) {
    layers.push("verified_event");
    verifiedEventLine = `${record.verifiedCatalyst.title} (${record.verifiedCatalyst.label})`;
  } else if (record.relatedHeadline) {
    layers.push("related_headline");
    relatedHeadlineLine = record.relatedHeadline.headline;
  } else {
    layers.push("unknown_cause");
  }

  return {
    symbol: record.symbol,
    layers,
    observationLine: record.observationLine ?? record.movementLabel,
    verifiedEventLine,
    relatedHeadlineLine,
    causationEstablished: false,
    aiGenerationDisabled: true,
    delayedDataDisclosureRequired: true,
  };
}