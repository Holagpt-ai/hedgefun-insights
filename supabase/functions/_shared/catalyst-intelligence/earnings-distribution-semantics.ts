import {
  classifyIrEarningsDispositionFromFields,
  type IrEarningsDisposition,
} from "./ir-announcement-semantics.ts";
import type { CanonicalEvent, IntelEventType } from "./types.ts";

function metadataString(metadata: Record<string, unknown> | undefined, key: string): string | null {
  const raw = metadata?.[key];
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function ymdFromIso(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function announcementPublicationYmd(event: Pick<
  CanonicalEvent,
  "announcementAt" | "sourcePublishedAt"
>): string | null {
  return ymdFromIso(event.announcementAt) ?? ymdFromIso(event.sourcePublishedAt);
}

function scheduledEarningsYmd(event: Pick<CanonicalEvent, "scheduledDate" | "scheduledStartAt">): string | null {
  if (event.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(event.scheduledDate)) {
    return event.scheduledDate;
  }
  return ymdFromIso(event.scheduledStartAt);
}

export function distributionEventUsesEarningsDisposition(
  eventType: IntelEventType,
  persistMetadata?: Record<string, unknown>,
): boolean {
  if (eventType === "EARNINGS") return true;
  return metadataString(persistMetadata, "earnings_disposition") !== null;
}

/**
 * Resolve earnings disposition for public distribution using persisted metadata first,
 * then IR text classifiers, then a conservative announcement-vs-scheduled-date heuristic.
 */
export function resolveDistributionEarningsDisposition(
  event: Pick<
    CanonicalEvent,
    "eventType" | "title" | "announcementSummary" | "summary" | "scheduledDate" | "scheduledStartAt" | "announcementAt" | "sourcePublishedAt"
  >,
  persistMetadata?: Record<string, unknown>,
): IrEarningsDisposition {
  if (!distributionEventUsesEarningsDisposition(event.eventType, persistMetadata)) {
    return null;
  }

  const fromMeta = metadataString(persistMetadata, "earnings_disposition");
  const title = event.title?.trim() ?? "";
  const body = `${event.announcementSummary ?? ""} ${event.summary ?? ""}`.trim();
  const inferred = classifyIrEarningsDispositionFromFields({ title, body });

  if (fromMeta === "schedule_announced") return "schedule_announced";
  if (inferred === "schedule_announced") return "schedule_announced";
  if (inferred === "results_reported") return "results_reported";
  if (fromMeta === "results_reported") return "results_reported";

  if (event.eventType === "EARNINGS") {
    const announcementYmd = announcementPublicationYmd(event);
    const scheduledYmd = scheduledEarningsYmd(event);
    if (announcementYmd && scheduledYmd && scheduledYmd > announcementYmd) {
      return "schedule_announced";
    }
  }

  return null;
}

/** Calendar earnings dedupe keys that should block a conflicting intel earnings write. */
export function earningsCalendarCollisionDates(input: {
  projectedEventDate: string;
  event: Pick<CanonicalEvent, "scheduledDate" | "scheduledStartAt" | "announcementAt" | "sourcePublishedAt">;
}): string[] {
  const dates = new Set<string>();
  dates.add(input.projectedEventDate.trim());
  const scheduled = scheduledEarningsYmd(input.event);
  if (scheduled) dates.add(scheduled);
  const announcement = announcementPublicationYmd(input.event);
  if (announcement) dates.add(announcement);
  return [...dates];
}

export function earningsPublicationMayUsePublicEarningsType(
  disposition: IrEarningsDisposition,
): boolean {
  return disposition === "results_reported";
}