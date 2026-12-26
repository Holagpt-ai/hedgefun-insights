import type { CatalystEvent } from "@/types/catalyst";
import type { CalendarV4LegendCategory } from "@/config/calendar-v4";
import type { HomepageCalendarTab } from "@/config/homepage-v21";
import { catalystFeedCategoryForEvent } from "@/lib/catalyst/catalyst-filters";
import { isHighSignalCatalystEvent } from "@/lib/catalyst/catalyst-discovery-priority";
import type { CalendarV4Event, CalendarV4EventStatus, CalendarV4Impact } from "@/lib/calendar-v4/contract";
import type { EconomicCalendarRow } from "@/lib/calendar-v4/economic-types";
import {
  resolveCatalystCalendarStatus,
  resolveEconomicCalendarStatus,
} from "@/lib/calendar-v4/calendar-event-status";

function impactFromFacts(event: CatalystEvent): { impact: CalendarV4Impact; evidence: boolean } {
  const facts = event.facts ?? {};
  const raw = typeof facts.impact === "string" ? facts.impact.toLowerCase() : "";
  if (raw === "high" || raw === "medium" || raw === "low") {
    return { impact: raw, evidence: true };
  }
  if (isHighSignalCatalystEvent(event)) {
    return { impact: "high", evidence: true };
  }
  return { impact: "unknown", evidence: false };
}

function statusForCatalyst(event: CatalystEvent, _etToday: string): CalendarV4EventStatus {
  return resolveCatalystCalendarStatus(event);
}

function legendFromCatalyst(event: CatalystEvent): CalendarV4LegendCategory {
  if (event.event_type === "earnings") return "earnings";
  const category = catalystFeedCategoryForEvent(event);
  switch (category) {
    case "FDA_REGULATORY":
      return "fda_regulatory";
    case "LEGAL":
      return "legal";
    case "M_AND_A":
      return "motion_mna";
    case "SEC_FILING":
      return "sec_filing";
    case "CONTRACT_AWARD":
    case "PARTNERSHIP":
    case "PRESS_RELEASE":
      return "product";
    case "CORPORATE_ACTION":
      return "dividends";
    case "ANALYST_ACTION":
      return "sentiment";
    default:
      return "other";
  }
}

export function catalystToCalendarV4Event(
  event: CatalystEvent,
  etToday: string,
  retrievedAt: string | null,
): CalendarV4Event {
  const { impact, evidence } = impactFromFacts(event);
  const feedType: HomepageCalendarTab | "catalyst" =
    event.event_type === "earnings" ? "earnings" : "catalyst";
  return {
    eventId: event.id,
    dedupeKey: event.dedupe_key ?? null,
    securityId: typeof event.facts?.security_id === "string" ? event.facts.security_id : null,
    symbols: [event.symbol, ...(event.related_symbols ?? [])].filter(Boolean),
    companyName: event.company_name,
    feedType,
    legendCategory: legendFromCatalyst(event),
    title: event.title,
    description: event.description,
    eventDate: event.event_date,
    eventTime: event.event_time,
    publishedAt: event.published_at,
    status: statusForCatalyst(event, etToday),
    impact,
    hasImpactEvidence: evidence,
    source: event.source_name,
    sourceUrl: event.source_url,
    retrievedAt,
    provider: event.provider,
    aiSummaryId: typeof event.facts?.ai_summary_id === "string" ? event.facts.ai_summary_id : null,
  };
}

function economicImportanceToImpact(importance: string | null | undefined): CalendarV4Impact {
  const v = (importance ?? "").toLowerCase();
  if (v === "high" || v === "3") return "high";
  if (v === "medium" || v === "2") return "medium";
  if (v === "low" || v === "1") return "low";
  return "unknown";
}

export function economicToCalendarV4Event(row: EconomicCalendarRow, etToday: string): CalendarV4Event {
  const impact = economicImportanceToImpact(row.importance);
  const status = resolveEconomicCalendarStatus(row, etToday);
  return {
    eventId: row.id,
    dedupeKey: row.dedupe_key ?? null,
    securityId: null,
    symbols: [],
    companyName: null,
    feedType: "economic",
    legendCategory: "economic",
    title: row.event_name,
    description:
      row.description ??
      ([
        row.actual_value ? `Actual ${row.actual_value}${row.units ? ` ${row.units}` : ""}` : null,
        row.consensus_estimate ? `Consensus ${row.consensus_estimate}` : null,
        row.previous_value ? `Previous ${row.previous_value}` : null,
      ]
        .filter(Boolean)
        .join(" · ") ||
        null),
    eventDate: row.event_date,
    eventTime: row.event_time,
    publishedAt: row.actual_reported_at,
    status,
    impact,
    hasImpactEvidence: impact !== "unknown",
    source: row.source ?? "Macro calendar",
    sourceUrl: row.source_url,
    retrievedAt: row.fetched_at,
    provider: row.provider ?? "economic",
    aiSummaryId: null,
  };
}

export function dedupeCalendarEvents(events: CalendarV4Event[]): CalendarV4Event[] {
  const seen = new Set<string>();
  const out: CalendarV4Event[] = [];
  for (const e of events) {
    const key = e.dedupeKey ?? e.eventId;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

const SYNDICATION_WIRES = [
  ["globenewswire", /\bglobe[\s-]*newswire\b/i],
  ["businesswire", /\bbusiness[\s-]*wire\b/i],
  ["prnewswire", /\bpr[\s-]*newswire\b/i],
  ["accesswire", /\baccess[\s-]*wire\b/i],
  ["newsfile", /\bnewsfile\b/i],
] as const;

function syndicatedStoryKey(event: CalendarV4Event): string | undefined {
  if (event.feedType !== "catalyst" || event.legendCategory === "sec_filing" || !event.symbols[0]) {
    return undefined;
  }
  const wire = SYNDICATION_WIRES.find(([, pattern]) => pattern.test(event.source ?? ""));
  const headline = event.title.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  if (!wire || !headline) return undefined;
  return JSON.stringify([wire[0], event.eventDate, event.symbols[0].toUpperCase(), headline]);
}

/** Collapse wire copies before filtering or counting, while honoring links to either copy. */
export function dedupeSyndicatedCalendarStories(
  events: CalendarV4Event[],
  highlightedEventId: string | null,
): CalendarV4Event[] {
  const indexesByStory = new Map<string, number>();
  const result: CalendarV4Event[] = [];

  for (const event of events) {
    const key = syndicatedStoryKey(event);
    const index = key === undefined ? undefined : indexesByStory.get(key);
    if (index === undefined) {
      if (key !== undefined) indexesByStory.set(key, result.length);
      result.push(event);
      continue;
    }

    const existing = result[index];
    const preferred = event.eventId === highlightedEventId ||
      (existing.eventId !== highlightedEventId && !existing.sourceUrl && !!event.sourceUrl)
      ? event
      : existing;
    result[index] = {
      ...preferred,
      symbols: Array.from(new Set([...preferred.symbols, ...existing.symbols, ...event.symbols])),
    };
  }
  return result;
}
