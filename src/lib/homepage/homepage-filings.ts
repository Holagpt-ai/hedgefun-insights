import { supabase } from "@/integrations/supabase/client";
import { etTodayParts } from "@/lib/homepage/calendar-month";
import { selectHomepageFiling, selectHomepageFilings, type FilingRow, type HomepageFiling } from "./homepage-filing-selection";
import type { FilingCoverageStatus } from "@/lib/filings/filing-copy";

const WINDOW_DAYS = 7;
const DAYS_IN_FLIGHT = 3;
const PAGE_SIZE = 500;
const MAX_PAGES_PER_DAY = 4;

type RpcPage = { rows?: FilingRow[]; has_more?: boolean; total_count?: number };

const client = supabase as unknown as {
  rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: RpcPage | FilingCoverageStatus | null; error: unknown }>;
};

function shiftIsoDate(iso: string, deltaDays: number): string {
  const start = new Date(iso + "T12:00:00Z");
  start.setUTCDate(start.getUTCDate() + deltaDays);
  return start.toISOString().slice(0, 10);
}

async function fetchDayRows(day: string, stillNeeded = () => true): Promise<{ rows: FilingRow[]; partial: boolean }> {
  const rows: FilingRow[] = [];
  let partial = false;
  for (let page = 0; page < MAX_PAGES_PER_DAY && stillNeeded(); page++) {
    const { data, error } = await client.rpc("public_catalyst_calendar_range_v1", {
      p_from: day, p_to: day, p_limit: PAGE_SIZE, p_offset: page * PAGE_SIZE,
    });
    if (error) throw error;
    const pageRows = Array.isArray((data as RpcPage | null)?.rows) ? (data as RpcPage).rows! : [];
    rows.push(...pageRows);
    const hasMore = (data as RpcPage | null)?.has_more === true;
    if (!hasMore) return { rows, partial };
    partial = true;
  }
  return { rows, partial };
}

export async function fetchHomepageFilingCoverage(): Promise<FilingCoverageStatus> {
  const { data, error } = await client.rpc("public_sec_filing_coverage_v1", {});
  if (error || !data || typeof data !== "object") {
    return { verified: false, ingestionPaused: null, latestFilingDate: null };
  }
  const row = data as Record<string, unknown>;
  const latest = typeof row.latest_filing_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.latest_filing_date)
    ? row.latest_filing_date
    : null;
  return {
    verified: row.verified === true,
    ingestionPaused: typeof row.ingestion_paused === "boolean" ? row.ingestion_paused : null,
    latestFilingDate: latest,
  };
}

export async function fetchHomepageFilingRows(today = etTodayParts().iso) {
  const collected: FilingRow[] = [];
  let selected: HomepageFiling[] = [];
  let partial = false;
  let latestFilingDate: string | null = null;
  for (let offset = 0; offset < WINDOW_DAYS && selected.length < 6; offset += DAYS_IN_FLIGHT) {
    const days = Array.from({ length: Math.min(DAYS_IN_FLIGHT, WINDOW_DAYS - offset) },
      (_, index) => shiftIsoDate(today, -(offset + index)));
    // Fetch concurrently but consume in date order. Attach rejection handlers
    // immediately since an older day may finish after the card is full.
    let needed = true;
    const pages = days.map(day => fetchDayRows(day, () => needed).then(
      value => ({ status: "fulfilled" as const, value }),
      (reason: unknown) => ({ status: "rejected" as const, reason }),
    ));
    try {
      for (const pending of pages) {
        const page = await pending;
        if (page.status === "rejected") throw page.reason;
        partial ||= page.value.partial;
        collected.push(...page.value.rows);
        const newest = selectHomepageFilings(page.value.rows, 1)[0];
        latestFilingDate ??= newest?.date ?? null;
        selected = selectHomepageFilings(collected);
        if (selected.length >= 6) break;
      }
    } finally {
      needed = false;
    }
  }
  return { rows: selected, partial, date: today, latestFilingDate };
}

export async function fetchHomepageFilings() {
  const [{ latestFilingDate, ...result }, coverage] = await Promise.all([
    fetchHomepageFilingRows(),
    fetchHomepageFilingCoverage().catch(() => ({
      verified: false, ingestionPaused: null, latestFilingDate: null,
    })),
  ]);
  return {
    ...result,
    coverage: {
      ...coverage,
      latestFilingDate: coverage.latestFilingDate ?? latestFilingDate,
    } satisfies FilingCoverageStatus,
  };
}

export async function fetchPublicFilingById(id: string, date?: string | null): Promise<HomepageFiling | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const today = etTodayParts().iso;
  const days = date && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? [date]
    : Array.from({ length: WINDOW_DAYS }, (_, offset) => shiftIsoDate(today, -offset));
  for (const day of days) {
    const page = await fetchDayRows(day);
    const match = page.rows.find((row) => row.id === id);
    if (match) return selectHomepageFiling(match);
  }
  return null;
}

export function publicFilingQuery(id: string, date: string | null) {
  return {
    queryKey: ["public-filing-record", id, date] as const,
    queryFn: () => fetchPublicFilingById(id, date),
    staleTime: 5 * 60_000,
  };
}
