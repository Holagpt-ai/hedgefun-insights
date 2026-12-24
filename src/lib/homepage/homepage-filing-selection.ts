import { safeHomepageSourceUrl } from "./homepage-intelligence.ts";
import { secArchiveMatchesFiling } from "../filings/sec-archive.ts";

export type FilingRow = {
  id: string; dedupe_key: string; symbol: string; title: string; source_name: string | null;
  source_url: string | null; provider: string; event_date: string; attribution_class: string | null; ticker_specific: boolean | null;
  published_at?: string | null; description?: string | null; company_name?: string | null; event_type?: string | null;
};
export type HomepageFiling = {
  id: string; symbol: string; title: string; url: string; source: string; date: string; kind: "filing" | "announcement";
  publishedAt?: string | null; description: string | null; companyName: string | null;
};

export function selectHomepageFiling(row: FilingRow): HomepageFiling | null {
  const url = safeHomepageSourceUrl(row.source_url);
  if (!url || !/^[A-Z][A-Z0-9.-]{0,9}$/.test(row.symbol)) return null;
  let kind: HomepageFiling["kind"];
  if (row.provider === "sec_edgar") {
    if (!secArchiveMatchesFiling(url, row.dedupe_key, row.symbol) ||
      !/\bForm (?:10-[QK]|8-K|20-F)(?:\/A)?\b/i.test(row.title)) return null;
    kind = "filing";
  } else if (row.provider === "company_ir" && row.attribution_class === "direct" && row.ticker_specific === true) {
    kind = "announcement";
  } else return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.event_date)) return null;
  return {
    id: row.id, symbol: row.symbol, title: row.title, url, source: row.source_name || row.provider,
    date: row.event_date, kind, publishedAt: row.published_at ?? null, description: row.description ?? null, companyName: row.company_name ?? null,
  };
}

export function selectHomepageFilings(rows: readonly FilingRow[], limit = 6): HomepageFiling[] {
  const result: HomepageFiling[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    const selected = selectHomepageFiling(row);
    if (!selected) continue;
    seen.add(row.id);
    result.push(selected);
  }
  return result.sort((a, b) => b.date.localeCompare(a.date) || a.symbol.localeCompare(b.symbol) || a.id.localeCompare(b.id)).slice(0, limit);
}
