import { parseEdgarDailyMasterIndex, validateDailyIndexMaterial } from "./daily-index.ts";
import { edgarDailyIndexUrl } from "./gap-recovery.ts";
import {
  assessSecIssuerFiling, collectSecIssuerEvidence, emptySecSummary,
  parseCompanyTickersExchangeUniverse, SEC_COMPANY_TICKERS_EXCHANGE_URL,
  SEC_INCLUDED_FORMS, secFilingCoverage, toCatalystRowsFromSec,
  type SecFeedEntry, type SecFetchResult,
} from "./ingest.ts";
import { fetchMassiveFilingDay, isMassiveFilingDate } from "./massive-filings.ts";
import { planMassiveDates } from "./massive-recurring.ts";

function identities(entries: SecFeedEntry[]) {
  return new Set(entries.filter((entry) => SEC_INCLUDED_FORMS.has(entry.form_type))
    .map((entry) => `${entry.accession_number}|${entry.cik}|${entry.form_type}`));
}

export function compareFilingDateIndex(date: string, text: string, entries: SecFeedEntry[]) {
  const parsed = parseEdgarDailyMasterIndex(text);
  if (!text.endsWith("\n") || validateDailyIndexMaterial(parsed) || parsed.malformed_lines ||
    parsed.entries.some((entry) => SEC_INCLUDED_FORMS.has(entry.form_type) && entry.filing_date !== date)) {
    return { ok: false as const, error: "OFFICIAL_INDEX_INCOMPLETE" };
  }
  const official = identities(parsed.entries);
  const massive = identities(entries);
  const missing = [...official].filter((key) => !massive.has(key));
  const unexpected = [...massive].filter((key) => !official.has(key));
  if (official.size === 0 || missing.length || unexpected.length) {
    return {
      ok: false as const, error: "OFFICIAL_INDEX_COVERAGE_MISMATCH",
      official_count: official.size, massive_count: massive.size,
      missing_count: missing.length, unexpected_count: unexpected.length,
      missing_sample: missing.slice(0, 10), unexpected_sample: unexpected.slice(0, 10),
    };
  }
  return {
    ok: true as const, count: official.size,
    pairs: [...new Set([...official].map((key) => key.slice(0, key.lastIndexOf("|"))))].sort(),
  };
}

export async function prepareMassiveCutover(input: {
  boundary: string;
  now: Date;
  apiKey: string | undefined;
  secFetch: (url: string) => Promise<SecFetchResult>;
  fetchFn: typeof fetch;
}) {
  const { boundary, now, apiKey, secFetch, fetchFn } = input;
  if (!isMassiveFilingDate(boundary)) return { ok: false as const, error: "INVALID_RECOVERY_DATE" };
  const plan = planMassiveDates(boundary, boundary, now);
  if (plan.dates.length !== 2) return { ok: false as const, error: "NEXT_DATE_NOT_FINALIZED" };
  const index = await secFetch(edgarDailyIndexUrl(plan.through));
  if (!index.ok) return { ok: false as const, error: index.reason, provider_status: index.status };
  const snapshot = await secFetch(SEC_COMPANY_TICKERS_EXCHANGE_URL);
  if (!snapshot.ok) return { ok: false as const, error: snapshot.reason, provider_status: snapshot.status };
  const universe = parseCompanyTickersExchangeUniverse(snapshot.json);
  if (!universe.ok) return { ok: false as const, error: "ISSUER_UNIVERSE_INVALID" };

  const days = [];
  let officialPairs: string[] = [];
  for (const date of plan.dates) {
    const result = await fetchMassiveFilingDay(date, apiKey, fetchFn);
    if (!result.ok) return { ...result, date };
    if (result.entries.some((entry) => secFilingCoverage(assessSecIssuerFiling(entry, universe)) === "unresolved")) {
      return { ok: false as const, error: "ISSUER_UNRESOLVED", date };
    }
    if (date === plan.through) {
      const independent = compareFilingDateIndex(date, index.text, result.entries);
      if (!independent.ok) return independent;
      officialPairs = independent.pairs;
    }
    days.push({
      date,
      eligible_pairs: [...new Set(result.entries.filter((entry) => SEC_INCLUDED_FORMS.has(entry.form_type))
        .map((entry) => `${entry.accession_number}|${entry.cik}`))].sort(),
      public_rows: toCatalystRowsFromSec(result.entries, universe.map, emptySecSummary()),
      issuer_rows: collectSecIssuerEvidence(result.entries, universe),
    });
  }
  return {
    ok: true as const, days, officialPairs, issuerUniverse: snapshot.json,
    throughDate: plan.through, replayDate: plan.cursor,
  };
}
