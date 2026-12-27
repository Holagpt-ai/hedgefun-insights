import { supabase } from "@/integrations/supabase/client";
import type { CatalystEvent } from "@/types/catalyst";
import { hydrateCatalystEvents } from "@/lib/catalyst/catalyst-event-verification";

export const PUBLIC_CATALYST_CALENDAR_RPC = "public_catalyst_calendar_range_v1";
export const PUBLIC_CATALYST_MAX_RANGE_DAYS = 62;
export const PUBLIC_CATALYST_PAGE_SIZE = 500;
export const PUBLIC_CATALYST_MAX_PAGES = 12;

export type PublicCatalystCalendarRow = {
  id: string;
  dedupe_key: string;
  symbol: string;
  company_name: string | null;
  event_type: string;
  event_date: string;
  event_time: string | null;
  time_of_day: string | null;
  title: string;
  description: string | null;
  source_name: string | null;
  source_url: string | null;
  provider: string;
  related_symbols: string[] | null;
  published_at: string | null;
  attribution_class: string | null;
  ticker_specific: boolean | null;
  event_status: string | null;
  impact_level: string | null;
  has_impact_evidence: boolean | null;
};

export type PublicCatalystFeedResult = {
  events: CatalystEvent[];
  totalCount: number;
  coverageIncomplete: boolean;
  catalystFetchedCount: number;
};

type RpcPage = {
  rows: PublicCatalystCalendarRow[];
  total_count: number;
  limit: number;
  offset: number;
  has_more: boolean;
  coverage_incomplete: boolean;
};

function assertYmd(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("invalid_date");
  }
}

export function assertPublicCatalystRange(from: string, to: string): void {
  assertYmd(from);
  assertYmd(to);
  if (from > to) throw new Error("inverted_range");
  const fromMs = Date.parse(`${from}T12:00:00Z`);
  const toMs = Date.parse(`${to}T12:00:00Z`);
  const days = Math.round((toMs - fromMs) / 86_400_000) + 1;
  if (days > PUBLIC_CATALYST_MAX_RANGE_DAYS) throw new Error("range_too_large");
}

function rowToCatalystEvent(row: PublicCatalystCalendarRow): CatalystEvent {
  const facts: Record<string, unknown> = {};
  if (row.attribution_class) facts.attribution_class = row.attribution_class;
  if (row.ticker_specific !== null) facts.ticker_specific = row.ticker_specific;
  if (row.impact_level) facts.impact = row.impact_level;
  if (row.event_status === "cancelled") facts.status = "cancelled";
  if (row.event_status === "reported") facts.earnings_disposition = "results_reported";
  if (row.event_status === "scheduled") facts.earnings_disposition = "schedule_announced";
  if (row.has_impact_evidence) facts.impact_score = 1;

  return {
    id: row.id,
    dedupe_key: row.dedupe_key,
    symbol: row.symbol,
    company_name: row.company_name,
    event_type: row.event_type as CatalystEvent["event_type"],
    verification_state: "provider_reported",
    event_date: row.event_date,
    event_time: row.event_time,
    time_of_day: row.time_of_day as CatalystEvent["time_of_day"],
    title: row.title,
    description: row.description,
    source_name: row.source_name,
    source_url: row.source_url,
    provider: row.provider,
    related_symbols: row.related_symbols ?? [],
    facts,
    published_at: row.published_at,
    attribution_class: row.attribution_class as CatalystEvent["attribution_class"],
    ticker_specific: row.ticker_specific ?? undefined,
  } as CatalystEvent;
}

async function fetchPublicCatalystPage(
  from: string,
  to: string,
  limit: number,
  offset: number,
  signal?: AbortSignal,
): Promise<RpcPage> {
  const request = (supabase as unknown as {
    rpc: (
      fn: string,
      args: { p_from: string; p_to: string; p_limit: number; p_offset: number },
    ) => PromiseLike<{ data: unknown; error: { message: string } | null }> & {
      abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: { message: string } | null }>;
    };
  }).rpc(PUBLIC_CATALYST_CALENDAR_RPC, {
    p_from: from,
    p_to: to,
    p_limit: limit,
    p_offset: offset,
  });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw new Error(error.message);
  return (data ?? {
    rows: [],
    total_count: 0,
    has_more: false,
    coverage_incomplete: false,
  }) as RpcPage;
}

const CALENDAR_PAGES_IN_FLIGHT = 6;

async function fetchStableCalendarRange(
  readPage: (offset: number) => Promise<RpcPage>,
): Promise<PublicCatalystCalendarRow[] | null> {
  const first = await readPage(0);
  const total = first.total_count;
  if (!Number.isSafeInteger(total) || total < 0) return null;

  const rowsById = new Map<string, PublicCatalystCalendarRow>();
  function append(page: RpcPage, offset: number): boolean {
    const expected = Math.min(PUBLIC_CATALYST_PAGE_SIZE, total - offset);
    if (
      page.total_count !== total ||
      !Array.isArray(page.rows) ||
      page.rows.length !== expected ||
      page.has_more !== (offset + expected < total)
    ) return false;
    for (const row of page.rows) rowsById.set(row.id, row);
    return rowsById.size === offset + expected;
  }

  if (!append(first, 0)) return null;
  const waveSize = CALENDAR_PAGES_IN_FLIGHT * PUBLIC_CATALYST_PAGE_SIZE;
  for (let start = PUBLIC_CATALYST_PAGE_SIZE; start < total; start += waveSize) {
    const count = Math.min(CALENDAR_PAGES_IN_FLIGHT, Math.ceil((total - start) / PUBLIC_CATALYST_PAGE_SIZE));
    const offsets = Array.from({ length: count }, (_, index) => start + index * PUBLIC_CATALYST_PAGE_SIZE);
    const pages = await Promise.all(offsets.map(readPage));
    // Promise.all keeps offset order even when later requests finish first.
    if (!pages.every((page, index) => append(page, offsets[index]))) return null;
  }

  return Array.from(rowsById.values());
}

/** Public-safe catalyst feed with bounded pages. Calendar requests the complete range. */
export async function fetchPublicCatalystCalendarRange(
  from: string,
  to: string,
  options: { complete?: boolean; signal?: AbortSignal } = {},
): Promise<PublicCatalystFeedResult> {
  assertPublicCatalystRange(from, to);
  const readPage = (offset: number) => {
    options.signal?.throwIfAborted();
    return fetchPublicCatalystPage(from, to, PUBLIC_CATALYST_PAGE_SIZE, offset, options.signal);
  };
  if (options.complete) {
    const rows = await fetchStableCalendarRange(readPage);
    if (rows) {
      return {
        events: hydrateCatalystEvents(rows.map(rowToCatalystEvent)),
        totalCount: rows.length,
        coverageIncomplete: false,
        catalystFetchedCount: rows.length,
      };
    }
    // Offset boundaries may move while the feed changes. Restart sequentially
    // so the normal incomplete-coverage and selected-day recovery paths apply.
  }

  const rowsById = new Map<string, PublicCatalystCalendarRow>();
  const maxPages = options.complete ? Infinity : PUBLIC_CATALYST_MAX_PAGES;
  let offset = 0;
  let totalCount = 0;
  let hasMore = false;

  for (let page = 0; page < maxPages; page += 1) {
    const result = await readPage(offset);
    const rows = Array.isArray(result.rows) ? result.rows : [];
    const priorCount = rowsById.size;
    for (const row of rows) rowsById.set(row.id, row);
    totalCount = Number(result.total_count ?? rowsById.size);
    hasMore = result.has_more;
    if (!hasMore || rows.length < PUBLIC_CATALYST_PAGE_SIZE || rowsById.size === priorCount) break;
    offset += rows.length;
  }

  return {
    events: hydrateCatalystEvents(Array.from(rowsById.values(), rowToCatalystEvent)),
    totalCount,
    coverageIncomplete: hasMore || totalCount > rowsById.size,
    catalystFetchedCount: rowsById.size,
  };
}
