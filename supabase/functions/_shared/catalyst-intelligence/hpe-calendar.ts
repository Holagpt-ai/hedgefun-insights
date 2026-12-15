import { extractExplicitScheduledDates } from "./announcement-dates.ts";
import { parseRssOrAtom, type ParsedFeedItem } from "./feeds.ts";
import { SourceFetchError } from "./source-fetch.ts";
import type { SourceRecord } from "./types.ts";

export function validateHpeFeed(source: SourceRecord): boolean {
  if (source.sourceKey !== "hpe-news-calendar") return false;
  if (!source.enabled || source.sourceType !== "COMPANY_EVENTS" || source.ticker !== "HPE" ||
    source.url !== "https://investors.hpe.com/rss/news" || source.hostname !== "investors.hpe.com" ||
    source.feedFormat !== "rss" || source.authorityKey !== "hpe" || source.cik ||
    source.evidenceTier !== "TIER_1_PRIMARY") {
    throw new SourceFetchError("invalid_calendar_source", null, false);
  }
  return true;
}

function eventDate(title: string, summary: string): string | null {
  // Require the issuer as subject and an explicit schedule. Never use the
  // article timestamp, a reported quarter end or an inferred current year.
  if (!/^(?:HPE|Hewlett Packard Enterprise)\s+(?:will |to |announces? (?:the )?date)/i.test(title)) return null;
  if (!/\b(?:earnings|conference|webcast|financial results|investor day)\b/i.test(title)) return null;
  const text = (title + " " + summary).replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ");
  if (/\b(?:postponed|rescheduled|cancelled|canceled|correction)\b/i.test(text)) return null;
  const dates = new Set<string>();
  for (const match of text.matchAll(/\b(?:on|scheduled for|set for|date for)\s+(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+)?([A-Za-z]{3,9}\.?\s+\d{1,2},\s*\d{4})\b/gi)) {
    const date = extractExplicitScheduledDates(match[1], null).scheduledDate;
    if (date) dates.add(date);
  }
  return dates.size === 1 ? [...dates][0] : null;
}

export function hpeCalendarItems(body: string, now: Date): ParsedFeedItem[] {
  if (!/<rss[\s>]/i.test(body) || !/<channel[\s>]/i.test(body) || !/<\/rss>/i.test(body)) {
    throw new SourceFetchError("invalid_calendar_feed", 200, false);
  }
  const out: ParsedFeedItem[] = [];
  const seen = new Set<string>();
  for (const item of parseRssOrAtom(body)) {
    if (!item.title || !item.url || !item.publishedAt || Date.parse(item.publishedAt) > now.getTime()) continue;
    const link = new URL(item.url);
    if (link.username || link.password || link.port || !["investors.hpe.com", "www.hpe.com", "hpe.com"].includes(link.hostname)) continue;
    const scheduledDate = eventDate(item.title, item.summary ?? "");
    if (!scheduledDate || scheduledDate < item.publishedAt.slice(0, 10) || scheduledDate < now.toISOString().slice(0, 10)) continue;
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    out.push({ ...item, scheduledDate, metadata: { schedule_source: "hpe_issuer_release" } });
  }
  return out;
}
