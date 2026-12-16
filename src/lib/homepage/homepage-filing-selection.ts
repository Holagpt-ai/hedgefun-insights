import { safeHomepageSourceUrl } from "./homepage-intelligence.ts";

export type FilingRow = {
  id: string; dedupe_key: string; symbol: string; title: string; source_name: string | null;
  source_url: string | null; provider: string; event_date: string; attribution_class: string | null; ticker_specific: boolean | null;
};
export type HomepageFiling = { id: string; symbol: string; title: string; url: string; source: string; date: string; kind: "filing" | "announcement" };

export function selectHomepageFilings(rows: readonly FilingRow[]): HomepageFiling[] {
  const result: HomepageFiling[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const url = safeHomepageSourceUrl(row.source_url);
    if (!url || !/^[A-Z][A-Z0-9.-]{0,9}$/.test(row.symbol) || seen.has(row.id)) continue;
    const u = new URL(url);
    let kind: HomepageFiling["kind"];
    if (row.provider === "sec_edgar") {
      const accession = /^sec:(\d{10}-\d{2}-\d{6}):(.+)$/.exec(row.dedupe_key);
      const path = u.pathname.toLowerCase().split("/");
      if (!accession || accession[2] !== row.symbol || !["www.sec.gov", "sec.gov"].includes(u.hostname) ||
        path[1] !== "archives" || path[2] !== "edgar" || path[3] !== "data" || !/^\d+$/.test(path[4] ?? "") ||
        path[5] !== accession[1].replace(/-/g, "") || !/\bForm (?:10-[QK]|8-K|20-F)(?:\/A)?\b/i.test(row.title)) continue;
      kind = "filing";
    } else if (row.provider === "company_ir" && row.attribution_class === "direct" && row.ticker_specific === true) {
      kind = "announcement";
    } else continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.event_date)) continue;
    seen.add(row.id);
    result.push({ id: row.id, symbol: row.symbol, title: row.title, url, source: row.source_name || row.provider,
      date: row.event_date, kind });
  }
  return result.sort((a, b) => b.date.localeCompare(a.date) || a.symbol.localeCompare(b.symbol) || a.id.localeCompare(b.id)).slice(0, 6);
}

