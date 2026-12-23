import { earningsDedupeKey, type CatalystEventRow } from "../catalyst/contract.ts";
import { sanitizeSummary, type CatalystSummary, makeEmptySummary } from "../catalyst/sanitize.ts";
import type { IntelPublicWriteResult } from "./intel-distribution-public-write.ts";
import type { DistributionEvidenceProvenance } from "./intel-distribution-sec-provenance.ts";
import type { CatalystIntelStore } from "./persistence.ts";
import {
  assessIntelDistributionEligibility,
  type IntelDistributionEligibilityInput,
  type IntelDistributionRejectCode,
} from "./distribution-eligibility.ts";
import { earningsCalendarCollisionDates } from "./earnings-distribution-semantics.ts";
import {
  assessPublicFeedCollision,
  projectIntelToPublicCatalystRow,
  type PublicFeedCollisionResult,
} from "./distribution-projection.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

export const CATALYST_INTEL_DISTRIBUTION_WRITES_ENV = "CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED";

export interface IntelDistributionBundle {
  event: CanonicalEvent;
  tickers: readonly TickerLink[];
  evidence: readonly EvidenceRecord[];
  persistMetadata?: Record<string, unknown>;
  companyName?: string | null;
}

export interface IntelDistributionAuthorization {
  /** Explicit operator intent. Default false in all production paths. */
  operatorAuthorized: boolean;
  /** When true, upsert runs only if env CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED === "true". */
  enableWrites?: boolean;
  /** Set only after the collector verifies the enabled Polygon registry row and scoped gate. */
  polygonSourceId?: string;
}

export type IntelDistributionItemOutcome =
  | { status: "projected"; dedupe_key: string }
  | { status: "dry_run"; dedupe_key: string }
  | { status: "upserted"; dedupe_key: string }
  | { status: "write_failed"; dedupe_key: string; detail: string }
  | { status: "write_uncertain"; dedupe_key: string; detail: string }
  | { status: "rejected"; code: IntelDistributionRejectCode | "missing_event_date" | "missing_ticker" | "collision" | "writes_disabled"; detail: string | null }
  | { status: "skipped_collision"; dedupe_key: string; collision: PublicFeedCollisionResult }
  | { status: "duplicate"; dedupe_key: string; detail: string };

export interface IntelDistributionBatchResult {
  mode: "dry_run" | "write";
  summary: CatalystSummary & {
    eligible: number;
    projected: number;
    rejected: number;
    skipped_collision: number;
    duplicate: number;
    upserted: number;
  };
  items: IntelDistributionItemOutcome[];
}

function readsDistributionWritesEnabled(): boolean {
  try {
    const flag = Deno.env.get(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
    return flag === "true" || flag === "1";
  } catch {
    return false;
  }
}

export function resolveIntelDistributionWriteMode(
  authorization: IntelDistributionAuthorization,
): "dry_run" | "write" | "blocked" {
  if (!authorization.operatorAuthorized) return "dry_run";
  if (!authorization.enableWrites) return "dry_run";
  return authorization.polygonSourceId || readsDistributionWritesEnabled() ? "write" : "blocked";
}

export async function loadIntelDistributionBundle(
  store: CatalystIntelStore,
  eventId: string,
): Promise<IntelDistributionBundle | null> {
  const event = await store.getEvent(eventId);
  if (!event) return null;
  const [tickers, evidence] = await Promise.all([
    store.listTickers(eventId),
    store.listEvidence(eventId),
  ]);
  const facts = event.scoreComponents?.distribution_catalyst_facts;
  const persistMetadata =
    facts && typeof facts === "object" && !Array.isArray(facts)
      ? (facts as Record<string, unknown>)
      : undefined;
  return { event, tickers, evidence, persistMetadata };
}

export function evaluateIntelDistributionBundle(
  bundle: IntelDistributionBundle,
  ctx: {
    now: Date;
    existingPublicDedupeKeys?: ReadonlySet<string>;
    evidenceProvenance?: DistributionEvidenceProvenance;
  },
): IntelDistributionItemOutcome {
  const eligibilityInput: IntelDistributionEligibilityInput = {
    event: bundle.event,
    tickers: bundle.tickers,
    evidence: bundle.evidence,
    persistMetadata: bundle.persistMetadata,
    evidenceProvenance: ctx.evidenceProvenance,
    now: ctx.now,
  };

  const eligibility = assessIntelDistributionEligibility(eligibilityInput);
  if (!eligibility.eligible) {
    return {
      status: "rejected",
      code: eligibility.rejectCode ?? "unverified_insufficient",
      detail: eligibility.detail,
    };
  }

  const projected = projectIntelToPublicCatalystRow({
    event: bundle.event,
    tickers: bundle.tickers,
    evidence: bundle.evidence,
    persistMetadata: bundle.persistMetadata,
    companyName: bundle.companyName ?? null,
  });

  if (!projected.row) {
    return {
      status: "rejected",
      code: projected.rejectReason ?? "missing_event_date",
      detail: projected.rejectReason,
    };
  }

  const collision = assessPublicFeedCollision({
    projected: projected.row,
    existingDedupeKeys: ctx.existingPublicDedupeKeys ?? new Set<string>(),
    persistMetadata: bundle.persistMetadata,
    earningsCalendarDates: bundle.event.eventType === "EARNINGS"
      ? earningsCalendarCollisionDates({
        projectedEventDate: projected.row.event_date,
        event: bundle.event,
      })
      : undefined,
  });

  if (collision.action === "reject_intel_ambiguous_sec") {
    return {
      status: "rejected",
      code: "collision",
      detail: collision.reason,
    };
  }

  if (collision.action === "skip_intel_preserve_existing" && collision.reason === "duplicate_public_dedupe_key") {
    return {
      status: "duplicate",
      dedupe_key: projected.row.dedupe_key,
      detail: collision.reason,
    };
  }

  if (collision.action === "skip_intel_preserve_existing") {
    return {
      status: "skipped_collision",
      dedupe_key: projected.row.dedupe_key,
      collision,
    };
  }

  return { status: "projected", dedupe_key: projected.row.dedupe_key };
}

export function projectIntelDistributionRow(
  bundle: IntelDistributionBundle,
  ctx: { now: Date },
): CatalystEventRow | null {
  const outcome = evaluateIntelDistributionBundle(bundle, { ...ctx, existingPublicDedupeKeys: new Set() });
  if (outcome.status !== "projected" && outcome.status !== "dry_run") return null;
  const projected = projectIntelToPublicCatalystRow({
    event: bundle.event,
    tickers: bundle.tickers,
    evidence: bundle.evidence,
    persistMetadata: bundle.persistMetadata,
    companyName: bundle.companyName ?? null,
  });
  return projected.row;
}

export async function runIntelDistributionBatch(input: {
  bundles: readonly IntelDistributionBundle[];
  now: Date;
  authorization: IntelDistributionAuthorization;
  existingPublicDedupeKeys?: Set<string>;
  evidenceProvenanceFor?: (bundle: IntelDistributionBundle) => DistributionEvidenceProvenance;
  upsert?: (rows: CatalystEventRow[]) => Promise<IntelPublicWriteResult>;
}): Promise<IntelDistributionBatchResult> {
  const writeMode = resolveIntelDistributionWriteMode(input.authorization);
  const summary = {
    ...makeEmptySummary(),
    eligible: 0,
    projected: 0,
    rejected: 0,
    skipped_collision: 0,
    duplicate: 0,
    upserted: 0,
  };
  const items: IntelDistributionItemOutcome[] = [];
  const pendingWrites: { row: CatalystEventRow; itemIndex: number }[] = [];

  const seenKeys = input.existingPublicDedupeKeys ?? new Set<string>();

  for (const bundle of input.bundles) {
    const polygonSourceId = input.authorization.polygonSourceId;
    if (polygonSourceId && (bundle.evidence.length === 0 ||
      bundle.evidence.some((row) => row.sourceId !== polygonSourceId))) {
      summary.rejected += 1;
      items.push({ status: "rejected", code: "writes_disabled", detail: "polygon_source_mismatch" });
      continue;
    }
    const outcome = evaluateIntelDistributionBundle(bundle, {
      now: input.now,
      existingPublicDedupeKeys: seenKeys,
      evidenceProvenance: input.evidenceProvenanceFor?.(bundle),
    });

    if (outcome.status === "rejected") {
      summary.rejected += 1;
      items.push(outcome);
      continue;
    }
    if (outcome.status === "duplicate") {
      summary.duplicate += 1;
      items.push(outcome);
      continue;
    }
    if (outcome.status === "skipped_collision") {
      summary.skipped_collision += 1;
      items.push(outcome);
      continue;
    }

    summary.eligible += 1;
    summary.projected += 1;

    const row = projectIntelDistributionRow(bundle, { now: input.now });
    if (!row) {
      summary.rejected += 1;
      summary.projected -= 1;
      items.push({ status: "rejected", code: "missing_event_date", detail: "projection_failed" });
      continue;
    }
    seenKeys.add(row.dedupe_key);
    if (row.event_type === "earnings") {
      seenKeys.add(earningsDedupeKey(row.symbol, row.event_date));
    }

    if (writeMode === "write") {
      if (!input.upsert) {
        summary.rejected += 1;
        summary.projected -= 1;
        items.push({
          status: "rejected",
          code: "writes_disabled",
          detail: "missing_upsert_callback",
        });
        continue;
      }
      const itemIndex = items.length;
      items.push({ status: "projected", dedupe_key: row.dedupe_key });
      pendingWrites.push({ row, itemIndex });
    } else if (writeMode === "blocked" && input.authorization.enableWrites) {
      items.push({
        status: "rejected",
        code: "writes_disabled",
        detail: CATALYST_INTEL_DISTRIBUTION_WRITES_ENV,
      });
      summary.rejected += 1;
      summary.projected -= 1;
    } else {
      items.push({ status: "dry_run", dedupe_key: row.dedupe_key });
    }
  }

  if (writeMode === "write" && pendingWrites.length > 0 && input.upsert) {
    let confirmation: IntelPublicWriteResult;
    try {
      confirmation = await input.upsert(pendingWrites.map((entry) => entry.row));
    } catch {
      confirmation = {
        blocking: true,
        rows: pendingWrites.map((entry) => ({
          dedupeKey: entry.row.dedupe_key,
          status: "uncertain" as const,
          detail: "upsert_callback_threw",
        })),
      };
    }
    const byKey = new Map(confirmation.rows.map((row) => [row.dedupeKey, row]));
    for (const { itemIndex, row } of pendingWrites) {
      const found = byKey.get(row.dedupe_key);
      if (found?.status === "confirmed") {
        items[itemIndex] = { status: "upserted", dedupe_key: row.dedupe_key };
        summary.upserted += 1;
        continue;
      }
      summary.rejected += 1;
      if (found?.status === "failed") {
        items[itemIndex] = {
          status: "write_failed",
          dedupe_key: row.dedupe_key,
          detail: found.detail ?? "upsert_failed",
        };
        continue;
      }
      items[itemIndex] = {
        status: "write_uncertain",
        dedupe_key: row.dedupe_key,
        detail: found?.detail ?? "write_confirmation_missing",
      };
    }
  }

  const base = sanitizeSummary({
    ...makeEmptySummary(),
    events_rejected: summary.rejected,
    events_upserted: summary.upserted,
  });

  return {
    mode: writeMode === "write" ? "write" : "dry_run",
    summary: {
      ...base,
      eligible: summary.eligible,
      projected: summary.projected,
      rejected: summary.rejected,
      skipped_collision: summary.skipped_collision,
      duplicate: summary.duplicate,
      upserted: summary.upserted,
    },
    items,
  };
}
