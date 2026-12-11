/**
 * Fresh catalyst search enrichment — deterministic selection (mirror src).
 */

import { runBraveWebSearch, type BraveWebHit } from "./brave-search.ts";
import { catalystSessionDateFromQuestion, isHistoricalCatalystDate } from "./catalyst-session-date.ts";
import {
  buildSelectionTrace,
  mergeRowsDeterministic,
  scoreCatalystRow,
  selectPrimaryFromScored,
  type CatalystRow,
} from "./catalyst-selection.ts";
import { inferEventTypeFromSearchEvidence, rowQualifiesAsVerifiedPrimary } from "./catalyst-evidence-verification.ts";
import {
  attachEvidenceFactsToAnalysis,
  enrichAuthoritativeCatalystFacts,
} from "./catalyst-authoritative-enrich.ts";
import { fetchAuthoritativeContent } from "./catalyst-authoritative-html-fetch.ts";
import { CATALYST_VERIFIED_VS_INFERRED_GUIDANCE } from "./catalyst-evidence-facts.ts";
import {
  classifyIssuerOfficialSource,
  resolveCompanyNameForSymbol,
} from "./catalyst-issuer-source-trust.ts";

type AnalystPacket = Record<string, unknown>;

export type FreshCatalystSearchFn = (query: string, count: number) => Promise<BraveWebHit[]>;

export type FreshCatalystEnrichOptions = {
  userQuestion?: string | null;
  now?: Date;
  searchFn?: FreshCatalystSearchFn;
  fetchContent?: typeof fetchAuthoritativeContent;
};

function catalystModeSkip(
  packet: AnalystPacket,
  symbol: string,
  sessionDate: string | null,
): "none" | "not_current_catalyst_question" | "search_only" {
  const model = packet.MODEL_INTERPRETATION as Record<string, unknown> | undefined;
  if (model?.catalystAnswerMode !== "CURRENT_CATALYST_FIRST") return "not_current_catalyst_question";
  if (existingInternalPrimarySufficient(symbol, packet, sessionDate)) return "search_only";
  return "none";
}

function existingInternalPrimarySufficient(
  symbol: string,
  packet: AnalystPacket,
  sessionDate: string | null,
): boolean {
  const analysis = packet.CURRENT_CATALYST_ANALYSIS as Record<string, unknown> | undefined;
  if (analysis?.verifiedPrimary !== true) return false;
  const verified = packet.VERIFIED_FACTS as { catalystRows?: CatalystRow[] } | undefined;
  const internal = (verified?.catalystRows ?? []).map((r) => ({
    ...r,
    evidenceOrigin: "stocksist_catalyst" as const,
  }));
  if (internal.length === 0) return false;
  const pick = selectPrimaryFromScored(
    symbol,
    internal.map((row) => scoreCatalystRow(row, { symbol })),
    { asOfDate: sessionDate },
  );
  if (!pick) return false;
  if (!rowQualifiesAsVerifiedPrimary(pick.row, pick.precedence)) return false;
  if (pick.row.officialSource !== true) return false;
  const eventAnchor = pick.row.eventDate ?? pick.row.publishedAt;
  if (sessionDate && isHistoricalCatalystDate(eventAnchor, sessionDate)) return false;
  const sourceUrl = pick.row.sourceUrl?.trim();
  if (!sourceUrl) return false;
  return classifyIssuerOfficialSource(symbol, sourceUrl, { title: pick.row.title }).officialSource;
}

function primaryRowFromSelection(
  symbol: string,
  merged: CatalystRow[],
  asOfDate: string | null,
): CatalystRow | null {
  const pick = selectPrimaryFromScored(
    symbol,
    merged.map((row) => scoreCatalystRow(row, { symbol })),
    { asOfDate },
  );
  if (!pick || !rowQualifiesAsVerifiedPrimary(pick.row, pick.precedence)) return null;
  return pick.row;
}

function companyName(symbol: string): string | null {
  return resolveCompanyNameForSymbol(symbol);
}

function buildQueries(symbol: string, sessionDate: string): string[] {
  const co = companyName(symbol);
  return [
    `${symbol} ${co ?? ""} investor day guidance news ${sessionDate}`.replace(/\s+/g, " ").trim(),
    `${symbol} catalyst today ${sessionDate}`,
    co ? `${co} investor relations ${sessionDate}` : `${symbol} SEC filing ${sessionDate}`,
  ];
}

function hitMatchesAskedSymbol(symbol: string, title: string, snippet: string | null | undefined, url: string): boolean {
  const upper = `${title} ${snippet ?? ""}`.toUpperCase();
  const asked = symbol.toUpperCase();
  const company = companyName(asked);
  if (asked && upper.includes(asked)) return true;
  if (company && upper.includes(company.toUpperCase())) return true;
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (host === "sec.gov" || host.endsWith(".sec.gov")) return false;
    const compactHost = host.replace(/[^a-z0-9]/g, "");
    if (asked.length >= 2 && compactHost.includes(asked.toLowerCase())) return true;
    if (company) {
      const stem = company.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (stem.length >= 4 && compactHost.includes(stem)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

function normalizeHit(hit: BraveWebHit, symbol: string): CatalystRow {
  const title = hit.title?.trim() || "Search result";
  const matched = hitMatchesAskedSymbol(symbol, title, hit.snippet, hit.url);
  const trust = classifyIssuerOfficialSource(symbol, hit.url, { title, snippet: hit.snippet });
  const official = matched && trust.officialSource;
  return {
    eventType: inferEventTypeFromSearchEvidence(title, hit.snippet),
    eventDate: null,
    title,
    publishedAt: null,
    verificationState: official ? "provider_reported" : "web_search_unverified",
    sourceName: official ? "official_company_source" : "web_search",
    sourceUrl: hit.url,
    officialSource: official,
    evidenceOrigin: "fresh_web_search",
    attributionClass: official ? trust.attributionClass : matched ? "provider_associated" : "unverified",
    tickerSpecific: matched,
  };
}

function rebuildAnalysis(symbol: string, rows: CatalystRow[], asOfDate: string | null) {
  const scored = rows.map((row) => scoreCatalystRow(row, { symbol }));
  const primary = selectPrimaryFromScored(symbol, scored, { asOfDate });
  const verifiedPrimary = primary != null && rowQualifiesAsVerifiedPrimary(primary.row, primary.precedence);
  const historicalContextOnly = !verifiedPrimary && rows.some((row) =>
    isHistoricalCatalystDate(row.eventDate ?? row.publishedAt, asOfDate)
  );
  return {
    movementQuestion: true,
    verifiedPrimary,
    primaryCatalyst: primary && verifiedPrimary
      ? {
        title: primary.row.title,
        eventType: primary.row.eventType,
        eventDate: primary.row.eventDate,
        publishedAt: primary.row.publishedAt,
        source: primary.row.sourceName,
        sourceUrl: primary.row.sourceUrl ?? null,
        officialSource: primary.row.officialSource ?? false,
        primaryClass: primary.precedence.primaryClass,
        classRank: primary.precedence.classRank,
      }
      : null,
    explicitNoVerifiedCatalyst: !verifiedPrimary,
    retrievalAttempted: true,
    historicalContextOnly,
  };
}

export async function enrichAnalystIntelligenceWithFreshCatalystSearch(
  packet: AnalystPacket,
  options?: FreshCatalystEnrichOptions,
): Promise<AnalystPacket> {
  const now = options?.now ?? new Date();
  const sessionDate = catalystSessionDateFromQuestion(options?.userQuestion, now);
  const symbol = String(packet.symbol ?? "").trim().toUpperCase();
  const skipMode = catalystModeSkip(packet, symbol, sessionDate);
  if (skipMode === "not_current_catalyst_question" || !symbol) {
    console.log("[catalyst-pipeline]", JSON.stringify({
      skipped: true,
      reason: !symbol ? "missing_symbol" : skipMode,
      symbol,
      sessionDate,
    }));
    return packet;
  }

  const verified = packet.VERIFIED_FACTS as { catalystRows?: CatalystRow[] } | undefined;
  const internal = (verified?.catalystRows ?? []).map((r) => ({
    ...r,
    evidenceOrigin: "stocksist_catalyst" as const,
  }));

  const search = options?.searchFn ?? ((q, n) => runBraveWebSearch(q, n));
  const queries = skipMode === "search_only" ? [] : buildQueries(symbol, sessionDate);
  const hits: BraveWebHit[] = [];
  if (skipMode !== "search_only") {
    for (const q of queries) {
      const batch = await search(q, 4);
      hits.push(...batch);
      if (hits.length >= 10) break;
    }
  }

  const fromSearch = hits.map((h) => normalizeHit(h, symbol));
  const merged = mergeRowsDeterministic(internal, fromSearch);
  const priorAnalysis = packet.CURRENT_CATALYST_ANALYSIS as Record<string, unknown> | undefined;
  let analysis: Record<string, unknown> = skipMode === "search_only" && priorAnalysis
    ? { ...priorAnalysis }
    : {
      ...((priorAnalysis) ?? {}),
      ...rebuildAnalysis(symbol, merged, sessionDate),
    };

  const primaryRow = primaryRowFromSelection(symbol, merged, sessionDate);
  const authoritative = await enrichAuthoritativeCatalystFacts({
    primaryRow,
    supportingRows: merged,
    fetchContent: options?.fetchContent ?? fetchAuthoritativeContent,
  });

  if (primaryRow) {
    analysis = attachEvidenceFactsToAnalysis(analysis, authoritative);
  } else {
    analysis.catalystEvidenceFacts = [];
    analysis.verifiedVsInferredGuidance = CATALYST_VERIFIED_VS_INFERRED_GUIDANCE;
    analysis.authoritativeContentFetch = {
      attempted: authoritative.fetchAttempts.length > 0,
      urls: authoritative.contentFetchedUrls,
      errors: authoritative.fetchErrors,
      attempts: authoritative.fetchAttempts,
      deliveryStatus: authoritative.deliveryStatus,
    };
  }
  const succeeded = analysis.verifiedPrimary === true;

  const pipelineTrace = {
    ...buildSelectionTrace({
      symbol,
      searchQueries: queries,
      searchHitCount: hits.length,
      internalRowCount: internal.length,
      rows: merged,
      contentFetchedUrls: authoritative.contentFetchedUrls,
    }),
    authoritativeRecovery: {
      deliveryStatus: authoritative.deliveryStatus,
      factCount: authoritative.facts.length,
      attempts: authoritative.fetchAttempts.map((a) => ({
        url: a.url,
        httpStatus: a.httpStatus,
        outcome: a.outcome,
        factCount: a.factCount,
      })),
    },
  };
  console.log("[catalyst-pipeline]", JSON.stringify(pipelineTrace));

  const discovery = {
    attempted: true,
    succeeded,
    searchQueries: queries,
    source: hits.length > 0 ? "brave_web_search" as const : skipMode === "search_only" ? null : null,
    error: skipMode === "search_only" ? null : hits.length === 0 ? "no_hits" : null,
  };

  const model = (packet.MODEL_INTERPRETATION ?? {}) as Record<string, unknown>;
  return {
    ...packet,
    VERIFIED_FACTS: {
      ...(verified ?? {}),
      catalystRows: merged,
    },
    CURRENT_CATALYST_ANALYSIS: analysis,
    FRESH_CATALYST_DISCOVERY: discovery,
    MODEL_INTERPRETATION: {
      ...model,
      freshDiscoveryAttempted: true,
      freshDiscoverySucceeded: succeeded,
      catalystAnswerGuidance: succeeded
        ? "Fresh web search supplemented internal catalyst data. Lead with verified primary catalyst from ranked evidence."
        : analysis.historicalContextOnly === true
        ? "The only company events in this packet are older than the session and are historical context. "
          + "State that no confirmed current catalyst was found."
        : "Internal Stocksist catalyst data and fresh web search did not verify a company-specific primary catalyst. "
          + "State clearly that no confirmed company-specific catalyst was found in the available fresh sources.",
    },
  };
}