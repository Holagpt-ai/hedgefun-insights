import type { EconomicEventUpsertRow } from "./finnhub-economic-calendar.ts";
import { ECONOMIC_FETCH_TIMEOUT_MS } from "./finnhub-economic-calendar.ts";

/** Retired single-page URL — production observed HTTP 404 (Nov 2026). */
export const BLS_LEGACY_SCHEDULE_URL = "https://www.bls.gov/schedule/news_release/current_year.htm";

const BLS_SCHEDULE_BASE = "https://www.bls.gov/schedule";
const FED_NEWSEVENTS_BASE = "https://www.federalreserve.gov/newsevents";

/** BLS and Fed use independent budgets so a slow BLS month fetch cannot starve Fed. */
export const US_GOV_BLS_FETCH_TIMEOUT_MS = Math.min(12_000, Math.floor(ECONOMIC_FETCH_TIMEOUT_MS * 0.5));
export const US_GOV_FED_FETCH_TIMEOUT_MS = Math.min(12_000, Math.floor(ECONOMIC_FETCH_TIMEOUT_MS * 0.5));

const BLS_MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
] as const;

const BLS_TRACKED_RELEASES = new Map<string, string>([
  ["employment situation", "Employment Situation"],
  ["consumer price index", "Consumer Price Index"],
  ["producer price index", "Producer Price Index"],
  ["import and export price indexes", "Import and Export Price Indexes"],
  ["job openings and labor turnover", "Job Openings and Labor Turnover Survey"],
  ["real earnings", "Real Earnings"],
]);

const FED_MONTH_SLUGS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
] as const;

export type UsGovernmentIngestResult = {
  rows: EconomicEventUpsertRow[];
  sourcesSucceeded: string[];
  sourcesFailed: string[];
  errors: string[];
  partialCoverage: boolean;
  allSourcesFailed: boolean;
  pendingFedMonths?: string[];
};

export function summarizeUsGovernmentSyncOutcome(gov: UsGovernmentIngestResult): {
  ok: boolean;
  partialCoverage: boolean;
  shouldPersistSuccessMetadata: boolean;
} {
  const ok = !gov.allSourcesFailed;
  return {
    ok,
    partialCoverage: gov.partialCoverage,
    shouldPersistSuccessMetadata: gov.sourcesSucceeded.length > 0,
  };
}

function isYmd(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function inWindow(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

function normalizeBlsReleaseTitle(raw: string): string | null {
  const key = raw.toLowerCase().replace(/\s+/g, " ").trim();
  for (const [needle, canonical] of BLS_TRACKED_RELEASES) {
    if (key.includes(needle)) return canonical;
  }
  return null;
}

/** Official monthly list schedule page (Date | Time | Release tables, Eastern Time). */
export function buildBlsMonthlyScheduleListUrl(year: number, month: number): string {
  const mm = String(month).padStart(2, "0");
  return `${BLS_SCHEDULE_BASE}/${year}/${mm}_sched_list.htm`;
}

export type BlsSchedulePageResult = {
  url: string;
  status: number;
  html?: string;
  fetchError?: string;
};

/** Akamai bot block page (may appear with HTTP 200 from some clients). */
export function isBlsAccessDeniedHtml(html: string): boolean {
  return /Access Denied/i.test(html) && /Automated retrieval programs/i.test(html);
}

/** True when HTML matches official BLS schedule list or release-list pages (qualifying releases optional). */
export function isRecognizableBlsScheduleHtml(html: string): boolean {
  if (!html.trim() || isBlsAccessDeniedHtml(html)) return false;
  const lower = html.toLowerCase();
  const hasTitle =
    lower.includes("schedule of selected releases") ||
    lower.includes("schedule of releases for the") ||
    (lower.includes("bls.gov") && lower.includes("/schedule/"));
  if (!hasTitle) return false;

  return (
    /<table[^>]*class="release-list"/i.test(html) ||
    /NOTE:\s*All times on calendar are Eastern Time/i.test(html) ||
    /<th[^>]*>\s*Release Date\s*<\/th>/i.test(html) ||
    (/<td[^>]*>\s*(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),/i.test(html) &&
      /<td[^>]*>\s*[^<]*\d{1,2}:\d{2}\s*(?:AM|PM)/i.test(html))
  );
}

export type UsGovernmentSourceIngest = {
  rows: EconomicEventUpsertRow[];
  errors: string[];
  succeeded: boolean;
  pendingFedMonths?: string[];
};

/** Merge BLS monthly schedule HTTP results — success only when at least one month yields verified schedule coverage. */
export function ingestBlsSchedulePages(
  pages: BlsSchedulePageResult[],
  from: string,
  to: string,
): UsGovernmentSourceIngest {
  const errors: string[] = [];
  const rows: EconomicEventUpsertRow[] = [];
  let anyValidMonth = false;

  for (const page of pages) {
    if (page.fetchError) {
      errors.push(`bls_fetch_rejected:${page.url}:${page.fetchError}`);
      continue;
    }
    if (page.status !== 200) {
      errors.push(`bls_http_${page.status}:${page.url}`);
      continue;
    }
    const html = page.html ?? "";
    if (!html.trim()) {
      errors.push(`bls_empty_body:${page.url}`);
      continue;
    }
    if (isBlsAccessDeniedHtml(html)) {
      errors.push(`bls_access_denied:${page.url}`);
      continue;
    }
    if (!isRecognizableBlsScheduleHtml(html)) {
      errors.push(`bls_unrecognized_body:${page.url}`);
      continue;
    }

    const tracked = parseBlsReleaseScheduleHtml(html, from, to, page.url);
    const dataRowsInWindow = countBlsSchedListDataRowsInWindow(html, from, to);
    const monthOk = evaluateBlsMonthCoverage(html, from, to, tracked, dataRowsInWindow, page.url, errors);
    if (!monthOk) continue;

    anyValidMonth = true;
    rows.push(...tracked);
  }

  return { rows, errors, succeeded: anyValidMonth };
}

export function evaluateBlsMonthCoverage(
  html: string,
  from: string,
  to: string,
  tracked: EconomicEventUpsertRow[],
  dataRowsInWindow: number,
  url: string,
  errors: string[],
): boolean {
  void from;
  void to;
  if (tracked.length > 0) return true;
  if (dataRowsInWindow === 0) return true;
  if (htmlIndicatesMacroReleasesInWindow(html)) {
    errors.push(`bls_parse_zero_tracked:${url}`);
    return false;
  }
  return true;
}

export type FedMonthlyPageResult = {
  url: string;
  year: number;
  month: number;
  status: number;
  html?: string;
  fetchError?: string;
};

/** Merge Federal Reserve monthly calendar fetches — per-page failures do not block other months. */
function easternMonthKey(asOf: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "numeric",
  }).formatToParts(asOf);
  return Number(parts.find((p) => p.type === "year")?.value) * 100 +
    Number(parts.find((p) => p.type === "month")?.value);
}

export function ingestFedMonthlyPages(
  pages: FedMonthlyPageResult[],
  from: string,
  to: string,
  asOf = new Date(),
): UsGovernmentSourceIngest {
  const errors: string[] = [];
  const rows: EconomicEventUpsertRow[] = [];
  let anyOk = false;
  const current = easternMonthKey(asOf);
  const pending: FedMonthlyPageResult[] = [];
  let currentCalendarVerified = false;

  for (const page of pages) {
    if (page.fetchError) {
      errors.push(`fed_fetch_rejected:${page.url}:${page.fetchError}`);
      continue;
    }
    const monthKey = page.year * 100 + page.month;
    if (page.status === 404 && monthKey > current) {
      pending.push(page);
      continue;
    }
    if (page.status !== 200) {
      errors.push(`fed_http_${page.status}:${page.url}`);
      continue;
    }
    const html = page.html ?? "";
    if (!html.trim()) {
      errors.push(`fed_empty_body:${page.url}`);
      continue;
    }
    if (monthKey === current) {
      const identity = fedMonthlyPageYearMonth(html);
      currentCalendarVerified ||= identity?.year === page.year && identity.month === page.month;
    }
    anyOk = true;
    rows.push(...parseFedMonthlyNewsEventsHtml(html, from, to, page.year, page.month));
  }

  // ISS-070: a future 404 alone cannot prove the Fed is reachable.
  // Retain the original failure unless the current ET calendar was identified.
  if (currentCalendarVerified && pending.length) {
    return { rows, errors, succeeded: anyOk, pendingFedMonths: pending.map((page) => page.url) };
  }
  for (const page of pending) errors.push(`fed_http_404:${page.url}`);
  return { rows, errors, succeeded: anyOk };
}

export function assembleUsGovernmentIngestResult(
  bls: UsGovernmentSourceIngest,
  fed: UsGovernmentSourceIngest,
  from: string,
  to: string,
): UsGovernmentIngestResult {
  void from;
  void to;
  const sourcesSucceeded: string[] = [];
  const sourcesFailed: string[] = [];
  const errors = [...bls.errors, ...fed.errors];
  const rows = [...bls.rows, ...fed.rows];

  if (bls.succeeded) {
    sourcesSucceeded.push("bls_schedule");
  } else {
    sourcesFailed.push("bls_schedule");
  }
  if (fed.succeeded) {
    sourcesSucceeded.push("federal_reserve_fomc");
  } else {
    sourcesFailed.push("federal_reserve_fomc");
  }

  const result = finalizeIngestResult(rows, sourcesSucceeded, sourcesFailed, errors);
  if (fed.pendingFedMonths?.length) {
    if (bls.succeeded) result.pendingFedMonths = fed.pendingFedMonths;
    else result.errors.push(...fed.pendingFedMonths.map((url) => `fed_http_404:${url}`));
  }
  return result;
}

export function stripBlsHtmlToText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parse BLS calendar dates such as `Tuesday, November 03, 2026` without local timezone drift. */
export function parseBlsReleaseDate(raw: string): string | null {
  const cleaned = stripBlsHtmlToText(raw).replace(/\./g, "").replace(/\s+/g, " ").trim();
  const withoutWeekday = cleaned.replace(
    /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s*/i,
    "",
  ).trim();

  const longMatch = withoutWeekday.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
  if (longMatch) {
    const monthIdx = BLS_MONTH_NAMES.indexOf(longMatch[1].toLowerCase() as (typeof BLS_MONTH_NAMES)[number]);
    const year = Number(longMatch[3]);
    const day = Number(longMatch[2]);
    if (monthIdx >= 0 && Number.isFinite(year) && day >= 1 && day <= 31) {
      const event_date = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return isYmd(event_date) ? event_date : null;
    }
  }

  const parsed = Date.parse(withoutWeekday);
  if (Number.isNaN(parsed)) return null;
  const event_date = new Date(parsed).toISOString().slice(0, 10);
  return isYmd(event_date) ? event_date : null;
}

/** Count sched-list table rows with parseable dates in window (tracked status irrelevant). */
export function countBlsSchedListDataRowsInWindow(html: string, from: string, to: string): number {
  let count = 0;
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRe.exec(html)) !== null) {
    const rowHtml = trMatch[1] ?? "";
    if (/<th/i.test(rowHtml)) continue;
    const cells = extractBlsTableCells(rowHtml);
    if (cells.length < 3) continue;
    const event_date = parseBlsReleaseDate(cells[0]);
    const release = cells[2];
    if (!event_date || !inWindow(event_date, from, to) || !release) continue;
    count += 1;
  }
  return count;
}

function htmlIndicatesMacroReleasesInWindow(html: string): boolean {
  const lower = html.toLowerCase();
  for (const needle of BLS_TRACKED_RELEASES.keys()) {
    if (lower.includes(needle)) return true;
  }
  return false;
}

function extractBlsTableCells(rowHtml: string): string[] {
  return [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) =>
    stripBlsHtmlToText(c[1] ?? "")
  );
}

function parseBlsReleaseTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const min = m[2];
  const pm = m[3].toUpperCase() === "PM";
  if (pm && hour !== 12) hour += 12;
  if (!pm && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${min}:00`;
}

function parseFedClockTime(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const min = m[2];
  const pm = m[3].replace(/\./g, "").toLowerCase().startsWith("p");
  if (pm && hour !== 12) hour += 12;
  if (!pm && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${min}:00`;
}

/** Parse BLS `release-list` tables — row-scoped names and dates only (no estimates). */
export function parseBlsReleaseScheduleHtml(
  html: string,
  from: string,
  to: string,
  sourceUrl?: string,
): EconomicEventUpsertRow[] {
  const rows: EconomicEventUpsertRow[] = [];
  const seen = new Set<string>();
  const attributionUrl = sourceUrl ?? `${BLS_SCHEDULE_BASE}/news_release/bls.ics`;

  const tableRe = /<h2>\s*Schedule of Releases for the ([^<]+)<\/h2>[\s\S]*?<table class="release-list">([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;
  while ((tableMatch = tableRe.exec(html)) !== null) {
    const releaseName = normalizeBlsReleaseTitle(tableMatch[1] ?? "");
    if (!releaseName) continue;
    const tableBody = tableMatch[2] ?? "";
    const rowRe = /<tr[^>]*>[\s\S]*?<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRe.exec(tableBody)) !== null) {
      const rowHtml = rowMatch[0];
      if (/<th/i.test(rowHtml)) continue;
      const cells = extractBlsTableCells(rowHtml);
      if (cells.length < 2) continue;
      const event_date = parseBlsReleaseDate(cells[1]);
      if (!event_date || !inWindow(event_date, from, to)) continue;
      const event_time = cells.length >= 3 ? parseBlsReleaseTime(cells[2]) : null;
      const dedupe_key = `US|${releaseName.toLowerCase()}|${event_date}|`;
      if (seen.has(dedupe_key)) continue;
      seen.add(dedupe_key);
      rows.push({
        dedupe_key,
        event_name: releaseName,
        country: "US",
        event_date,
        event_time,
        importance: releaseName.includes("Employment") || releaseName.includes("Consumer Price") ? "high" : "medium",
        actual_value: null,
        consensus_estimate: null,
        previous_value: null,
        units: null,
        source: "U.S. Bureau of Labor Statistics",
        source_url: attributionUrl,
        provider: "us_government",
        description: "Scheduled release date from BLS public news release calendar.",
        actual_reported_at: null,
      });
    }
  }

  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRe.exec(html)) !== null) {
    const rowHtml = trMatch[1] ?? "";
    if (/<th/i.test(rowHtml)) continue;
    const cells = extractBlsTableCells(rowHtml);
    if (cells.length < 3) continue;
    const event_date = parseBlsReleaseDate(cells[0]);
    const event_time = parseBlsReleaseTime(cells[1]);
    const releaseCell = cells[2];
    const releaseName = normalizeBlsReleaseTitle(releaseCell);
    if (!releaseName || !event_date || !inWindow(event_date, from, to)) continue;
    const dedupe_key = `US|${releaseName.toLowerCase()}|${event_date}|`;
    if (seen.has(dedupe_key)) continue;
    seen.add(dedupe_key);
    rows.push({
      dedupe_key,
      event_name: releaseName,
      country: "US",
      event_date,
      event_time,
      importance: releaseName.includes("Employment") || releaseName.includes("Consumer Price") ? "high" : "medium",
      actual_value: null,
      consensus_estimate: null,
      previous_value: null,
      units: null,
      source: "U.S. Bureau of Labor Statistics",
      source_url: attributionUrl,
      provider: "us_government",
      description: "Scheduled release date from BLS public news release calendar.",
      actual_reported_at: null,
    });
  }

  return rows;
}

function fedMonthlyPageYearMonth(html: string): { year: number; month: number } | null {
  const og = html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1]?.trim();
  if (og) {
    const m = og.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (m) {
      const idx = FED_MONTH_SLUGS.findIndex((s) => s === m[1].toLowerCase());
      const year = Number(m[2]);
      if (idx >= 0 && Number.isFinite(year)) return { year, month: idx + 1 };
    }
  }
  const title = html.match(/<title>[^<]*Calendar:\s*([A-Za-z]+)\s+(\d{4})/i);
  if (title) {
    const idx = FED_MONTH_SLUGS.findIndex((s) => s === title[1].toLowerCase());
    const year = Number(title[2]);
    if (idx >= 0 && Number.isFinite(year)) return { year, month: idx + 1 };
  }
  return null;
}

/** Parse Federal Reserve monthly newsevents calendar for FOMC statement release (announcement day/time). */
export function parseFedMonthlyNewsEventsHtml(
  html: string,
  from: string,
  to: string,
  pageYear?: number,
  pageMonth?: number,
): EconomicEventUpsertRow[] {
  const scoped = fedMonthlyPageYearMonth(html);
  const year = pageYear ?? scoped?.year;
  const month = pageMonth ?? scoped?.month;
  if (!year || !month) return [];

  const sectionStart = html.search(/<h4[^>]*>\s*FOMC Meetings\s*<\/h4>/i);
  if (sectionStart < 0) return [];
  const rest = html.slice(sectionStart);
  const sectionEnd = rest.search(/<div class="row cal-nojs__rowTitle">/i);
  const section = sectionEnd > 0 ? rest.slice(0, sectionEnd) : rest.slice(0, 12000);

  const rows: EconomicEventUpsertRow[] = [];
  const seen = new Set<string>();
  const panels = section.split(/<div class="panel/i).slice(1);

  for (const panel of panels) {
    const timeRaw = panel.match(/col-xs-2[^>]*>\s*<p>([^<]+)<\/p>/i)?.[1]?.trim();
    const releaseDayRaw = panel.match(/col-xs-3[^>]*>\s*<p>(\d{1,2})<\/p>/i)?.[1]?.trim();
    const titleCol = panel.match(/col-xs-7[^>]*>([\s\S]*?)<\/div>\s*<div class="col-xs-3">/i)?.[1] ?? "";
    if (!/>\s*FOMC Meeting\s*</i.test(titleCol) && !/<p>\s*FOMC Meeting\s*<\/p>/i.test(titleCol)) {
      continue;
    }
    if (/FOMC Minutes/i.test(titleCol)) continue;
    if (!timeRaw || !releaseDayRaw) continue;
    const event_time = parseFedClockTime(timeRaw);
    if (!event_time) continue;
    const day = String(releaseDayRaw).padStart(2, "0");
    const monthStr = String(month).padStart(2, "0");
    const event_date = `${year}-${monthStr}-${day}`;
    if (!isYmd(event_date) || !inWindow(event_date, from, to)) continue;
    const dedupe_key = `US|fomc statement|${event_date}|`;
    if (seen.has(dedupe_key)) continue;
    seen.add(dedupe_key);
    const sourceUrl = `${FED_NEWSEVENTS_BASE}/${year}-${FED_MONTH_SLUGS[month - 1]}.htm`;
    rows.push({
      dedupe_key,
      event_name: "FOMC Statement",
      country: "US",
      event_date,
      event_time,
      importance: "high",
      actual_value: null,
      consensus_estimate: null,
      previous_value: null,
      units: null,
      source: "Board of Governors of the Federal Reserve System",
      source_url: sourceUrl,
      provider: "us_government",
      description: "FOMC policy statement release from Federal Reserve monthly events calendar.",
      actual_reported_at: null,
    });
  }

  return rows;
}

function monthsOverlappingWindow(from: string, to: string): { year: number; month: number; slug: string }[] {
  const start = new Date(`${from}T12:00:00Z`);
  const end = new Date(`${to}T12:00:00Z`);
  const out: { year: number; month: number; slug: string }[] = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endCursor = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  while (cursor <= endCursor) {
    const month = cursor.getUTCMonth();
    out.push({ year: cursor.getUTCFullYear(), month: month + 1, slug: FED_MONTH_SLUGS[month] });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return out;
}

function finalizeIngestResult(
  rows: EconomicEventUpsertRow[],
  sourcesSucceeded: string[],
  sourcesFailed: string[],
  errors: string[],
): UsGovernmentIngestResult {
  const byKey = new Map<string, EconomicEventUpsertRow>();
  for (const row of rows) byKey.set(row.dedupe_key, row);
  const allSourcesFailed = sourcesSucceeded.length === 0;
  const partialCoverage = sourcesSucceeded.length > 0 && sourcesFailed.length > 0;
  return {
    rows: [...byKey.values()],
    sourcesSucceeded,
    sourcesFailed,
    errors,
    partialCoverage,
    allSourcesFailed,
  };
}

async function fetchBlsSchedulePagesForWindow(
  months: { year: number; month: number }[],
  headers: Record<string, string>,
): Promise<BlsSchedulePageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), US_GOV_BLS_FETCH_TIMEOUT_MS);
  try {
    return await Promise.all(
      months.map(async ({ year, month }) => {
        const url = buildBlsMonthlyScheduleListUrl(year, month);
        try {
          const res = await fetch(url, { signal: controller.signal, headers });
          const html = res.ok ? await res.text() : undefined;
          return { url, status: res.status, html };
        } catch (e) {
          const msg = e instanceof Error ? e.message : "fetch_failed";
          return { url, status: 0, fetchError: msg };
        }
      }),
    );
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFedSchedulePagesForWindow(
  months: { year: number; month: number; slug: string }[],
  headers: Record<string, string>,
): Promise<FedMonthlyPageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), US_GOV_FED_FETCH_TIMEOUT_MS);
  try {
    return await Promise.all(
      months.map(async ({ year, month, slug }) => {
        const url = `${FED_NEWSEVENTS_BASE}/${year}-${slug}.htm`;
        try {
          const res = await fetch(url, { signal: controller.signal, headers });
          const html = res.ok ? await res.text() : undefined;
          return { url, year, month, status: res.status, html };
        } catch (e) {
          const msg = e instanceof Error ? e.message : "fetch_failed";
          return { url, year, month, status: 0, fetchError: msg };
        }
      }),
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchUsGovernmentEconomicReleases(
  from: string,
  to: string,
): Promise<UsGovernmentIngestResult> {
  const headers = { "User-Agent": "StocksistEconomicSync/1.0 (calendar-v4; contact=stocksist.com)" };
  const months = monthsOverlappingWindow(from, to);

  const [blsFetches, fedFetches] = await Promise.all([
    fetchBlsSchedulePagesForWindow(months, headers),
    fetchFedSchedulePagesForWindow(months, headers),
  ]);

  const bls = ingestBlsSchedulePages(blsFetches, from, to);
  const fed = ingestFedMonthlyPages(fedFetches, from, to);
  return assembleUsGovernmentIngestResult(bls, fed, from, to);
}

/** @deprecated Use parseFedMonthlyNewsEventsHtml — kept for regression comparison only. */
export function parseFedFomcCalendarHtml(html: string, from: string, to: string, year: number): EconomicEventUpsertRow[] {
  void html;
  void from;
  void to;
  void year;
  return [];
}