import { isSecArchive, safeSourceUrl } from "./policy.ts";
import { classifyIssuerOfficialSource } from "../_shared/ai-analyst/catalyst-issuer-source-trust.ts";

export type Source = { id: string; title: string; name: string; url: string; publishedAt: string | null };
export type Row = Record<string, unknown>;
export const short = (v: unknown, n: number) => typeof v === "string" ? v.trim().slice(0, n) : "";
export const record = (v: unknown): Row => v && typeof v === "object" && !Array.isArray(v) ? v as Row : {};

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
    if (!isSecArchive(url) || facts.source_kind !== "sec_filing" || facts.attribution_level !== "security" ||
      !/^\d{10}-\d{2}-\d{6}$/.test(accession) || !cik ||
      path[4]?.replace(/^0+/, "") !== cik || path[5] !== accession.replace(/-/g, "") ||
      row.dedupe_key !== "sec:" + accession + ":" + symbol) return null;
  } else if (row.provider === "company_ir") {
    if (facts.attribution_class !== "direct" || facts.ticker_specific !== true ||
      !classifyIssuerOfficialSource(symbol, url, { title }).officialSource) return null;
  } else return null;
  return { title, url, name: short(row.source_name, 100) || String(row.provider), publishedAt: short(row.published_at, 40) || null };
}

