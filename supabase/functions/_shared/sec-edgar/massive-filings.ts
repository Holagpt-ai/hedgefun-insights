import { SEC_INCLUDED_FORMS, type SecFeedEntry } from "./ingest.ts";

const endpoint = new URL("https://api.massive.com/stocks/filings/vX/index");
const pageLimit = 10;
const runTimeoutMs = 25_000;

type Failure = {
  ok: false;
  error: "MASSIVE_KEY_MISSING" | "INVALID_FILING_DATE" | "MASSIVE_REQUEST_FAILED" |
    "MASSIVE_HTTP_ERROR" | "MASSIVE_INVALID_RESPONSE" | "MASSIVE_INVALID_CURSOR" |
    "MASSIVE_PAGE_BUDGET_EXHAUSTED";
  pages: number;
  upstreamStatus?: number;
};
type Result = Failure | {
  ok: true;
  pages: number;
  rawRows: number;
  duplicates: number;
  entries: SecFeedEntry[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

export function isMassiveFilingDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeRow(raw: unknown, day: string): SecFeedEntry | null {
  const row = asRecord(raw);
  if (!row || row.filing_date !== day ||
      typeof row.accession_number !== "string" || !/^\d{10}-\d{2}-\d{6}$/.test(row.accession_number) ||
      typeof row.cik !== "string" || !/^\d{1,10}$/.test(row.cik) || /^0+$/.test(row.cik) ||
      typeof row.form_type !== "string" || !row.form_type.trim() ||
      typeof row.issuer_name !== "string" || !row.issuer_name.trim() ||
      typeof row.filing_url !== "string") return null;

  let source: URL;
  try {
    source = new URL(row.filing_url);
  } catch {
    return null;
  }
  if (source.origin !== "https://www.sec.gov" || !source.pathname.startsWith("/Archives/edgar/data/") ||
      source.username || source.password || source.search || source.hash) return null;

  return {
    accession_number: row.accession_number,
    cik: row.cik.padStart(10, "0"),
    company_name: row.issuer_name.trim(),
    form_type: row.form_type.trim().toUpperCase(),
    filing_date: day,
    filing_url: source.href,
    accepted_at: null,
    primary_document: null,
    sec_items: null,
  };
}

function normalizeCursor(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.origin !== endpoint.origin || url.pathname !== endpoint.pathname ||
        url.username || url.password || url.hash || !url.searchParams.get("cursor") ||
        url.searchParams.has("apiKey")) return null;
    return url;
  } catch {
    return null;
  }
}

/** One complete filing-date snapshot. No Atom ordering, watermark, writes, or caller-visible credentials. */
export async function fetchMassiveFilingDay(
  day: string,
  apiKey: string | undefined,
  fetchFn: typeof fetch = fetch,
): Promise<Result> {
  if (!apiKey?.trim()) return { ok: false, error: "MASSIVE_KEY_MISSING", pages: 0 };
  if (!isMassiveFilingDate(day)) return { ok: false, error: "INVALID_FILING_DATE", pages: 0 };

  let next = new URL(endpoint);
  next.searchParams.set("filing_date", day);
  next.searchParams.set("limit", "10000");
  const signal = AbortSignal.timeout(runTimeoutMs);
  const entries = new Map<string, SecFeedEntry>();
  const visited = new Set<string>();
  let rawRows = 0;

  for (let pages = 0; pages < pageLimit; pages++) {
    visited.add(next.href);
    let response: Response;
    try {
      response = await fetchFn(next, {
        headers: { Authorization: `Bearer ${apiKey.trim()}`, Accept: "application/json" },
        redirect: "error",
        signal,
      });
    } catch {
      return { ok: false, error: "MASSIVE_REQUEST_FAILED", pages };
    }
    if (!response.ok) return { ok: false, error: "MASSIVE_HTTP_ERROR", pages, upstreamStatus: response.status };
    let payload: Record<string, unknown> | null;
    try {
      payload = asRecord(await response.json());
    } catch {
      return { ok: false, error: "MASSIVE_INVALID_RESPONSE", pages: pages + 1 };
    }
    if (!payload || payload.status !== "OK" || !Array.isArray(payload.results)) {
      return { ok: false, error: "MASSIVE_INVALID_RESPONSE", pages: pages + 1 };
    }
    for (const raw of payload.results) {
      const entry = normalizeRow(raw, day);
      if (!entry) return { ok: false, error: "MASSIVE_INVALID_RESPONSE", pages: pages + 1 };
      const key = `${entry.accession_number}|${entry.cik}`;
      const previous = entries.get(key);
      if (previous && JSON.stringify(previous) !== JSON.stringify(entry)) {
        // A combined filing may be indexed under multiple excluded forms.
        // Keep rejecting differences in identity or any conflict involving an eligible form.
        const sameFiling = JSON.stringify({ ...previous, form_type: entry.form_type }) === JSON.stringify(entry);
        if (!sameFiling || SEC_INCLUDED_FORMS.has(previous.form_type) || SEC_INCLUDED_FORMS.has(entry.form_type)) {
          return { ok: false, error: "MASSIVE_INVALID_RESPONSE", pages: pages + 1 };
        }
      }
      if (!previous || entry.form_type < previous.form_type) entries.set(key, entry);
      rawRows++;
    }
    const cursor = payload.next_url;
    if (cursor === null || cursor === undefined) {
      return { ok: true, pages: pages + 1, rawRows, duplicates: rawRows - entries.size, entries: [...entries.values()] };
    }
    const url = typeof cursor === "string" ? normalizeCursor(cursor) : null;
    if (!url || visited.has(url.href)) return { ok: false, error: "MASSIVE_INVALID_CURSOR", pages: pages + 1 };
    next = url;
  }
  return { ok: false, error: "MASSIVE_PAGE_BUDGET_EXHAUSTED", pages: pageLimit };
}
