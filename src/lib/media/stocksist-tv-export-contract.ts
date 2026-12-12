import type { MarketPulseEnrichmentDraft } from "@/lib/markets/market-pulse-enrichment-boundary";

export type StocksistTvDraftKind =
  | "daily_market_update"
  | "educational_script"
  | "mover_recap"
  | "short_form_social"
  | "newsletter_excerpt";

export type StocksistTvExportDraft = {
  kind: StocksistTvDraftKind;
  outline: string[];
  script: string;
  sourceReferences: string[];
  evidenceTimestamps: string[];
  derivedFrom: MarketPulseEnrichmentDraft | null;
  externalPublishingAllowed: false;
};

export const STOCKSIST_TV_AUTO_PUBLISH_ENABLED = false;