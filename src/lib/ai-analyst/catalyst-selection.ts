import {
  classifyCatalystPrecedence,
  looksLikeMarketAttention,
  PRIMARY_CLASS_RANK,
  type CatalystPrecedenceResult,
} from "@/lib/catalyst/precedence";
import { rowQualifiesAsVerifiedPrimary } from "@/lib/ai-analyst/catalyst-evidence-verification";
import type { AnalystCatalystRow } from "@/lib/ai-analyst/intelligence-packet-types";
import { buildPipelineTrace, type CatalystPipelineTrace } from "@/lib/ai-analyst/catalyst-pipeline-trace";
import type { CurrentCatalystAnalysis } from "@/lib/ai-analyst/current-catalyst";
import type { AnalystCatalystRowWithProvenance } from "@/lib/ai-analyst/catalyst-search-types";
import { limitScoredCatalystCandidates } from "@/lib/ai-analyst/catalyst-evidence-candidate-pool";
import { isHistoricalCatalystDate } from "@/lib/ai-analyst/catalyst-session-date";
import { classifyCatalystRowAttribution } from "@/lib/ai-analyst/catalyst-issuer-source-trust";
import { reconcileCatalystEventTypeForPresentation } from "@/lib/catalyst/catalyst-event-type-integrity";
import type { CatalystEventType } from "@/types/catalyst";

const INVESTOR_DAY = /\b(?:investor day|analyst day|capital markets day)\b/i;

function withReconciledEventType(row: AnalystCatalystRow): AnalystCatalystRow {
  const eventType = reconcileCatalystEventTypeForPresentation({
    event_type: row.eventType as CatalystEventType,
    provider: row.officialSource ? "company_ir" : "polygon",
    source_name: row.sourceName ?? null,
    title: row.title ?? null,
    attribution_class: row.attributionClass ?? "unverified",
    ticker_specific: row.tickerSpecific ?? false,
  });
  return eventType === row.eventType ? row : { ...row, eventType };
}

export interface ScoredCatalystRow {
  row: AnalystCatalystRow;
  precedence: CatalystPrecedenceResult;
  selectionScore: number;
  demotedReason: string | null;
}

function enrichRowAttribution(symbol: string, row: AnalystCatalystRow): AnalystCatalystRow {
  if (
    row.tickerSpecific !== undefined
    && row.attributionClass !== undefined
    && row.officialSource !== undefined
    && row.evidenceOrigin !== undefined
  ) {
    return row;
  }
  const attr = classifyCatalystRowAttribution(symbol, {
    title: row.title,
    sourceUrl: row.sourceUrl,
    sourceName: row.sourceName,
    eventDate: row.eventDate,
    publishedAt: row.publishedAt,
  });
  return {
    ...row,
    tickerSpecific: row.tickerSpecific ?? attr.tickerSpecific,
    attributionClass: row.attributionClass ?? attr.attributionClass,
    officialSource: row.officialSource ?? attr.officialSource,
    evidenceOrigin: row.evidenceOrigin
      ?? (row.verificationState === "provider_reported" ? "stocksist_catalyst" as const : undefined),
  };
}

function toPrecedenceInput(row: AnalystCatalystRow) {
  const official = row.officialSource === true;
  return {
    title: row.title ?? "",
    event_type: row.eventType,
    provider: official ? "official_company_ir" : "stocksist_catalyst",
    event_date: row.eventDate ?? "",
    published_at: row.publishedAt,
    source_name: row.sourceName ?? null,
    attribution_class: row.attributionClass ?? "unverified",
    ticker_specific: row.tickerSpecific ?? false,
  };
}

function applyEvidenceAdjustments(
  row: AnalystCatalystRow,
  precedence: CatalystPrecedenceResult,
): CatalystPrecedenceResult {
  const title = row.title ?? "";
  if (INVESTOR_DAY.test(title) && row.officialSource) {
    return {
      tier: "primary",
      primaryClass: "investor_day",
      classRank: PRIMARY_CLASS_RANK.investor_day,
      isMarketAttention: false,
    };
  }
  if (looksLikeMarketAttention(title, row.eventType)) {
    return {
      tier: "secondary",
      primaryClass: null,
      classRank: 0,
      isMarketAttention: true,
    };
  }
  if (row.evidenceOrigin === "fresh_web_search" && row.verificationState !== "provider_reported") {
    const cappedRank = precedence.classRank > 0 ? Math.min(precedence.classRank, 45) : precedence.classRank;
    return { ...precedence, classRank: cappedRank };
  }
  return precedence;
}

export function scoreCatalystRow(
  row: AnalystCatalystRow,
  options?: { symbol?: string },
): ScoredCatalystRow {
  if (options?.symbol) row = enrichRowAttribution(options.symbol, row);
  row = withReconciledEventType(row);
  let precedence = classifyCatalystPrecedence(toPrecedenceInput(row));
  precedence = applyEvidenceAdjustments(row, precedence);

  let demotedReason: string | null = null;
  if (precedence.isMarketAttention) demotedReason = "market_attention_headline";
  else if (precedence.tier !== "primary" || precedence.classRank <= 0) demotedReason = "not_primary_class";

  let selectionScore = precedence.classRank;
  if (row.officialSource) selectionScore += 1000;
  if (row.evidenceOrigin === "stocksist_catalyst") selectionScore += 500;
  const explicitAnalyst =
    row.eventType === "analyst_action"
    && /\b(?:upgrade|downgrade|price target)\b/i.test(row.title ?? "");
  if ((precedence.isMarketAttention || precedence.tier === "secondary") && !explicitAnalyst) {
    selectionScore -= 2000;
  }
  if (explicitAnalyst && (row.verificationState === "provider_reported" || row.evidenceOrigin === "fresh_web_search")) {
    selectionScore = Math.max(selectionScore, 60);
  }

  const title = row.title ?? "";
  if (INVESTOR_DAY.test(title)) {
    if (/\b(?:outlook|target|guidance|revenue|\$|\bfy\s*\d)/i.test(title)) {
      selectionScore += 40;
    }
    if (
      /\b(?:announc(?:es|ed|ing)|schedul(?:es|ed)|set for|to host|date for)\b/i.test(title)
      && !/\$(?:\d|[bmt])|\boutlook\b|\btarget|\bguidance\b|\brevenue\b/i.test(title)
    ) {
      selectionScore -= 50;
    }
  }

  return { row, precedence, selectionScore, demotedReason };
}

/** Stable ordering — independent of search/API result order. */
export function sortScoredCandidates(a: ScoredCatalystRow, b: ScoredCatalystRow): number {
  if (a.selectionScore !== b.selectionScore) return b.selectionScore - a.selectionScore;
  const titleA = (a.row.title ?? "").toLowerCase();
  const titleB = (b.row.title ?? "").toLowerCase();
  if (titleA !== titleB) return titleA.localeCompare(titleB);
  return (a.row.sourceUrl ?? "").localeCompare(b.row.sourceUrl ?? "");
}

export function selectPrimaryFromScored(
  symbol: string,
  scored: ScoredCatalystRow[],
  options?: { asOfDate?: string | null },
): ScoredCatalystRow | null {
  const asOfDate = options?.asOfDate ?? null;
  const sorted = [...scored].sort(sortScoredCandidates);
  return sorted.find((s) => {
    if (isHistoricalCatalystDate(s.row.eventDate ?? s.row.publishedAt, asOfDate)) return false;
    if (!rowQualifiesAsVerifiedPrimary(s.row, s.precedence)) return false;
    if (s.row.eventType === "analyst_action") return true;
    return s.selectionScore > 0 && s.precedence.classRank > 0;
  }) ?? null;
}

export function deterministicSortSearchRows<T extends { sourceUrl?: string | null; title?: string | null }>(
  rows: readonly T[],
): T[] {
  return [...rows].sort((a, b) => {
    const url = (a.sourceUrl ?? "").localeCompare(b.sourceUrl ?? "");
    if (url !== 0) return url;
    return (a.title ?? "").localeCompare(b.title ?? "");
  });
}

export function runDeterministicCatalystSelection(input: {
  symbol: string;
  rows: AnalystCatalystRow[];
  searchQueries?: string[];
  searchHitCount?: number;
  internalRowCount?: number;
  buildAnalysis: (symbol: string, rows: AnalystCatalystRow[]) => CurrentCatalystAnalysis;
}): {
  analysis: CurrentCatalystAnalysis;
  trace: CatalystPipelineTrace;
  mergedRows: AnalystCatalystRow[];
} {
  const scored = input.rows.map((row) => scoreCatalystRow(row, { symbol: input.symbol }));
  const analysis = input.buildAnalysis(input.symbol, input.rows);

  const trace = buildPipelineTrace({
    symbol: input.symbol,
    searchQueries: input.searchQueries ?? [],
    searchHitCount: input.searchHitCount ?? 0,
    internalRowCount: input.internalRowCount ?? 0,
    scored: scored.map((s) => ({
      row: s.row,
      trace: {
        precedenceTier: s.precedence.tier,
        primaryClass: s.precedence.primaryClass,
        classRank: s.precedence.classRank,
        selectionScore: s.selectionScore,
        demotedReason: s.demotedReason,
      },
    })),
    primaryTitle: analysis.primaryCatalyst?.title ?? null,
    primaryClass: analysis.primaryCatalyst?.primaryClass ?? null,
  });

  return { analysis, trace, mergedRows: input.rows };
}

export function mergeAndSelectCatalystEvidence(input: {
  symbol: string;
  internal: readonly AnalystCatalystRowWithProvenance[];
  fromSearch: readonly AnalystCatalystRowWithProvenance[];
  searchQueries?: string[];
  buildAnalysis: (symbol: string, rows: AnalystCatalystRow[]) => CurrentCatalystAnalysis;
}): ReturnType<typeof runDeterministicCatalystSelection> {
  const orderedSearch = deterministicSortSearchRows(input.fromSearch);
  const { rows: limited } = limitScoredCatalystCandidates([...input.internal, ...orderedSearch]);
  return runDeterministicCatalystSelection({
    symbol: input.symbol,
    rows: limited,
    searchQueries: input.searchQueries,
    searchHitCount: input.fromSearch.length,
    internalRowCount: input.internal.length,
    buildAnalysis: input.buildAnalysis,
  });
}
