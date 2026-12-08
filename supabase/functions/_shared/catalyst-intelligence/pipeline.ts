import type { AttributionIndex } from "./attribution-index.ts";
import { attributionDiagnostics } from "./attribution-reasons.ts";
import { attributeCandidate } from "./attribution.ts";
import { classifyCandidate } from "./classification.ts";
import { isUniqueConflict } from "./conflicts.ts";
import { ItemIngestError } from "./item-ingest-error.ts";
import { findDuplicateEvent, logicalEventLockKey } from "./dedupe.ts";
import { schedulesMateriallyConflict } from "./evidence-schedule-conflict.ts";
import { evidenceRole } from "./evidence.ts";
import { assessMateriality, timingUrgency } from "./impact.ts";
import {
  advanceForAnnouncement,
  appendLifecycle,
  applyScheduleClock,
} from "./lifecycle.ts";
import { isFixturePayload } from "./normalize.ts";
import type { CatalystIntelStore } from "./persistence.ts";
import { catalystPriority } from "./scoring.ts";
import { normalizeTiming } from "./timing.ts";
import type {
  CanonicalEvent,
  CompanyRecord,
  EvidenceRecord,
  IngestOutcome,
  LifecycleLogEntry,
  NormalizedEventCandidate,
  RawIngestDisposition,
  SourceRecord,
} from "./types.ts";
import { verificationConfidence, verifyFromEvidence } from "./verification.ts";
import { applyIntelDistributionReadinessPromotion } from "./intel-distribution-readiness.ts";
import {
  classifyEvidenceProvenance,
  loadEvidenceSourceTypeMap,
} from "./intel-distribution-sec-provenance.ts";
import {
  mergedIntelPersistMetadata,
  projectIntelCatalystEventFacts,
} from "../catalyst/intel-catalyst-event-facts-projection.ts";

export interface IngestContext {
  now: Date;
  allowFixtures: boolean;
  source: SourceRecord;
  companies?: readonly CompanyRecord[];
  cikMap?: ReadonlyMap<string, string[]>;
  attributionIndex?: AttributionIndex;
}

export async function ingestCandidate(
  store: CatalystIntelStore,
  candidate: NormalizedEventCandidate,
  ctx: IngestContext,
): Promise<IngestOutcome> {
  if (!candidate.title.trim()) return { status: "rejected", eventId: null, rawItemId: null };
  if (
    (isFixturePayload(candidate.metadata) ||
      isFixturePayload(candidate.raw.metadata) ||
      isFixturePayload(ctx.source.metadata)) &&
    !ctx.allowFixtures
  ) {
    return { status: "rejected", eventId: null, rawItemId: null };
  }

  const attribution = attributeCandidate(candidate, {
    sourceTicker: ctx.source.ticker,
    sourceCompanyName: ctx.source.companyName,
    sourceCik: ctx.source.cik,
    sourceType: ctx.source.sourceType,
    cikMap: ctx.cikMap,
    companies: ctx.companies,
    attributionIndex: ctx.attributionIndex,
  });
  const unresolved = attribution.status !== "resolved" || !attribution.ticker || !attribution.relation;
  const { unresolvedReason } = attributionDiagnostics(attribution);
  const persistMetadata = mergedIntelPersistMetadata(candidate);
  const claimed = await claimRaw(
    store,
    candidate,
    attributionInsertMetadata(persistMetadata, attribution, unresolved ? unresolvedReason : null),
  );
  const rawDisposition = rawDispositionFromClaim(claimed);
  if (claimed.duplicate) {
    const linkedEvent = await store.getEvent(claimed.duplicate.eventId);
    if (!linkedEvent) {
      throw new ItemIngestError(
        "inconsistent_linkage",
        "EVIDENCE_WITHOUT_EVENT",
        "raw evidence references a missing canonical event",
      );
    }
    return {
      status: "duplicate",
      eventId: claimed.duplicate.eventId,
      rawItemId: claimed.rawId,
      rawDisposition,
    };
  }
  const rawId = claimed.rawId;

  if (unresolved) {
    // Raw rows are append-only. An existing unresolved raw is already handled:
    // leave it unchanged, create no event, and let continuation advance.
    return {
      status: "unresolved",
      eventId: null,
      rawItemId: rawId,
      rawDisposition,
      unresolvedReason: unresolvedReason ?? attribution.note,
    };
  }
  if (!attribution.ticker || !attribution.relation) {
    return {
      status: "unresolved",
      eventId: null,
      rawItemId: rawId,
      rawDisposition,
      unresolvedReason: unresolvedReason ?? attribution.note,
    };
  }
  const ticker = attribution.ticker;
  const relation = attribution.relation;

  const classification = classifyCandidate(candidate);
  const timing = normalizeTiming(candidate, ctx.now);
  const lockKey = logicalEventLockKey({
    ticker,
    eventType: classification.eventType,
  });
  const at = ctx.now.toISOString();
  const resolved = await store.withDedupeLock(lockKey, async () => {
  const pool = await loadPool(store, ticker, candidate.raw.canonicalUrl, candidate.raw.contentHash);
  const evidenceMap = new Map<string, EvidenceRecord[]>();
  for (const event of pool) evidenceMap.set(event.id, await store.listEvidence(event.id));
  const accessionNumber = typeof candidate.metadata.accession === "string"
    ? candidate.metadata.accession
    : null;
  const match = findDuplicateEvent({
    title: candidate.title,
    eventType: classification.eventType,
    ticker,
    scheduledStart: timing.scheduledStart,
    publishedAt: timing.publishedAt,
    canonicalUrl: candidate.raw.canonicalUrl,
    contentHash: candidate.raw.contentHash,
    accessionNumber,
  }, pool, evidenceMap);

  let event: CanonicalEvent;
  let created = false;
  if (!match) {
    created = true;
    let lifecycle: CanonicalEvent["lifecycle"] = "discovered";
    const log: LifecycleLogEntry[] = [{ from: null, to: lifecycle, at, reason: "created" }];
    const clock = applyScheduleClock(lifecycle, timing, ctx.now);
    if (clock.lifecycle !== lifecycle) {
      log.push({ from: lifecycle, to: clock.lifecycle, at, reason: clock.reason ?? "schedule" });
      lifecycle = clock.lifecycle;
    }
    if (candidate.isAnnouncement) {
      const announced = advanceForAnnouncement(lifecycle);
      if (announced !== lifecycle) {
        log.push({ from: lifecycle, to: announced, at, reason: "announcement_evidence" });
        lifecycle = announced;
      }
    }
    event = {
      id: crypto.randomUUID(),
      canonicalKey: `ci:${ticker}:${classification.eventType}:${anchor(timing, candidate.raw.contentHash)}`,
      title: candidate.title,
      summary: candidate.summary,
      announcementSummary: candidate.isAnnouncement ? candidate.summary : null,
      eventType: classification.eventType,
      eventSubtype: classification.subtype,
      lifecycle,
      catalystState: "WATCH",
      firstDiscoveredAt: candidate.raw.discoveredAt,
      sourcePublishedAt: timing.publishedAt,
      scheduledStartAt: timing.scheduledStart,
      scheduledEndAt: timing.scheduledEnd,
      scheduledDate: timing.scheduledDate,
      announcementAt: candidate.isAnnouncement ? timing.publishedAt : null,
      effectiveAt: timing.effectiveAt,
      timingBucket: timing.bucket,
      verificationState: "UNVERIFIED",
      evidenceConfidence: 0,
      materiality: assessMateriality(classification),
      timingUrgency: 0,
      reactionScore: null,
      priorityScore: 0,
      attributionConfidence: attribution.confidence,
      distributionStatus: "observation",
      lifecycleLog: log.filter((entry) => entry.from !== entry.to),
      scoreComponents: {
        explicit_product_update: classification.explicitProductUpdate,
        ...(attribution.trace ? { attribution_trace: boundedAttributionTrace(attribution.trace) } : {}),
      },
    };
    try {
      await store.insertEvent(event);
    } catch (err) {
      if (!isUniqueConflict(err)) throw err;
      const winner = await store.getEventByCanonicalKey(event.canonicalKey);
      if (!winner) throw err;
      event = winner;
      created = false;
    }
  } else {
    event = match;
    if (candidate.isAnnouncement) {
      const announced = advanceForAnnouncement(event.lifecycle);
      if (announced !== event.lifecycle) {
        event.lifecycleLog = appendLifecycle(event.lifecycleLog, event.lifecycle, announced, at, "announcement_evidence");
        event.lifecycle = announced;
      }
      event.announcementSummary = candidate.summary ?? event.announcementSummary;
      event.announcementAt = event.announcementAt ?? timing.publishedAt;
    }
    if (!event.scheduledStartAt && timing.scheduledStart) event.scheduledStartAt = timing.scheduledStart;
    if (!event.scheduledEndAt && timing.scheduledEnd) event.scheduledEndAt = timing.scheduledEnd;
    if (!event.scheduledDate && timing.scheduledDate) event.scheduledDate = timing.scheduledDate;
    const clock = applyScheduleClock(event.lifecycle, {
      scheduledStart: event.scheduledStartAt,
      scheduledEnd: event.scheduledEndAt,
      scheduledDate: event.scheduledDate,
    }, ctx.now);
    if (clock.lifecycle !== event.lifecycle) {
      event.lifecycleLog = appendLifecycle(event.lifecycleLog, event.lifecycle, clock.lifecycle, at, clock.reason ?? "schedule");
      event.lifecycle = clock.lifecycle;
    }
    event.materiality = Math.max(event.materiality, assessMateriality(classification));
    event.scoreComponents = {
      ...event.scoreComponents,
      explicit_product_update: Boolean(event.scoreComponents.explicit_product_update) || classification.explicitProductUpdate,
    };
    event.attributionConfidence = Math.max(event.attributionConfidence, attribution.confidence);
  }

  const scheduleConflictEvidence = schedulesMateriallyConflict(
    timing.scheduledStart ?? timing.scheduledDate,
    event.scheduledStartAt ?? event.scheduledDate,
  );
  const evidenceRow: EvidenceRecord = {
    id: crypto.randomUUID(),
    eventId: event.id,
    rawItemId: rawId,
    sourceId: candidate.raw.sourceId,
    authorityKey: ctx.source.authorityKey.trim() || "unknown",
    evidenceTier: effectiveEvidenceTier(candidate, classification),
    evidenceRole: evidenceRole(effectiveEvidenceTier(candidate, classification)),
    canonicalUrl: candidate.raw.canonicalUrl,
    contentHash: candidate.raw.contentHash,
    publishedAt: candidate.raw.publishedAt,
    conflict: scheduleConflictEvidence,
  };
  try {
    await store.insertEvidence(evidenceRow);
  } catch (err) {
    if (!isUniqueConflict(err)) throw err;
  }
  await store.upsertTicker({
    id: crypto.randomUUID(),
    eventId: event.id,
    ticker,
    relation,
    confidence: attribution.confidence,
    isPrimary: true,
    evidenceNote: attribution.note,
  });

  const evidence = await store.listEvidence(event.id);
  applyScores(event, evidence, ctx.now);
  event.scoreComponents = {
    ...event.scoreComponents,
    distribution_catalyst_facts: projectIntelCatalystEventFacts({
      metadata: persistMetadata,
      lifecycle: event.lifecycle,
      verificationState: event.verificationState,
      materiality: event.materiality,
      ingestedAt: candidate.raw.discoveredAt,
    }),
  };
  const tickersForReadiness = await store.listTickers(event.id);
  const facts = event.scoreComponents?.distribution_catalyst_facts;
  const readinessMetadata =
    facts && typeof facts === "object" && !Array.isArray(facts)
      ? (facts as Record<string, unknown>)
      : persistMetadata;
  const sourceTypeById = await loadEvidenceSourceTypeMap(store);
  const evidenceProvenance = sourceTypeById
    ? classifyEvidenceProvenance(evidence, sourceTypeById)
    : "unestablished";
  if (evidenceProvenance === "non_sec") {
    applyIntelDistributionReadinessPromotion({
      event,
      tickers: tickersForReadiness,
      evidence,
      persistMetadata: readinessMetadata,
      sourceType: ctx.source.sourceType,
      evidenceProvenance,
      now: ctx.now,
    });
  }
  await store.updateEvent(event);
  return { event, created };
  });
  return {
    status: resolved.created ? "created" : "updated",
    eventId: resolved.event.id,
    rawItemId: rawId,
    rawDisposition,
  };
}

function effectiveEvidenceTier(
  candidate: NormalizedEventCandidate,
  classification: ReturnType<typeof classifyCandidate>,
): NormalizedEventCandidate["evidenceTier"] {
  if (classification.subtype === "market_commentary") return "TIER_3_DISCOVERY";
  if (candidate.metadata.routineSecFiling === true) return "TIER_3_DISCOVERY";
  return candidate.evidenceTier;
}

function rawDispositionFromClaim(claimed: { inserted: boolean; duplicate: EvidenceRecord | null }): RawIngestDisposition {
  if (claimed.inserted) return "inserted";
  return claimed.duplicate ? "existing_linked" : "existing_resumed";
}

export function applyScores(event: CanonicalEvent, evidence: readonly EvidenceRecord[], now: Date): void {
  const verification = verifyFromEvidence(evidence);
  event.verificationState = verification;
  event.evidenceConfidence = verificationConfidence(verification);
  event.timingUrgency = timingUrgency({
    bucket: event.timingBucket,
    lifecycle: event.lifecycle,
    scheduledStart: event.scheduledStartAt,
    scheduledDate: event.scheduledDate,
    publishedAt: event.sourcePublishedAt,
    now,
  });
  const scored = catalystPriority({
    evidenceConfidence: event.evidenceConfidence,
    materiality: event.materiality,
    timingUrgency: event.timingUrgency,
    attributionConfidence: event.attributionConfidence,
    reactionScore: event.reactionScore,
    verification,
    lifecycle: event.lifecycle,
  });
  event.priorityScore = scored.priority;
  event.catalystState = scored.state;
  event.scoreComponents = { ...event.scoreComponents, ...scored.components };
}

async function loadPool(
  store: CatalystIntelStore,
  ticker: string,
  url: string | null,
  contentHash: string,
): Promise<CanonicalEvent[]> {
  const byId = new Map<string, CanonicalEvent>();
  for (const event of await store.listEventsForTicker(ticker)) byId.set(event.id, event);
  const extra = [
    ...(url ? await store.evidenceForUrl(url) : []),
    ...await store.evidenceForHash(contentHash),
  ];
  for (const row of extra) {
    if (byId.has(row.eventId)) continue;
    const event = await store.getEvent(row.eventId);
    if (event) byId.set(event.id, event);
  }
  return [...byId.values()];
}

function anchor(timing: { scheduledStart: string | null; scheduledDate: string | null }, hash: string): string {
  if (timing.scheduledStart) return timing.scheduledStart.slice(0, 16);
  if (timing.scheduledDate) return timing.scheduledDate;
  return hash.slice(0, 12);
}

function attributionInsertMetadata(
  metadata: Record<string, unknown>,
  attribution: { status: string; note: string; trace?: { method: string; matchBasis: string; matchedPhrase?: string | null; tickerPattern?: string | null; provider?: string | null; providerListing?: string | null; blockedUsCandidate?: string | null } },
  unresolvedReason: string | null,
): Record<string, unknown> {
  const next = boundedMetadata(metadata);
  if (attribution.status !== "resolved" && unresolvedReason) {
    next.attribution_unresolved_reason = unresolvedReason;
    if (attribution.note) next.attribution_note = attribution.note;
  }
  const trace = boundedAttributionTrace(attribution.trace);
  if (trace) {
    next.attribution_method = trace.method;
    next.attribution_match_basis = trace.match_basis;
    if (trace.matched_phrase) next.attribution_matched_phrase = trace.matched_phrase;
    if (trace.ticker_pattern) next.attribution_ticker_pattern = trace.ticker_pattern;
    if (trace.provider) next.attribution_provider = trace.provider;
    if (trace.provider_listing) next.attribution_provider_listing = trace.provider_listing;
    if (trace.blocked_us_candidate) next.attribution_blocked_us_candidate = trace.blocked_us_candidate;
  }
  return next;
}

function boundedAttributionTrace(
  trace: { method: string; matchBasis: string; matchedPhrase?: string | null; tickerPattern?: string | null; provider?: string | null; providerListing?: string | null; blockedUsCandidate?: string | null } | undefined,
): Record<string, string> | null {
  if (!trace) return null;
  const out: Record<string, string> = {
    method: trace.method,
    match_basis: trace.matchBasis,
  };
  if (trace.matchedPhrase) out.matched_phrase = trace.matchedPhrase.slice(0, 80);
  if (trace.tickerPattern) out.ticker_pattern = trace.tickerPattern;
  if (trace.provider) out.provider = trace.provider;
  if (trace.providerListing) out.provider_listing = trace.providerListing.slice(0, 80);
  if (trace.blockedUsCandidate) out.blocked_us_candidate = trace.blockedUsCandidate;
  return out;
}

async function claimRaw(
  store: CatalystIntelStore,
  candidate: NormalizedEventCandidate,
  insertMetadata: Record<string, unknown> | null,
): Promise<{ rawId: string; duplicate: EvidenceRecord | null; inserted: boolean }> {
  const existing = await findRaw(store, candidate);
  if (existing) {
    const linked = await store.findEvidenceByRaw(existing.id);
    return { rawId: existing.id, duplicate: linked, inserted: false };
  }
  const rawId = crypto.randomUUID();
  try {
    await store.insertRaw({
      id: rawId,
      sourceId: candidate.raw.sourceId,
      externalId: candidate.raw.externalId,
      canonicalUrl: candidate.raw.canonicalUrl,
      contentHash: candidate.raw.contentHash,
      publishedAt: candidate.raw.publishedAt,
      discoveredAt: candidate.raw.discoveredAt,
      title: candidate.title,
      bodyExcerpt: candidate.summary,
      metadata: insertMetadata ?? boundedMetadata(mergedIntelPersistMetadata(candidate)),
    });
    return { rawId, duplicate: null, inserted: true };
  } catch (err) {
    if (!isUniqueConflict(err)) throw err;
    const recovered = await findRaw(store, candidate);
    if (!recovered) throw err;
    const linked = await store.findEvidenceByRaw(recovered.id);
    return { rawId: recovered.id, duplicate: linked, inserted: false };
  }
}

async function findRaw(store: CatalystIntelStore, candidate: NormalizedEventCandidate) {
  const byExternal = candidate.raw.externalId
    ? await store.findRawByExternal(candidate.raw.sourceId, candidate.raw.externalId)
    : null;
  return byExternal ?? await store.findRawByHash(candidate.raw.sourceId, candidate.raw.contentHash);
}

function boundedMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  const text = JSON.stringify(metadata);
  if (text.length <= 8_000) return metadata;
  return { truncated: true };
}
