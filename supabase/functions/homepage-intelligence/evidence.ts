import { isSecArchive, safeSourceUrl, secArchiveAccessionDigits } from "./policy.ts";
import { classifyIssuerOfficialSource } from "../_shared/ai-analyst/catalyst-issuer-source-trust.ts";

export type Source = { id: string; title: string; name: string; url: string; publishedAt: string | null };
export type Row = Record<string, unknown>;
export const short = (v: unknown, n: number) => typeof v === "string" ? v.trim().slice(0, n) : "";
export const record = (v: unknown): Row => v && typeof v === "object" && !Array.isArray(v) ? v as Row : {};

function newsPublisherKey(row: Row): string {
  const source = short(row.source, 100).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (source) return source;
  const url = safeSourceUrl(row.url);
  return url ? new URL(url).hostname.replace(/^www\./, "") : "unknown";
}

function newsSourcePriority(row: Row): number {
  const key = newsPublisherKey(row);
  const url = safeSourceUrl(row.url);
  const host = url ? new URL(url).hostname.toLowerCase() : "";
  if (host === "sec.gov" || host === "www.sec.gov" || host.endsWith(".gov")) return 4;
  if (/\b(reuters|bloomberg|associated press|ap news|financial times|wall street journal|cnbc)\b/.test(key)) return 3;
  if (/\b(motley fool|zacks|seeking alpha)\b/.test(key)) return 1;
  return 2;
}

/** Prefer stronger publishers and avoid returning three copies of the same publisher when alternatives exist. */
export function selectDiverseMarketNews(rows: Row[], limit = 3): Row[] {
  const ranked = rows.map((row, index) => ({ row, index, priority: newsSourcePriority(row), key: newsPublisherKey(row) }))
    .sort((a, b) => b.priority - a.priority || a.index - b.index);
  const selected: typeof ranked = [];
  const publishers = new Set<string>();
  for (const item of ranked) {
    if (publishers.has(item.key)) continue;
    selected.push(item); publishers.add(item.key);
    if (selected.length >= limit) break;
  }
  if (selected.length < limit) for (const item of ranked) {
    if (selected.includes(item)) continue;
    selected.push(item);
    if (selected.length >= limit) break;
  }
  return selected.map((item) => item.row);
}

export function sourceFromEvent(row: Row): Omit<Source, "id"> | null {
  const facts = record(row.facts);
  if (row.verification_state !== "provider_reported" || facts.provider_ticker_conflict === true) return null;
  const symbol = short(row.symbol, 10).toUpperCase();
  const url = safeSourceUrl(row.source_url);
  const title = short(row.title, 240);
  if (!symbol || !url || !title) return null;
  if (row.provider === "sec_edgar") {
    const accession = short(facts.accession_number, 30);
    const cik = String(facts.cik ?? "").replace(/^0+/, "");
    const path = new URL(url).pathname.toLowerCase().split("/");
    const accessionDigits = accession.replace(/-/g, "");
    if (!isSecArchive(url) || facts.source_kind !== "sec_filing" || facts.attribution_level !== "security" ||
      !/^\d{10}-\d{2}-\d{6}$/.test(accession) || !cik ||
      path[4]?.replace(/^0+/, "") !== cik || secArchiveAccessionDigits(url) !== accessionDigits ||
      row.dedupe_key !== "sec:" + accession + ":" + symbol) return null;
  } else if (row.provider === "company_ir") {
    if (facts.attribution_class !== "direct" || facts.ticker_specific !== true ||
      !classifyIssuerOfficialSource(symbol, url, { title }).officialSource) return null;
  } else return null;
  return { title, url, name: short(row.source_name, 100) || String(row.provider), publishedAt: short(row.published_at, 40) || null };
}

