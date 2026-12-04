/**
 * SEC EDGAR daily master index (bounded partition recovery).
 * @see https://www.sec.gov/Archives/edgar/daily-index/
 */

import {
  normalizeAccession,
  normalizeCik,
  normalizeFormType,
  type SecFeedEntry,
} from "./ingest.ts";

const MASTER_HEADER = "CIK|Company Name|Form Type|Date Filed|File Name";

export type DailyIndexParseResult = {
  entries: SecFeedEntry[];
  lines_scanned: number;
  malformed_lines: number;
  header_found: boolean;
};

export type DailyIndexFetchKind =
  | "ok"
  | "no_index"
  | "out_of_range"
  | "provider_error";

export function classifyDailyIndexHttpStatus(status: number): DailyIndexFetchKind {
  if (status === 404) return "no_index";
  if (status === 403) return "provider_error";
  if (status >= 400 && status < 500) return "out_of_range";
  return "provider_error";
}

export function edgarArchivesFilingUrl(fileName: string): string | null {
  const t = fileName.trim();
  if (!t || t.includes("..")) return null;
  const path = t.startsWith("/") ? t.slice(1) : t;
  return `https://www.sec.gov/Archives/${path}`;
}

/** Official master.idx uses compact YYYYMMDD; some fixtures use ISO dates. */
export function normalizeDailyIndexFiledDate(raw: string): string | null {
  const t = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const compact = t.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!compact) return null;
  const iso = `${compact[1]}-${compact[2]}-${compact[3]}`;
  const ms = Date.parse(`${iso}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return null;
  return iso;
}

function accessionFromEdgarPath(fileName: string): string | null {
  const m = fileName.match(/(\d{10}-\d{2}-\d{6})/);
  return m ? normalizeAccession(m[1]) : null;
}

function parseDataLine(line: string): SecFeedEntry | null {
  const pipe = line.indexOf("|");
  if (pipe < 0) return null;
  const parts = line.split("|");
  if (parts.length < 5) return null;
  const cik = normalizeCik(parts[0]);
  const companyName = parts[1]?.trim() || null;
  const formType = normalizeFormType(parts[2]);
  const filingDate = normalizeDailyIndexFiledDate(parts[3] ?? "");
  const fileName = parts.slice(4).join("|").trim();
  if (!cik || !formType || !fileName) return null;
  const accession = accessionFromEdgarPath(fileName);
  if (!accession) return null;
  const filingUrl = edgarArchivesFilingUrl(fileName);
  return {
    form_type: formType,
    cik,
    company_name: companyName,
    accession_number: accession,
    filing_date: filingDate,
    accepted_at: null,
    filing_url: filingUrl,
    primary_document: null,
    sec_items: null,
  };
}

export function parseEdgarDailyMasterIndex(text: string): DailyIndexParseResult {
  const entries: SecFeedEntry[] = [];
  let lines_scanned = 0;
  let malformed_lines = 0;
  let pastHeader = false;
  let header_found = false;
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith(MASTER_HEADER)) {
      pastHeader = true;
      header_found = true;
      continue;
    }
    if (!pastHeader) continue;
    if (line.startsWith("---")) continue;
    lines_scanned += 1;
    const entry = parseDataLine(line);
    if (!entry) {
      malformed_lines += 1;
      continue;
    }
    entries.push(entry);
  }
  return { entries, lines_scanned, malformed_lines, header_found };
}

export function validateDailyIndexMaterial(parsed: DailyIndexParseResult): string | null {
  if (!parsed.header_found) return "missing_master_header";
  if (parsed.lines_scanned === 0 && parsed.entries.length === 0) return "empty_or_unparsed_index";
  if (parsed.lines_scanned > 0 && parsed.entries.length === 0) return "no_valid_entries";
  if (parsed.lines_scanned > 10 && parsed.malformed_lines / parsed.lines_scanned > 0.5) {
    return "materially_malformed_index";
  }
  return null;
}

export function partitionDateInRecoveryWindow(
  partitionDate: string,
  startIso: string,
  endIso: string,
): boolean {
  return partitionDate >= startIso && partitionDate <= endIso;
}