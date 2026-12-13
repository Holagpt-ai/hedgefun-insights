import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Maximum `.in(...)` keys per PostgREST request for SEC gap recovery lookups. */
export const GAP_RECOVERY_LOOKUP_MAX_KEYS_PER_BATCH = 100;

/**
 * Conservative encoded-size ceiling for the `.in(filter)` payload (JSON array of strings).
 * Production Oct 27–28 failures correlated with ~500-key dedupe batches (ISS-052).
 */
export const GAP_RECOVERY_LOOKUP_MAX_ENCODED_IN_FILTER_BYTES = 12_000;

export const GAP_RECOVERY_ACCESSION_RANGE_PAGE_SIZE = 1000;

export type GapRecoveryLookupOperation =
  | "dedupe_key_lookup"
  | "accession_presence_lookup"
  | "accession_range_lookup";

export type GapRecoveryLookupDiagnostic = {
  operation: GapRecoveryLookupOperation;
  partition_date: string | null;
  batch_number: number;
  key_count: number;
  approximate_encoded_filter_bytes: number;
  error_category: "database" | "transport" | "request_size" | "unknown";
  http_status: number | null;
  message_sanitized: string;
};

let lookupContext: { partition_date: string | null } = { partition_date: null };
let lastLookupDiagnostic: GapRecoveryLookupDiagnostic | null = null;

export function setGapRecoveryLookupContext(ctx: { partition_date: string | null }): void {
  lookupContext = { partition_date: ctx.partition_date };
}

export function clearGapRecoveryLookupContext(): void {
  lookupContext = { partition_date: null };
}

export function peekGapRecoveryLookupDiagnostic(): GapRecoveryLookupDiagnostic | null {
  return lastLookupDiagnostic;
}

export function recordGapRecoveryLookupDiagnostic(diagnostic: GapRecoveryLookupDiagnostic): void {
  lastLookupDiagnostic = diagnostic;
  console.error(JSON.stringify({ sec_gap_recovery_lookup: diagnostic }));
}

export function uniqueNonemptyLookupKeys(keys: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of keys) {
    if (typeof raw !== "string") continue;
    const key = raw.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

export function approximateEncodedInFilterBytes(keys: readonly string[]): number {
  if (keys.length === 0) return 2;
  let bytes = 2;
  for (let i = 0; i < keys.length; i++) {
    if (i > 0) bytes += 1;
    bytes += new TextEncoder().encode(JSON.stringify(keys[i])).length;
  }
  return bytes;
}

export function splitLookupKeysIntoBatches(keys: readonly string[]): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let currentBytes = 2;
  for (const key of keys) {
    const keyBytes = new TextEncoder().encode(JSON.stringify(key)).length;
    const nextBytes = current.length === 0 ? 2 + keyBytes : currentBytes + 1 + keyBytes;
    const exceedsCount = current.length >= GAP_RECOVERY_LOOKUP_MAX_KEYS_PER_BATCH;
    const exceedsBytes = current.length > 0 && nextBytes > GAP_RECOVERY_LOOKUP_MAX_ENCODED_IN_FILTER_BYTES;
    if (exceedsCount || exceedsBytes) {
      batches.push(current);
      current = [key];
      currentBytes = 2 + keyBytes;
      continue;
    }
    current.push(key);
    currentBytes = nextBytes;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

function sanitizeLookupMessage(message: string): string {
  return message
    .slice(0, 200)
    .replace(/Bearer\s+\S+/gi, "[redacted]")
    .replace(/apikey=\S+/gi, "apikey=[redacted]");
}

export function classifyGapRecoveryLookupError(error: unknown): {
  category: GapRecoveryLookupDiagnostic["error_category"];
  httpStatus: number | null;
  message: string;
} {
  if (!error || typeof error !== "object") {
    return { category: "unknown", httpStatus: null, message: "unknown_error" };
  }
  const e = error as Record<string, unknown>;
  const message = String(e.message ?? e.details ?? e.hint ?? "database_error");
  const lower = message.toLowerCase();
  const httpStatus = typeof e.status === "number"
    ? e.status
    : typeof e.statusCode === "number"
      ? e.statusCode
      : null;
  if (
    httpStatus === 414
    || httpStatus === 413
    || lower.includes("uri too long")
    || lower.includes("request too large")
    || lower.includes("payload too large")
    || lower.includes("query string")
  ) {
    return { category: "request_size", httpStatus, message: sanitizeLookupMessage(message) };
  }
  if (lower.includes("statement timeout") || lower.includes("canceling statement")) {
    return { category: "database", httpStatus, message: sanitizeLookupMessage(message) };
  }
  if (lower.includes("fetch failed") || lower.includes("network") || lower.includes("timeout")) {
    return { category: "transport", httpStatus, message: sanitizeLookupMessage(message) };
  }
  return { category: "database", httpStatus, message: sanitizeLookupMessage(message) };
}

type InQueryBuilder = {
  select: (columns: string) => InQueryBuilder;
  eq: (column: string, value: string) => InQueryBuilder;
  in: (column: string, values: string[]) => Promise<{ data: unknown; error: unknown }>;
};

export async function selectCatalystRowsByInBatches(
  supabase: SupabaseClient,
  operation: GapRecoveryLookupOperation,
  selectColumns: string,
  inColumn: string,
  keys: readonly string[],
  applyBaseFilters: (query: InQueryBuilder) => InQueryBuilder,
): Promise<Array<Record<string, unknown>> | null> {
  const uniqueKeys = uniqueNonemptyLookupKeys(keys);
  if (uniqueKeys.length === 0) return [];

  const batches = splitLookupKeysIntoBatches(uniqueKeys);
  const rows: Array<Record<string, unknown>> = [];

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    const batch = batches[batchIndex];
    const batchNumber = batchIndex + 1;
    const encodedBytes = approximateEncodedInFilterBytes(batch);
    const base = supabase.from("catalyst_events").select(selectColumns) as unknown as InQueryBuilder;
    const { data, error } = await applyBaseFilters(base).in(inColumn, batch);
    if (error) {
      const classified = classifyGapRecoveryLookupError(error);
      recordGapRecoveryLookupDiagnostic({
        operation,
        partition_date: lookupContext.partition_date,
        batch_number: batchNumber,
        key_count: batch.length,
        approximate_encoded_filter_bytes: encodedBytes,
        error_category: classified.category,
        http_status: classified.httpStatus,
        message_sanitized: classified.message,
      });
      return null;
    }
    for (const raw of (data ?? []) as Array<Record<string, unknown>>) {
      rows.push(raw);
    }
  }
  return rows;
}

type RangeQueryBuilder = {
  select: (columns: string) => RangeQueryBuilder;
  eq: (column: string, value: string) => RangeQueryBuilder;
  gte: (column: string, value: string) => RangeQueryBuilder;
  lte: (column: string, value: string) => RangeQueryBuilder;
  order: (column: string, options: { ascending: boolean }) => RangeQueryBuilder;
  range: (from: number, to: number) => Promise<{ data: unknown; error: unknown }>;
};

export async function selectAccessionsInFilingDateRange(
  supabase: SupabaseClient,
  start: string,
  end: string,
): Promise<Set<string> | null> {
  const present = new Set<string>();
  let offset = 0;
  let batchNumber = 0;
  while (true) {
    batchNumber += 1;
    const from = offset;
    const to = offset + GAP_RECOVERY_ACCESSION_RANGE_PAGE_SIZE - 1;
    const query = supabase
      .from("catalyst_events")
      .select("provider_article_id") as unknown as RangeQueryBuilder;
    const { data, error } = await query
      .eq("provider", "sec_edgar")
      .gte("event_date", start)
      .lte("event_date", end)
      .order("provider_article_id", { ascending: true })
      .range(from, to);
    if (error) {
      const classified = classifyGapRecoveryLookupError(error);
      recordGapRecoveryLookupDiagnostic({
        operation: "accession_range_lookup",
        partition_date: lookupContext.partition_date,
        batch_number: batchNumber,
        key_count: 0,
        approximate_encoded_filter_bytes: 0,
        error_category: classified.category,
        http_status: classified.httpStatus,
        message_sanitized: classified.message,
      });
      return null;
    }
    const page = (data ?? []) as Array<{ provider_article_id?: unknown }>;
    for (const row of page) {
      if (typeof row.provider_article_id === "string") present.add(row.provider_article_id);
    }
    if (page.length < GAP_RECOVERY_ACCESSION_RANGE_PAGE_SIZE) break;
    offset += GAP_RECOVERY_ACCESSION_RANGE_PAGE_SIZE;
  }
  return present;
}