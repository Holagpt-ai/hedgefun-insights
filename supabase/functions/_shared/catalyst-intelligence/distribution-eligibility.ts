import type { DistributionEvidenceProvenance } from "./intel-distribution-sec-provenance.ts";
import type {
  CanonicalEvent,
  EvidenceRecord,
  IntelEventType,
  LifecycleState,
  TickerLink,
  VerificationState,
} from "./types.ts";
import {
  distributionEventUsesEarningsDisposition,
  resolveDistributionEarningsDisposition,
} from "./earnings-distribution-semantics.ts";
import { resolvePrimaryDistributionTicker } from "./distribution-ticker.ts";

export const INTEL_DISTRIBUTION_REJECT_CODES = [
  "distribution_observation_only",
  "unresolved_ticker",
  "invalidated_lifecycle",
  "invalidated_verification",
  "conflicting_verification",
  "unverified_insufficient",
  "evidence_conflict",
  "no_provenance",
  "sec_evidence_frozen",
  "evidence_provenance_unestablished",
  "schedule_only_calendar",
  "future_schedule_not_announced",
  "routine_observation",
  "missing_event_date",
] as const;

export type IntelDistributionRejectCode = (typeof INTEL_DISTRIBUTION_REJECT_CODES)[number];

export interface IntelDistributionEligibilityInput {
  event: CanonicalEvent;
  tickers: readonly TickerLink[];
  evidence: readonly EvidenceRecord[];
  /** Persisted adapter metadata (earnings_disposition, calendar_only, etc.). */
  persistMetadata?: Record<string, unknown>;
  /** Required on distribution paths. Omitted only by legacy unit callers. */
  evidenceProvenance?: DistributionEvidenceProvenance;
  now: Date;
}

export interface IntelDistributionEligibility {
  eligible: boolean;
  rejectCode: IntelDistributionRejectCode | null;
  detail: string | null;
}

const BLOCKED_VERIFICATION: ReadonlySet<VerificationState> = new Set([
  "UNVERIFIED",
  "CONFLICTING",
  "INVALIDATED",
]);

const SCHEDULE_ONLY_LIFECYCLE: ReadonlySet<LifecycleState> = new Set([
  "discovered",
  "scheduled",
  "approaching",
]);

const CALENDAR_HEAVY_TYPES: ReadonlySet<IntelEventType> = new Set([
  "EARNINGS",
  "INVESTOR_EVENT",
  "CONFERENCE",
]);


function hasProvenance(evidence: readonly EvidenceRecord[]): boolean {
  return evidence.some((row) => {
    const url = row.canonicalUrl?.trim() ?? "";
    if (url.startsWith("https://")) return true;
    const pub = row.publishedAt?.trim() ?? "";
    return pub.length > 0 && Number.isFinite(Date.parse(pub));
  });
}

function metadataFlag(metadata: Record<string, unknown>, key: string): boolean {
  return metadata[key] === true;
}

function metadataString(metadata: Record<string, unknown>, key: string): string | null {
  const raw = metadata[key];
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function isFutureScheduleOnly(input: IntelDistributionEligibilityInput): boolean {
  const { event, persistMetadata = {} } = input;

  if (metadataFlag(persistMetadata, "calendar_only")) return true;

  if (!CALENDAR_HEAVY_TYPES.has(event.eventType)) return false;
  if (!SCHEDULE_ONLY_LIFECYCLE.has(event.lifecycle)) return false;

  const scheduledMs = event.scheduledStartAt
    ? Date.parse(event.scheduledStartAt)
    : event.scheduledDate
    ? Date.parse(`${event.scheduledDate}T12:00:00.000Z`)
    : NaN;
  if (!Number.isFinite(scheduledMs)) return false;
  return scheduledMs > input.now.getTime();
}

export function assessIntelDistributionEligibility(
  input: IntelDistributionEligibilityInput,
): IntelDistributionEligibility {
  const { event, evidence } = input;

  if (input.evidenceProvenance === "sec_derived" || event.eventType === "SEC_FILING") {
    return {
      eligible: false,
      rejectCode: "sec_evidence_frozen",
      detail: "sec_recovery_frozen",
    };
  }
  if (input.evidenceProvenance === "unestablished") {
    return {
      eligible: false,
      rejectCode: "evidence_provenance_unestablished",
      detail: "evidence_source_unresolved",
    };
  }

  if (event.distributionStatus !== "ready") {
    return {
      eligible: false,
      rejectCode: "distribution_observation_only",
      detail: "distribution_status_not_ready",
    };
  }

  if (event.lifecycle === "invalidated") {
    return {
      eligible: false,
      rejectCode: "invalidated_lifecycle",
      detail: event.lifecycle,
    };
  }

  if (event.verificationState === "INVALIDATED") {
    return {
      eligible: false,
      rejectCode: "invalidated_verification",
      detail: event.verificationState,
    };
  }

  if (event.verificationState === "CONFLICTING" || evidence.some((row) => row.conflict)) {
    return {
      eligible: false,
      rejectCode: event.verificationState === "CONFLICTING" ? "conflicting_verification" : "evidence_conflict",
      detail: "conflicting_attribution_or_schedule",
    };
  }

  if (BLOCKED_VERIFICATION.has(event.verificationState)) {
    return {
      eligible: false,
      rejectCode: "unverified_insufficient",
      detail: event.verificationState,
    };
  }

  const primary = resolvePrimaryDistributionTicker(input.tickers);
  if (!primary) {
    return { eligible: false, rejectCode: "unresolved_ticker", detail: "missing_primary_ticker" };
  }

  if (!hasProvenance(evidence)) {
    return { eligible: false, rejectCode: "no_provenance", detail: "no_url_or_published_at" };
  }

  if (event.eventSubtype === "market_commentary") {
    return { eligible: false, rejectCode: "routine_observation", detail: event.eventSubtype };
  }

  const meta = input.persistMetadata ?? {};
  if (metadataFlag(meta, "calendar_only")) {
    return { eligible: false, rejectCode: "schedule_only_calendar", detail: "calendar_only" };
  }

  const earningsDisposition = distributionEventUsesEarningsDisposition(event.eventType, meta)
    ? resolveDistributionEarningsDisposition(event, meta)
    : null;
  if (earningsDisposition === "schedule_announced") {
    return {
      eligible: false,
      rejectCode: "schedule_only_calendar",
      detail: "earnings_schedule_announced",
    };
  }

  if (event.eventType === "EARNINGS" && earningsDisposition !== "results_reported") {
    return {
      eligible: false,
      rejectCode: "schedule_only_calendar",
      detail: "earnings_not_results_reported",
    };
  }

  if (isFutureScheduleOnly(input)) {
    return {
      eligible: false,
      rejectCode: "future_schedule_not_announced",
      detail: "scheduled_future_without_announcement",
    };
  }

  return { eligible: true, rejectCode: null, detail: null };
}
