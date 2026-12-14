import { parse as parseXml } from "jsr:@libs/xml";
import {
  type CatalystEventRow,
  isValidTicker,
  nonEmptyTrimmed,
} from "../catalyst/contract.ts";
import {
  extractVerifiedSecurityTickerEvidence,
  resolveSecFilingAttribution,
  secIssuerIdentityKey,
} from "./sec-filing-attribution.ts";

export const SEC_LATEST_FILINGS_PAGE_SIZE = 100;
export const SEC_LATEST_FILINGS_OWNER = "exclude";
export const SEC_COMPANY_TICKERS_EXCHANGE_URL =
  "https://www.sec.gov/files/company_tickers_exchange.json";

/** Official Latest Filings Atom page. `start` is the verified official offset. */
export function buildLatestFilingsAtomUrl(start = 0): string {
  const offset = Number.isInteger(start) && start >= 0 ? start : 0;
  return (
    `https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent` +
    `&owner=${SEC_LATEST_FILINGS_OWNER}` +
    `&count=${SEC_LATEST_FILINGS_PAGE_SIZE}` +
    `&start=${offset}` +
    `&output=atom`
  );
}

export const SEC_LATEST_FILINGS_ATOM_URL = buildLatestFilingsAtomUrl(0);

export const SEC_MAX_REQUESTS_PER_SECOND = 5;
export const SEC_MIN_REQUEST_INTERVAL_MS = Math.ceil(1000 / SEC_MAX_REQUESTS_PER_SECOND);
export const SEC_REQUEST_TIMEOUT_MS = 8_000;
export const SEC_BACKOFF_MS = [350, 900, 1_800] as const;

export const SEC_INCLUDED_FORMS = new Set<string>([
  "8-K",
  "8-K/A",
  "6-K",
  "6-K/A",
  "10-Q",
  "10-Q/A",
  "10-K",
  "10-K/A",
  "20-F",
  "20-F/A",
  "S-1",
  "S-1/A",
  "F-1",
  "F-1/A",
  "S-3",
  "S-3/A",
  "424B2",
  "424B3",
  "424B4",
  "424B5",
]);

export interface SecSyncSummary {
  feed_entries_read: number;
  relevant_forms_found: number;
  mapped_issuers: number;
  unmapped_issuers: number;
  rows_validated: number;
  rows_upserted: number;
  rows_skipped_existing: number;
  rows_skipped_invalidated: number;
  rows_rejected: number;
  rows_attribution_unattributed: number;
  sec_requests: number;
  sec_requests_completed?: number;
  entries_deduplicated?: number;
  sec_http_statuses?: Array<number | null>;
}

export function emptySecSummary(): SecSyncSummary {
  return {
    feed_entries_read: 0,
    relevant_forms_found: 0,
    mapped_issuers: 0,
    unmapped_issuers: 0,
    rows_validated: 0,
    rows_upserted: 0,
    rows_skipped_existing: 0,
    rows_skipped_invalidated: 0,
    rows_rejected: 0,
    rows_attribution_unattributed: 0,
    sec_requests: 0,
    sec_requests_completed: 0,
    entries_deduplicated: 0,
    sec_http_statuses: [],
  };
}

export function sanitizeSecSummary(input: SecSyncSummary): SecSyncSummary {
  const nn = (n: number) =>
    (typeof n === "number" && Number.isFinite(n) && n >= 0) ? Math.floor(n) : 0;
  return {
    feed_entries_read: nn(input.feed_entries_read),
    relevant_forms_found: nn(input.relevant_forms_found),
    mapped_issuers: nn(input.mapped_issuers),
    unmapped_issuers: nn(input.unmapped_issuers),
    rows_validated: nn(input.rows_validated),
    rows_upserted: nn(input.rows_upserted),
    rows_skipped_existing: nn(input.rows_skipped_existing),
    rows_skipped_invalidated: nn(input.rows_skipped_invalidated),
    rows_rejected: nn(input.rows_rejected),
    rows_attribution_unattributed: nn(input.rows_attribution_unattributed),
    sec_requests: nn(input.sec_requests),
    sec_requests_completed: nn(input.sec_requests_completed ?? 0),
    entries_deduplicated: nn(input.entries_deduplicated ?? 0),
    sec_http_statuses: Array.isArray(input.sec_http_statuses)
      ? input.sec_http_statuses.filter((status) => status === null || (typeof status === "number" && Number.isInteger(status) && status >= 0))
      : [],
  };
}

export interface SecFeedEntry {
  form_type: string;
  cik: string; // zero-padded 10-digit
  company_name: string | null;
  accession_number: string;
  filing_date: string | null; // YYYY-MM-DD
  accepted_at: string | null; // ISO
  filing_url: string | null;
  primary_document: string | null;
  sec_items: string[] | null;
}

export interface SecTickerRow {
  ticker: string;
  exchange: string | null;
}

export type CikTickerMap = Map<string, SecTickerRow[]>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function normalizeFormType(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim().toUpperCase();
  return t.length > 0 ? t : null;
}

export function normalizeCik(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const digits = String(raw).replace(/\D/g, "");
  if (!digits) return null;
  return digits.padStart(10, "0");
}

export function normalizeAccession(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim();
  const m = t.match(/\b(\d{10}-\d{2}-\d{6})\b/);
  return m ? m[1] : null;
}

function toIsoOrNull(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function ymdOrNull(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function extractFiledDate(summaryText: string): string | null {
  const m = summaryText.match(/\bFiled:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})\b/i);
  return m ? ymdOrNull(m[1]) : null;
}

function extractAccession(summaryText: string): string | null {
  const m = summaryText.match(/\bAccNo:\s*([0-9]{10}-[0-9]{2}-[0-9]{6})\b/i);
  return m ? normalizeAccession(m[1]) : null;
}

/** Extract explicit "Item X.XX" identifiers only. Never invent or interpret items. */
export function extractSecItems(summaryText: string): string[] | null {
  if (!summaryText) return null;
  const seen = new Set<string>();
  const items: string[] = [];
  for (const match of summaryText.matchAll(/\bItem\s+(\d+\.\d{2})\b/gi)) {
    const num = match[1];
    if (!num || seen.has(num)) continue;
    seen.add(num);
    items.push(num);
  }
  return items.length > 0 ? items : null;
}

export function formatSecFilingDescription(
  formType: string,
  secItems: string[] | null,
): string {
  if (!secItems || secItems.length === 0) {
    return `Form ${formType} filed with the SEC.`;
  }
  if (secItems.length === 1) return `Form ${formType} — Items ${secItems[0]}`;
  if (secItems.length === 2) {
    return `Form ${formType} — Items ${secItems[0]} and ${secItems[1]}`;
  }
  const head = secItems.slice(0, -1).join(", ");
  return `Form ${formType} — Items ${head} and ${secItems[secItems.length - 1]}`;
}

function entryFormType(categoryTerm: unknown, titleText: string): string | null {
  const fromCategory = normalizeFormType(categoryTerm);
  if (fromCategory) return fromCategory;
  const titleLead = titleText.match(/^\s*([A-Za-z0-9/-]+)\s*-/);
  return titleLead ? normalizeFormType(titleLead[1]) : null;
}

function entryCik(titleText: string): string | null {
  const m = titleText.match(/\((\d{1,10})\)\s*\([^)]+\)\s*$/);
  return m ? normalizeCik(m[1]) : null;
}

/**
 * SEC Latest Filings Atom titles use:
 *   {FORM} - {COMPANY NAME} ({CIK}) ({ROLE})
 * e.g. "8-K - NVIDIA CORP (0001045810) (Filer)"
 * Fail closed when the verified structure is not present.
 */
export function parseSecAtomCompanyName(titleText: string): string | null {
  const m = titleText.match(/^\S+\s+-\s+(.+)\s+\((\d{1,10})\)\s+\([^)]+\)\s*$/);
  if (!m) return null;
  return nonEmptyTrimmed(m[1]);
}

function hrefFromLink(link: unknown): string | null {
  if (!link || typeof link !== "object") return null;
  const obj = link as Record<string, unknown>;
  const href = obj["@_href"] ?? obj["@href"] ?? obj["@_href"] ?? obj["@href"];
  if (typeof href !== "string") return null;
  try {
    const u = new URL(href);
    if (u.protocol === "https:") return u.toString();
  } catch {
    return null;
  }
  return null;
}

function entryFilingUrl(linkNode: unknown): string | null {
  if (Array.isArray(linkNode)) {
    for (const link of linkNode) {
      const href = hrefFromLink(link);
      if (href) return href;
    }
    return null;
  }
  const href = hrefFromLink(linkNode);
  if (href) return href;
  if (linkNode && typeof linkNode === "object") {
    return entryFilingUrl((linkNode as Record<string, unknown>).link);
  }
  return null;
}

export function parseLatestFilingsAtom(xml: string): SecFeedEntry[] {
  let parsed: Record<string, unknown>;
  try {
    parsed = parseXml(xml) as Record<string, unknown>;
  } catch {
    return [];
  }
  const feed = parsed.feed as Record<string, unknown> | undefined;
  if (!feed) return [];
  const entriesRaw = feed.entry;
  const entryObjects = Array.isArray(entriesRaw)
    ? entriesRaw
    : entriesRaw && typeof entriesRaw === "object"
    ? [entriesRaw]
    : [];
  const entries: SecFeedEntry[] = [];
  for (const raw of entryObjects) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw as Record<string, unknown>;
    const titleText = typeof entry.title === "string" ? entry.title : "";
    const idText = typeof entry.id === "string" ? entry.id : "";
    const updatedText = typeof entry.updated === "string" ? entry.updated : "";
    const summaryNode = entry.summary;
    const summaryText = typeof summaryNode === "string"
      ? summaryNode
      : (summaryNode && typeof summaryNode === "object" && typeof (summaryNode as Record<string, unknown>)["#text"] === "string")
      ? String((summaryNode as Record<string, unknown>)["#text"])
      : "";

    const categoryNode = entry.category;
    const categoryTerm = Array.isArray(categoryNode)
      ? (categoryNode.find((x) =>
        x && typeof x === "object" &&
        (typeof (x as Record<string, unknown>)["@_term"] === "string" ||
          typeof (x as Record<string, unknown>)["@term"] === "string")
      ) as Record<string, unknown> | undefined)?.["@_term"] ??
        (categoryNode.find((x) =>
          x && typeof x === "object" && typeof (x as Record<string, unknown>)["@term"] === "string"
        ) as Record<string, unknown> | undefined)?.["@term"]
      : (categoryNode && typeof categoryNode === "object")
      ? ((categoryNode as Record<string, unknown>)["@_term"] ??
        (categoryNode as Record<string, unknown>)["@term"])
      : null;

    const formType = entryFormType(categoryTerm, titleText);
    const cik = entryCik(titleText);
    const companyName = parseSecAtomCompanyName(titleText);
    const accession = normalizeAccession(idText) ?? extractAccession(summaryText);
    const filingDate = extractFiledDate(summaryText);
    // Official Atom `updated` is the SEC acceptance timestamp shown on Latest Filings.
    // There is no distinct second accepted field in this feed. Do not invent one.
    const acceptedAt = toIsoOrNull(updatedText);
    const filingUrl = entryFilingUrl(entry.link);
    const secItems = extractSecItems(summaryText);

    if (!formType || !cik || !accession) continue;
    entries.push({
      form_type: formType,
      cik,
      company_name: companyName,
      accession_number: accession,
      filing_date: filingDate,
      accepted_at: acceptedAt,
      filing_url: filingUrl,
      // Atom latest-filings links are filing index pages, not the primary document.
      // Leave null unless a later sprint obtains the actual document from verified SEC metadata.
      primary_document: null,
      sec_items: secItems,
    });
  }
  return entries;
}

export type CompanyTickersExchangeUniverse = {
  ok: true;
  map: CikTickerMap;
  ciksSeen: Set<string>;
};

export type CompanyTickersExchangeUniverseResult =
  | CompanyTickersExchangeUniverse
  | { ok: false; reason: "missing" | "malformed" | "empty" | "invalid_rows" };

export function parseCompanyTickersExchangeUniverse(payload: unknown): CompanyTickersExchangeUniverseResult {
  if (payload == null) return { ok: false, reason: "missing" };
  if (typeof payload !== "object" || Array.isArray(payload)) return { ok: false, reason: "malformed" };
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return { ok: false, reason: "malformed" };
  if (data.length === 0) return { ok: false, reason: "empty" };
  const map = new Map<string, SecTickerRow[]>();
  const ciksSeen = new Set<string>();
  for (const row of data) {
    if (!Array.isArray(row) || row.length < 4) return { ok: false, reason: "invalid_rows" };
    const cik = normalizeCik(row[0]);
    if (!cik) return { ok: false, reason: "invalid_rows" };
    ciksSeen.add(cik);
    const ticker = typeof row[2] === "string" ? row[2].trim().toUpperCase() : "";
    const exchange = typeof row[3] === "string" ? row[3].trim() : null;
    if (!ticker || !isValidTicker(ticker)) continue;
    const list = map.get(cik) ?? [];
    if (!list.some((it) => it.ticker === ticker)) {
      list.push({ ticker, exchange });
      list.sort((a, b) => a.ticker.localeCompare(b.ticker));
      map.set(cik, list);
    }
  }
  if (ciksSeen.size === 0) return { ok: false, reason: "invalid_rows" };
  return { ok: true, map, ciksSeen };
}

export function parseCompanyTickersExchangeJson(payload: unknown): CikTickerMap {
  const parsed = parseCompanyTickersExchangeUniverse(payload);
  return parsed.ok ? parsed.map : new Map();
}

export type SecIssuerFilingDisposition = "excluded_form" | "mapped" | "out_of_scope" | "unresolved";

export type SecIssuerFilingAssessment = {
  disposition: SecIssuerFilingDisposition;
  reason: string;
};

/** Included forms outside a validated exchange universe are out of scope. A CIK seen in that file without a usable ticker, or with no attribution target, stays unresolved. */
export function assessSecIssuerFiling(
  entry: SecFeedEntry,
  universe: CompanyTickersExchangeUniverse,
): SecIssuerFilingAssessment {
  if (!SEC_INCLUDED_FORMS.has(entry.form_type)) return { disposition: "excluded_form", reason: "EXCLUDED_FORM" };
  const mapped = universe.map.get(entry.cik) ?? [];
  if (mapped.length > 0) {
    const attribution = resolveSecFilingAttribution(entry, mapped);
    return attribution.targets.length > 0
      ? { disposition: "mapped", reason: attribution.reason ?? "MAPPED" }
      : { disposition: "unresolved", reason: attribution.reason ?? "UNRESOLVED" };
  }
  return universe.ciksSeen.has(entry.cik)
    ? { disposition: "unresolved", reason: "NO_USABLE_TICKER" }
    : { disposition: "out_of_scope", reason: "OUT_OF_SCOPE" };
}

export function classifySecIssuerFiling(
  entry: SecFeedEntry,
  universe: CompanyTickersExchangeUniverse,
): SecIssuerFilingDisposition {
  return assessSecIssuerFiling(entry, universe).disposition;
}

export type SecFilingCoverage = "security" | "issuer_only" | "out_of_scope" | "excluded_form" | "unresolved";

const ISSUER_ONLY_REASONS = new Set([
  "ISSUER_LEVEL_MULTI_TICKER",
  "AMBIGUOUS_MULTI_CLASS",
  "NO_ELIGIBLE_TICKER",
]);

/** Issuer-level or conflicting verified security evidence stays private issuer coverage; other unresolved reasons block. */
export function secFilingCoverage(assessment: SecIssuerFilingAssessment): SecFilingCoverage {
  if (assessment.disposition === "excluded_form") return "excluded_form";
  if (assessment.disposition === "out_of_scope") return "out_of_scope";
  if (assessment.disposition === "mapped") return "security";
  if (ISSUER_ONLY_REASONS.has(assessment.reason)) return "issuer_only";
  return "unresolved";
}

export type SecIssuerEvidenceDraft = {
  issuer_identity: string;
  accession_number: string;
  cik: string;
  company_name: string | null;
  form_type: string;
  filing_date: string | null;
  source_url: string | null;
  attribution_reason: "ISSUER_LEVEL_MULTI_TICKER" | "AMBIGUOUS_MULTI_CLASS" | "NO_ELIGIBLE_TICKER";
  candidate_securities: { ticker: string; exchange: string | null; verified_filing_target: false }[];
  unverified_security_symbol?: string;
  accepted_at: string | null;
  publication_timestamp_status: "provider_accepted_at" | "unavailable";
  partition_date: string | null;
};

/** Candidate tickers are recorded as unverified. None is selected as the filing target. */
export function collectSecIssuerEvidence(
  entries: readonly SecFeedEntry[],
  universe: CompanyTickersExchangeUniverse,
): SecIssuerEvidenceDraft[] {
  const rows: SecIssuerEvidenceDraft[] = [];
  for (const entry of entries) {
    const assessment = assessSecIssuerFiling(entry, universe);
    if (secFilingCoverage(assessment) !== "issuer_only") continue;
    if (!ISSUER_ONLY_REASONS.has(assessment.reason)) continue;
    const attributionReason = assessment.reason as SecIssuerEvidenceDraft["attribution_reason"];
    const draft: SecIssuerEvidenceDraft = {
      issuer_identity: secIssuerIdentityKey(entry.accession_number, entry.cik),
      accession_number: entry.accession_number,
      cik: entry.cik,
      company_name: entry.company_name,
      form_type: entry.form_type,
      filing_date: entry.filing_date,
      source_url: entry.filing_url,
      attribution_reason: attributionReason,
      candidate_securities: (universe.map.get(entry.cik) ?? []).map((row) => ({
        ticker: row.ticker,
        exchange: row.exchange,
        verified_filing_target: false as const,
      })),
      accepted_at: entry.accepted_at,
      publication_timestamp_status: entry.accepted_at ? "provider_accepted_at" : "unavailable",
      partition_date: entry.filing_date,
    };
    if (attributionReason === "NO_ELIGIBLE_TICKER") {
      const conflicting = extractVerifiedSecurityTickerEvidence(entry);
      if (!conflicting) continue;
      draft.unverified_security_symbol = conflicting;
    }
    rows.push(draft);
  }
  return rows;
}

export function secDedupeKey(accessionNumber: string, symbol: string): string {
  return `sec:${accessionNumber}:${symbol}`;
}

// SEC ingestion stores FACTS only. No directional or market interpretation.
function secFacts(
  entry: SecFeedEntry,
  exchange: string | null,
  attribution: ReturnType<typeof resolveSecFilingAttribution>,
): Record<string, unknown> {
  return {
    source_kind: "sec_filing",
    form_type: entry.form_type,
    cik: entry.cik,
    accession_number: entry.accession_number,
    filing_date: entry.filing_date,
    accepted_at: entry.accepted_at,
    publication_timestamp_status: entry.accepted_at ? "provider_accepted_at" : "unavailable",
    report_date: null,
    primary_document: entry.primary_document,
    sec_items: entry.sec_items,
    exchange,
    attribution_level: attribution.level,
    attribution_reason: attribution.reason,
  };
}

export function partitionNewRows<T extends { dedupe_key: string }>(
  rows: readonly T[],
  existingKeys: ReadonlySet<string>,
): { existing: T[]; incoming: T[] } {
  const existing: T[] = [];
  const incoming: T[] = [];
  for (const row of rows) {
    if (existingKeys.has(row.dedupe_key)) existing.push(row);
    else incoming.push(row);
  }
  return { existing, incoming };
}

/** Gate H / Gate I: treat attribution_invalidated rows as immovable dedupe anchors. */
export function partitionSecIngestRows<T extends { dedupe_key: string }>(
  rows: readonly T[],
  existingByKey: ReadonlyMap<string, string>,
): { existing: T[]; incoming: T[]; skippedInvalidated: number } {
  const existing: T[] = [];
  const incoming: T[] = [];
  let skippedInvalidated = 0;
  for (const row of rows) {
    const state = existingByKey.get(row.dedupe_key);
    if (state === undefined) {
      incoming.push(row);
      continue;
    }
    existing.push(row);
    if (state === "attribution_invalidated") skippedInvalidated += 1;
  }
  return { existing, incoming, skippedInvalidated };
}

export function toCatalystRowsFromSec(
  entries: SecFeedEntry[],
  cikToTickers: CikTickerMap,
  summary: SecSyncSummary,
): CatalystEventRow[] {
  const rows: CatalystEventRow[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    summary.feed_entries_read += 1;
    if (!SEC_INCLUDED_FORMS.has(entry.form_type)) {
      summary.rows_rejected += 1;
      continue;
    }
    summary.relevant_forms_found += 1;
    const mapped = cikToTickers.get(entry.cik) ?? [];
    if (mapped.length === 0) {
      summary.unmapped_issuers += 1;
      continue;
    }
    summary.mapped_issuers += 1;

    const attribution = resolveSecFilingAttribution(entry, mapped);
    if (attribution.targets.length === 0) {
      summary.rows_attribution_unattributed += 1;
      continue;
    }

    const related = mapped.map((m) => m.ticker);
    for (const target of attribution.targets) {
      const dedupe = secDedupeKey(entry.accession_number, target.ticker);
      if (seen.has(dedupe)) {
        summary.entries_deduplicated = (summary.entries_deduplicated ?? 0) + 1;
        continue;
      }
      seen.add(dedupe);

      const eventDate =
        entry.filing_date ??
        (entry.accepted_at ? entry.accepted_at.slice(0, 10) : null);
      if (!eventDate) {
        summary.rows_rejected += 1;
        continue;
      }

      rows.push({
        dedupe_key: dedupe,
        symbol: target.ticker,
        company_name: entry.company_name,
        event_type: "sec_filing_news",
        verification_state: "provider_reported",
        event_date: eventDate,
        event_time: entry.accepted_at,
        time_of_day: null,
        title: `${target.ticker} filed Form ${entry.form_type}`,
        description: formatSecFilingDescription(entry.form_type, entry.sec_items),
        source_name: "SEC EDGAR",
        source_url: entry.filing_url,
        provider: "sec_edgar",
        provider_article_id: entry.accession_number,
        related_symbols: related.filter((t) => t !== target.ticker),
        facts: secFacts(entry, target.exchange, attribution),
        published_at: entry.accepted_at,
      });
      summary.rows_validated += 1;
    }
  }
  return rows;
}

type FetchLike = typeof fetch;

export type SecProviderRefusalClassification =
  | "undeclared_automation"
  | "access_denied"
  | "rate_or_fair_access"
  | "access_denied_unclassified"
  | "empty";

/** Classification only. The provider body is not retained. */
export type SecProviderRefusal = {
  classification: SecProviderRefusalClassification;
  providerReference: string | null;
};

export type SecFetchResult =
  | { ok: true; status: number; text: string; json: unknown }
  | {
    ok: false;
    reason: "PROVIDER_TIMEOUT" | "PROVIDER_RATE_LIMITED" | "PROVIDER_FORBIDDEN" | "PROVIDER_ERROR";
    status: number | null;
    retryAfterSeconds: number | null;
    refusal?: SecProviderRefusal;
  };

const SEC_REFUSAL_TEXT_CAP = 2_048;

/** Map a provider refusal page to a stable class. Does not return the page text. */
export function classifySecProviderRefusalText(text: string): SecProviderRefusal {
  const compact = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
  if (!compact) return { classification: "empty", providerReference: null };
  const lower = compact.toLowerCase();
  let classification: SecProviderRefusalClassification = "access_denied_unclassified";
  if (lower.includes("undeclared automated tool")) classification = "undeclared_automation";
  else if (lower.includes("access denied")) classification = "access_denied";
  else if (
    lower.includes("request rate") ||
    lower.includes("too many requests") ||
    lower.includes("fair access")
  ) classification = "rate_or_fair_access";
  return { classification, providerReference: sanitizeProviderReference(compact) };
}

/** A reference token only. Page text, emails, and all-letter phrases are dropped. */
function sanitizeProviderReference(compact: string): string | null {
  const match = compact.match(/\b(?:reference|request)\s+id\s*[:=#]\s*([A-Za-z0-9-]{8,32})\b/i);
  const token = match?.[1] ?? "";
  if (!/^[A-Za-z0-9-]{8,32}$/.test(token)) return null;
  if (/^[A-Za-z-]+$/.test(token)) return null;
  if (/@|https?:|www\.|sec\.gov/i.test(token)) return null;
  return token;
}

async function readCappedResponseText(res: Response, maxBytes: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    while (received < maxBytes) {
      const step = await reader.read();
      if (step.done) break;
      const room = maxBytes - received;
      const slice = step.value.byteLength > room ? step.value.subarray(0, room) : step.value;
      if (slice.byteLength > 0) chunks.push(slice);
      received += slice.byteLength;
      if (step.value.byteLength > room) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function readRefusalText(res: Response): Promise<string> {
  try {
    return await readCappedResponseText(res, SEC_REFUSAL_TEXT_CAP);
  } catch {
    await res.body?.cancel().catch(() => undefined);
    return "";
  }
}

/** Retry-After as delta-seconds, or an HTTP-date relative to `nowMs`. Unusable values stay null. */
export function parseSecRetryAfterSeconds(header: string | null, nowMs: number): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const dateMs = Date.parse(trimmed);
  if (!Number.isFinite(dateMs)) return null;
  return Math.max(0, Math.ceil((dateMs - nowMs) / 1000));
}

function isTimeoutOrAbort(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

interface SecRequesterDeps {
  fetchFn?: FetchLike;
  nowMs?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
  /**
   * Legacy EDGAR sync retries 429 inside the same call.
   * Catalyst filings passes false so a 429 cannot multiply into more SEC requests.
   */
  retryRateLimit?: boolean;
}

export function createSecRequester(
  userAgent: string,
  summary: SecSyncSummary,
  deps: SecRequesterDeps = {},
) {
  const fetchFn = deps.fetchFn ?? fetch;
  const nowMs = deps.nowMs ?? (() => Date.now());
  const sleepFn = deps.sleepFn ?? sleep;
  let lastRequestAt = 0;

  return async function secFetch(url: string): Promise<SecFetchResult> {
    for (let attempt = 0; attempt < SEC_BACKOFF_MS.length; attempt += 1) {
      const now = nowMs();
      const waitMs = Math.max(0, SEC_MIN_REQUEST_INTERVAL_MS - (now - lastRequestAt));
      if (waitMs > 0) await sleepFn(waitMs);

      summary.sec_requests += 1;
      summary.sec_requests_completed ??= 0;
      summary.sec_http_statuses ??= [];
      lastRequestAt = nowMs();

      let res: Response;
      try {
        res = await fetchFn(url, {
          method: "GET",
          signal: AbortSignal.timeout(SEC_REQUEST_TIMEOUT_MS),
          headers: {
            "User-Agent": userAgent,
            "Accept": "application/atom+xml, application/xml, text/xml, application/json, text/plain",
          },
        });
      } catch (err) {
        summary.sec_http_statuses.push(null);
        const timedOut = isTimeoutOrAbort(err);
        if (attempt < SEC_BACKOFF_MS.length - 1) {
          await sleepFn(SEC_BACKOFF_MS[attempt]);
          continue;
        }
        return secFailure(timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR", null);
      }

      summary.sec_requests_completed += 1;
      summary.sec_http_statuses.push(res.status);

      if (res.status === 429 || res.status === 403) {
        const retryAfterSeconds = parseSecRetryAfterSeconds(res.headers.get("retry-after"), nowMs());
        const refusal = classifySecProviderRefusalText(await readRefusalText(res));
        if (res.status === 403) {
          return secFailure("PROVIDER_FORBIDDEN", 403, retryAfterSeconds, refusal);
        }
        const stopForCatalyst = deps.retryRateLimit === false;
        if (stopForCatalyst || attempt >= SEC_BACKOFF_MS.length - 1) {
          return secFailure("PROVIDER_RATE_LIMITED", 429, retryAfterSeconds, refusal);
        }
        await sleepFn(SEC_BACKOFF_MS[attempt]);
        continue;
      }
      if (res.status >= 500) {
        await res.body?.cancel().catch(() => undefined);
        if (attempt < SEC_BACKOFF_MS.length - 1) {
          await sleepFn(SEC_BACKOFF_MS[attempt]);
          continue;
        }
        return secFailure("PROVIDER_ERROR", res.status);
      }
      if (!res.ok) {
        await res.body?.cancel().catch(() => undefined);
        return secFailure("PROVIDER_ERROR", res.status);
      }

      const text = await res.text();
      let json: unknown = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      return { ok: true, status: res.status, text, json };
    }
    return secFailure("PROVIDER_ERROR", null);
  };
}

function secFailure(
  reason: "PROVIDER_TIMEOUT" | "PROVIDER_RATE_LIMITED" | "PROVIDER_FORBIDDEN" | "PROVIDER_ERROR",
  status: number | null,
  retryAfterSeconds: number | null = null,
  refusal?: SecProviderRefusal,
): SecFetchResult {
  return refusal
    ? { ok: false, reason, status, retryAfterSeconds, refusal }
    : { ok: false, reason, status, retryAfterSeconds };
}
