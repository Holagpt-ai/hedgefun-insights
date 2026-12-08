/**
 * Deterministic intel distribution readiness (observation → ready).
 * SEC events are frozen in this path; promotion never weakens attribution.
 */

import type { DistributionEvidenceProvenance } from "./intel-distribution-sec-provenance.ts";
import type { IntelDistributionBundle } from "./distribution-bridge.ts";
import type { CatalystSourceType } from "./types.ts";
import {
  assessIntelDistributionEligibility,
} from "./distribution-eligibility.ts";
import type { EnvReader } from "./http.ts";
import type { CatalystIntelStore } from "./persistence.ts";
import {
  classifyEvidenceProvenance,
  loadEvidenceSourceTypeMap,
} from "./intel-distribution-sec-provenance.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

export const CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENV =
  "CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED";

export function readinessPersistAuthorized(env: EnvReader): boolean {
  const raw = env(CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENV);
  return raw === "1" || raw === "true";
}

export const INTEL_DISTRIBUTION_READINESS_LOG_KEY = "distribution_readiness_v1";

export type IntelDistributionReadinessRejectCode =
  | "already_ready"
  | "sec_frozen"
  | "evidence_provenance_unestablished"
  | "blocked_verification"
  | "distribution_ineligible"
  | "observation_only";

export interface IntelDistributionReadinessInput {
  event: CanonicalEvent;
  tickers: readonly TickerLink[];
  evidence: readonly EvidenceRecord[];
  persistMetadata?: Record<string, unknown>;
  sourceType?: CatalystSourceType;
  evidenceProvenance?: DistributionEvidenceProvenance;
  now: Date;
}

export interface IntelDistributionReadinessAssessment {
  promote: boolean;
  rejectCode: IntelDistributionReadinessRejectCode | null;
  detail: string | null;
}

const PROMOTABLE_VERIFICATION = new Set<CanonicalEvent["verificationState"]>([
  "VERIFIED_PRIMARY",
  "VERIFIED_MULTI_SOURCE",
  "REPORTED",
]);

function secFrozen(input: IntelDistributionReadinessInput): boolean {
  if (input.evidenceProvenance === "sec_derived") return true;
  if (input.sourceType === "SEC_FILINGS") return true;
  return input.event.eventType === "SEC_FILING";
}

export function assessIntelDistributionReadiness(
  input: IntelDistributionReadinessInput,
): IntelDistributionReadinessAssessment {
  if (input.evidenceProvenance === "unestablished" || input.evidenceProvenance == null) {
    return {
      promote: false,
      rejectCode: "evidence_provenance_unestablished",
      detail: "evidence_source_unresolved",
    };
  }
  if (secFrozen(input)) {
    return { promote: false, rejectCode: "sec_frozen", detail: "sec_recovery_frozen" };
  }
  if (input.event.distributionStatus === "ready") {
    return { promote: false, rejectCode: "already_ready", detail: null };
  }
  if (!PROMOTABLE_VERIFICATION.has(input.event.verificationState)) {
    return {
      promote: false,
      rejectCode: "blocked_verification",
      detail: input.event.verificationState,
    };
  }

  const asReady: CanonicalEvent = { ...input.event, distributionStatus: "ready" };
  const eligibility = assessIntelDistributionEligibility({
    event: asReady,
    tickers: input.tickers,
    evidence: input.evidence,
    persistMetadata: input.persistMetadata,
    evidenceProvenance: input.evidenceProvenance,
    now: input.now,
  });

  if (!eligibility.eligible) {
    return {
      promote: false,
      rejectCode: eligibility.rejectCode === "distribution_observation_only"
        ? "observation_only"
        : "distribution_ineligible",
      detail: eligibility.detail ?? eligibility.rejectCode,
    };
  }

  return { promote: true, rejectCode: null, detail: null };
}

export function applyIntelDistributionReadinessPromotion(
  input: IntelDistributionReadinessInput,
): IntelDistributionReadinessAssessment {
  const assessment = assessIntelDistributionReadiness(input);
  if (!assessment.promote) return assessment;

  input.event.distributionStatus = "ready";
  input.event.scoreComponents = {
    ...input.event.scoreComponents,
    [INTEL_DISTRIBUTION_READINESS_LOG_KEY]: {
      promoted_at: input.now.toISOString(),
      from: "observation",
      detail: "eligibility_passed",
    },
  };
  return assessment;
}

export async function runIntelDistributionReadinessBatch(input: {
  store: CatalystIntelStore;
  eventIds: readonly string[];
  now: Date;
  sourceType?: CatalystSourceType;
  dryRun?: boolean;
  sourceTypeById?: ReadonlyMap<string, CatalystSourceType> | null;
}): Promise<{
  evaluated: number;
  promoted: number;
  rejected: number;
  rejections: Array<{ eventId: string; code: string | null; detail: string | null }>;
}> {
  const rejections: Array<{ eventId: string; code: string | null; detail: string | null }> = [];
  let promoted = 0;
  let rejected = 0;
  let evaluated = 0;
  const sourceTypeById = input.sourceTypeById === undefined
    ? await loadEvidenceSourceTypeMap(input.store)
    : input.sourceTypeById;

  for (const eventId of input.eventIds) {
    const event = await input.store.getEvent(eventId);
    if (!event) continue;
    evaluated += 1;
    const [tickers, evidence] = await Promise.all([
      input.store.listTickers(eventId),
      input.store.listEvidence(eventId),
    ]);
    const facts = event.scoreComponents?.distribution_catalyst_facts;
    const persistMetadata =
      facts && typeof facts === "object" && !Array.isArray(facts)
        ? (facts as Record<string, unknown>)
        : undefined;

    const readinessInput: IntelDistributionReadinessInput = {
      event,
      tickers,
      evidence,
      persistMetadata,
      sourceType: input.sourceType,
      evidenceProvenance: sourceTypeById
        ? classifyEvidenceProvenance(evidence, sourceTypeById)
        : "unestablished",
      now: input.now,
    };

    const assessment = assessIntelDistributionReadiness(readinessInput);
    if (assessment.promote) {
      promoted += 1;
      if (!input.dryRun) {
        applyIntelDistributionReadinessPromotion(readinessInput);
        await input.store.updateEvent(event);
      }
    } else {
      rejected += 1;
      rejections.push({
        eventId,
        code: assessment.rejectCode,
        detail: assessment.detail,
      });
    }
  }

  return { evaluated, promoted, rejected, rejections };
}

/** In-memory readiness projection for distribution dry runs (no store mutation). */
export function projectIntelDistributionBundleReadiness(
  bundle: IntelDistributionBundle,
  input: {
    sourceType?: CatalystSourceType;
    now: Date;
    evidenceProvenance?: DistributionEvidenceProvenance;
  },
): IntelDistributionBundle {
  const evidenceProvenance = input.evidenceProvenance ?? "unestablished";
  if (bundle.event.distributionStatus === "ready" && evidenceProvenance === "non_sec") {
    return bundle;
  }

  const facts = bundle.event.scoreComponents?.distribution_catalyst_facts;
  const persistMetadata =
    facts && typeof facts === "object" && !Array.isArray(facts)
      ? (facts as Record<string, unknown>)
      : bundle.persistMetadata;

  const assessment = assessIntelDistributionReadiness({
    event: bundle.event,
    tickers: bundle.tickers,
    evidence: bundle.evidence,
    persistMetadata,
    sourceType: input.sourceType,
    evidenceProvenance,
    now: input.now,
  });

  if (!assessment.promote) return bundle;

  return {
    ...bundle,
    event: { ...bundle.event, distributionStatus: "ready" },
  };
}