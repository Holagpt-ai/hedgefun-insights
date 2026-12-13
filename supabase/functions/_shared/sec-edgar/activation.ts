// V1B activation controls: request-mode contract and write-enable gate.
// Endpoints, form lists, and rate limits are server-fixed and not caller-overridable.

export const SEC_SYNC_MAX_BODY_BYTES = 256;
export const SEC_EDGAR_WRITE_ENABLED_VALUE = "true";
/** Wall-clock budget for one sync invocation (SEC walk + DB). */
export const SEC_SYNC_MAX_RUN_DURATION_MS = 120_000;
/** Lease TTL while a run holds the single-flight lock. */
export const SEC_SYNC_LEASE_TTL_SECONDS = 900;

export type SecSyncMode = "dry_run" | "write";

export type SecModeParseResult =
  | { ok: true; mode: SecSyncMode }
  | { ok: false; reason: "VALIDATION_ERROR" };

const ALLOWED_KEYS = new Set(["mode"]);

/**
 * The SEC operating calendar is not derived from the NYSE/Nasdaq market calendar.
 * Stocksist must not use its market-open calendar as the authority for whether
 * SEC discovery should run. Provider unavailability is handled as a normal
 * SEC response/failure.
 */
export function shouldSkipSecDiscoveryForMarketHoliday(
  _isMarketHoliday: boolean,
): boolean {
  return false;
}

export function isSecEdgarWriteEnabled(envValue: string | undefined | null): boolean {
  return envValue === SEC_EDGAR_WRITE_ENABLED_VALUE;
}

export function parseSecSyncRequestBody(raw: string | null | undefined): SecModeParseResult {
  const text = typeof raw === "string" ? raw : "";
  if (new TextEncoder().encode(text).length > SEC_SYNC_MAX_BODY_BYTES) {
    return { ok: false, reason: "VALIDATION_ERROR" };
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) return { ok: true, mode: "dry_run" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, reason: "VALIDATION_ERROR" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "VALIDATION_ERROR" };
  }

  const obj = parsed as Record<string, unknown>;
  const keys = Object.keys(obj);
  if (keys.some((k) => !ALLOWED_KEYS.has(k))) {
    return { ok: false, reason: "VALIDATION_ERROR" };
  }
  if (!Object.prototype.hasOwnProperty.call(obj, "mode")) {
    return { ok: true, mode: "dry_run" };
  }
  if (obj.mode === "dry_run" || obj.mode === "write") {
    return { ok: true, mode: obj.mode };
  }
  return { ok: false, reason: "VALIDATION_ERROR" };
}

export function countIncludedForms(
  formTypes: readonly string[],
  included: ReadonlySet<string>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const form of formTypes) {
    if (!included.has(form)) continue;
    out[form] = (out[form] ?? 0) + 1;
  }
  return out;
}

export type CheckpointStatusLabel =
  | "absent"
  | "bootstrapped"
  | "boundary_reached"
  | "gap"
  | "inconsistent"
  | "conflict"
  | "write_failed";

export interface SecActivationSummary {
  mode: SecSyncMode;
  run_id: string;
  run_status: "ok" | "error" | "lease_busy" | "paused" | "write_disabled";
  started_at: string;
  finished_at: string;
  duration_ms: number;
  consecutive_failures: number;
  ingestion_paused: boolean;
  auto_pause_applied: boolean;
  checkpoint_revision: number | null;
  last_success_at: string | null;
  checkpoint_present: boolean;
  checkpoint_status: CheckpointStatusLabel;
  checkpoint_boundary_reached: boolean;
  pages_fetched: number;
  entries_scanned: number;
  page_size: number;
  feed_entries_read: number;
  relevant_forms_found: number;
  mapped_issuers: number;
  unmapped_issuers: number;
  rows_validated: number;
  rows_existing: number;
  rows_would_insert: number;
  rows_upserted: number;
  rows_skipped_existing: number;
  rows_skipped_invalidated: number;
  rows_rejected: number;
  rows_attribution_unattributed: number;
  issuer_only_filings?: number;
  sec_requests: number;
  forms_found: Record<string, number>;
  provider_error_code: string | null;
}

export function sanitizeActivationSummary(input: SecActivationSummary): SecActivationSummary {
  const nn = (n: number) =>
    (typeof n === "number" && Number.isFinite(n) && n >= 0) ? Math.floor(n) : 0;
  const forms: Record<string, number> = {};
  for (const [k, v] of Object.entries(input.forms_found ?? {})) {
    if (typeof k === "string" && k.length > 0 && k.length <= 16) forms[k] = nn(v);
  }
  const status = input.checkpoint_status;
  const safeStatus: CheckpointStatusLabel =
    status === "bootstrapped" ||
      status === "boundary_reached" ||
      status === "gap" ||
      status === "inconsistent" ||
      status === "conflict" ||
      status === "write_failed"
      ? status
      : "absent";
  const runStatus = input.run_status;
  const safeRunStatus: SecActivationSummary["run_status"] =
    runStatus === "ok" || runStatus === "error" || runStatus === "lease_busy" ||
      runStatus === "paused" || runStatus === "write_disabled"
      ? runStatus
      : "error";
  const providerErr = input.provider_error_code;
  const safeProviderErr =
    typeof providerErr === "string" && providerErr.length > 0 && providerErr.length <= 32
      ? providerErr
      : null;
  return {
    mode: input.mode === "write" ? "write" : "dry_run",
    run_id: typeof input.run_id === "string" && input.run_id.length > 0 ? input.run_id : "unknown",
    run_status: safeRunStatus,
    started_at: typeof input.started_at === "string" ? input.started_at : "",
    finished_at: typeof input.finished_at === "string" ? input.finished_at : "",
    duration_ms: nn(input.duration_ms),
    consecutive_failures: nn(input.consecutive_failures),
    ingestion_paused: input.ingestion_paused === true,
    auto_pause_applied: input.auto_pause_applied === true,
    checkpoint_revision: typeof input.checkpoint_revision === "number" &&
        Number.isInteger(input.checkpoint_revision) && input.checkpoint_revision >= 0
      ? input.checkpoint_revision
      : null,
    last_success_at: typeof input.last_success_at === "string" ? input.last_success_at : null,
    checkpoint_present: input.checkpoint_present === true,
    checkpoint_status: safeStatus,
    checkpoint_boundary_reached: input.checkpoint_boundary_reached === true,
    pages_fetched: nn(input.pages_fetched),
    entries_scanned: nn(input.entries_scanned),
    page_size: 100,
    feed_entries_read: nn(input.feed_entries_read),
    relevant_forms_found: nn(input.relevant_forms_found),
    mapped_issuers: nn(input.mapped_issuers),
    unmapped_issuers: nn(input.unmapped_issuers),
    rows_validated: nn(input.rows_validated),
    rows_existing: nn(input.rows_existing),
    rows_would_insert: nn(input.rows_would_insert),
    rows_upserted: nn(input.rows_upserted),
    rows_skipped_existing: nn(input.rows_skipped_existing),
    rows_skipped_invalidated: nn(input.rows_skipped_invalidated),
    rows_rejected: nn(input.rows_rejected),
    rows_attribution_unattributed: nn(input.rows_attribution_unattributed),
    issuer_only_filings: nn(input.issuer_only_filings ?? 0),
    sec_requests: nn(input.sec_requests),
    forms_found: forms,
    provider_error_code: safeProviderErr,
  };
}
