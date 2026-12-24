import { buildLatestFilingsAtomUrl, parseLatestFilingsAtom, SEC_INCLUDED_FORMS, SEC_LATEST_FILINGS_PAGE_SIZE, type SecFeedEntry, type SecFetchResult } from "./ingest.ts";
import { secIssuerIdentityKey } from "./sec-filing-attribution.ts";

// Recovery can span several filing dates. The ordinary ingestion budget is independent.
export const SEC_RECOVERY_BRIDGE_MAX_PAGES = 100;
const BRIDGE_PAGE_OVERLAP = 10;
const PAGE_STRIDE = SEC_LATEST_FILINGS_PAGE_SIZE - BRIDGE_PAGE_OVERLAP;

function sameFiling(left: SecFeedEntry, right: SecFeedEntry): boolean {
  return left.accession_number === right.accession_number && left.cik === right.cik &&
    left.form_type === right.form_type && left.accepted_at === right.accepted_at;
}

export type FreshFeedBridgeEvidence = {
  status: "complete";
  expected_revision: number;
  coverage_end: string;
  boundary_accession: string;
  pages_fetched: number;
  eligible_required: number;
  eligible_persisted: number;
  issuer_only_required: number;
  issuer_only_persisted: number;
  excluded_forms: number;
  out_of_scope_filings: number;
};

export type BridgeFilingEligibility = "eligible" | "issuer_only" | "out_of_scope" | "unresolved" | "excluded";

export type BridgeFeedEntry = {
  accession: string;
  form_type: string;
  cik: string;
  eligibility?: BridgeFilingEligibility;
};

/** Newest-first feed. Boundary is the first accession already in recovered coverage. */
export function evaluateFreshFeedBridge(input: {
  entries: readonly BridgeFeedEntry[];
  recoveredAccessions: ReadonlySet<string>;
  persistedAccessions: ReadonlySet<string>;
  /** Issuer identity keys (`sec:{accession}:{cik}:issuer`), not bare accessions. */
  persistedIssuerAccessions?: ReadonlySet<string>;
  pagesFetched: number;
  exhaustedPageBudget: boolean;
  expectedRevision: number;
  coverageEnd: string;
}): { ok: true; evidence: FreshFeedBridgeEvidence } | { ok: false; error: string; missingEligible: string[] } {
  if (input.pagesFetched < 1 || input.pagesFetched > SEC_RECOVERY_BRIDGE_MAX_PAGES) {
    return { ok: false, error: "BRIDGE_PAGE_BUDGET", missingEligible: [] };
  }
  const persistedIssuer = input.persistedIssuerAccessions ?? new Set<string>();
  const pendingEligible: string[] = [];
  const pendingIssuer: string[] = [];
  let excluded = 0;
  let outOfScope = 0;
  for (const entry of input.entries) {
    if (input.recoveredAccessions.has(entry.accession)) {
      const missing = pendingEligible.filter((a) => !input.persistedAccessions.has(a));
      if (missing.length > 0) {
        return { ok: false, error: "BRIDGE_ELIGIBLE_UNPERSISTED", missingEligible: missing };
      }
      const missingIssuer = pendingIssuer.filter((a) => !persistedIssuer.has(a));
      if (missingIssuer.length > 0) {
        return { ok: false, error: "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED", missingEligible: missingIssuer };
      }
      return {
        ok: true,
        evidence: {
          status: "complete",
          expected_revision: input.expectedRevision,
          coverage_end: input.coverageEnd,
          boundary_accession: entry.accession,
          pages_fetched: input.pagesFetched,
          eligible_required: pendingEligible.length,
          eligible_persisted: pendingEligible.length,
          issuer_only_required: pendingIssuer.length,
          issuer_only_persisted: pendingIssuer.length,
          excluded_forms: excluded,
          out_of_scope_filings: outOfScope,
        },
      };
    }
    const eligibility = entry.eligibility ?? (SEC_INCLUDED_FORMS.has(entry.form_type) ? "eligible" : "excluded");
    if (eligibility === "unresolved") {
      return { ok: false, error: "BRIDGE_UNRESOLVED_ISSUER", missingEligible: [entry.accession] };
    }
    if (eligibility === "eligible") pendingEligible.push(entry.accession);
    else if (eligibility === "issuer_only") {
      pendingIssuer.push(secIssuerIdentityKey(entry.accession, entry.cik));
    }
    else if (eligibility === "out_of_scope") outOfScope += 1;
    else excluded += 1;
  }
  if (input.exhaustedPageBudget) {
    return { ok: false, error: "BRIDGE_BUDGET_EXHAUSTED", missingEligible: pendingEligible };
  }
  return { ok: false, error: "BRIDGE_BOUNDARY_NOT_FOUND", missingEligible: pendingEligible };
}

export async function walkFreshFeedBridge(input: {
  fetchSec: (url: string) => Promise<SecFetchResult>;
  recoveredAccessions: ReadonlySet<string>;
  persistedAccessions: ReadonlySet<string>;
  /** Issuer identity keys (`sec:{accession}:{cik}:issuer`), not bare accessions. */
  persistedIssuerAccessions?: ReadonlySet<string>;
  expectedRevision: number;
  coverageEnd: string;
  classifyEntry?: (entry: SecFeedEntry) => BridgeFilingEligibility;
}): Promise<
  | { ok: true; evidence: FreshFeedBridgeEvidence; feed: SecFeedEntry[]; pagesFetched: number; page0Accessions: string[] }
  | { ok: false; error: string; missingEligible: string[]; feed: SecFeedEntry[]; pagesFetched: number; page0Accessions: string[] }
> {
  const entries: BridgeFeedEntry[] = [];
  const feed: SecFeedEntry[] = [];
  let page0Accessions: string[] = [];
  let previousPage: SecFeedEntry[] = [];
  for (let page = 0; page < SEC_RECOVERY_BRIDGE_MAX_PAGES; page += 1) {
    const res = await input.fetchSec(buildLatestFilingsAtomUrl(page * PAGE_STRIDE));
    if (!res.ok) return { ok: false, error: res.reason ?? "PROVIDER_ERROR", missingEligible: [], feed, pagesFetched: page, page0Accessions };
    const parsed = parseLatestFilingsAtom(res.text);
    if (parsed.length > SEC_LATEST_FILINGS_PAGE_SIZE) {
      return { ok: false, error: "BRIDGE_INCONSISTENT_PAGE", missingEligible: [], feed, pagesFetched: page + 1, page0Accessions };
    }
    if (page === 0 && parsed.length === 0) {
      return { ok: false, error: "BRIDGE_EMPTY_FEED", missingEligible: [], feed, pagesFetched: page + 1, page0Accessions };
    }
    if (page > 0 && parsed.length === 0) {
      return { ok: false, error: "BRIDGE_INCOMPLETE_MATERIAL", missingEligible: [], feed, pagesFetched: page + 1, page0Accessions };
    }
    let continuation = 0;
    if (page > 0) {
      // New filings can shift offsets between requests. Match the full shared prefix
      // to a suffix of the previous page before accepting any unseen records.
      const tail = previousPage[previousPage.length - 1];
      continuation = parsed.findIndex((entry, index) =>
        index >= BRIDGE_PAGE_OVERLAP - 1 && sameFiling(tail, entry) &&
        index < previousPage.length &&
        parsed.slice(0, index + 1).every((overlap, i) =>
          sameFiling(previousPage[previousPage.length - index - 1 + i], overlap)
        )
      ) + 1;
      if (continuation === 0 || continuation === parsed.length) {
        return { ok: false, error: "BRIDGE_INCONSISTENT_PAGE", missingEligible: [], feed, pagesFetched: page + 1, page0Accessions };
      }
    } else {
      page0Accessions = parsed.map((entry) => entry.accession_number);
    }
    previousPage = parsed;
    for (const entry of parsed.slice(continuation)) {
      feed.push(entry);
      entries.push({
        accession: entry.accession_number,
        form_type: entry.form_type,
        cik: entry.cik,
        eligibility: input.classifyEntry?.(entry),
      });
    }
    const evaluated = evaluateFreshFeedBridge({
      entries,
      recoveredAccessions: input.recoveredAccessions,
      persistedAccessions: input.persistedAccessions,
      persistedIssuerAccessions: input.persistedIssuerAccessions,
      pagesFetched: page + 1,
      exhaustedPageBudget: page + 1 >= SEC_RECOVERY_BRIDGE_MAX_PAGES,
      expectedRevision: input.expectedRevision,
      coverageEnd: input.coverageEnd,
    });
    if (evaluated.ok) return { ...evaluated, feed, pagesFetched: page + 1, page0Accessions };
    if (
      evaluated.error === "BRIDGE_ELIGIBLE_UNPERSISTED" ||
      evaluated.error === "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED" ||
      evaluated.error === "BRIDGE_UNRESOLVED_ISSUER" ||
      evaluated.error === "BRIDGE_BUDGET_EXHAUSTED"
    ) {
      return { ...evaluated, feed, pagesFetched: page + 1, page0Accessions };
    }
    if (parsed.length < SEC_LATEST_FILINGS_PAGE_SIZE) {
      return { ok: false, error: "BRIDGE_INCOMPLETE_MATERIAL", missingEligible: [], feed, pagesFetched: page + 1, page0Accessions };
    }
  }
  return { ok: false, error: "BRIDGE_BUDGET_EXHAUSTED", missingEligible: [], feed, pagesFetched: SEC_RECOVERY_BRIDGE_MAX_PAGES, page0Accessions };
}

export function freshAnchorsBoundToWalk(page0: readonly string[], proposed: readonly string[]): boolean {
  return page0.length === proposed.length && page0.every((accession, index) => accession === proposed[index]);
}

export function confirmEligiblePersistence(input: {
  requiredAccessions: readonly string[];
  expectedDedupeKeys: readonly string[];
  presentAccessions: ReadonlySet<string>;
  presentDedupeKeys: ReadonlySet<string>;
  unmappedAccessions: readonly string[];
}): { ok: true; persisted: string[] } | { ok: false; error: string; unaccounted: string[] } {
  if (input.unmappedAccessions.length > 0) {
    return { ok: false, error: "BRIDGE_PARTIAL_MAPPING", unaccounted: [...input.unmappedAccessions] };
  }
  const unaccounted = input.requiredAccessions.filter((accession) => !input.presentAccessions.has(accession));
  const missingKeys = input.expectedDedupeKeys.filter((key) => !input.presentDedupeKeys.has(key));
  if (unaccounted.length > 0 || missingKeys.length > 0) {
    return { ok: false, error: "BRIDGE_PARTIAL_WRITE", unaccounted };
  }
  return { ok: true, persisted: [...input.requiredAccessions] };
}
