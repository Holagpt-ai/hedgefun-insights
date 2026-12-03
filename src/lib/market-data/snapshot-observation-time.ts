import { polygonSnapshotFieldToMs } from "@/lib/market-data/polygon-snapshot-timestamps";

/** Polygon snapshot `updated` metadata — not a trade print; never substitute wall clock. */
export function snapshotProviderUpdatedMs(
  snapshot: unknown,
  nowMs: number = Date.now(),
): number | null {
  if (!Number.isFinite(nowMs)) return null;
  const raw = (snapshot as { updated?: unknown } | null | undefined)?.updated;
  if (raw === null || raw === undefined || raw === "") return null;
  return polygonSnapshotFieldToMs(raw, "providerUpdated", nowMs);
}

export function snapshotProviderUpdatedIso(
  snapshot: unknown,
  nowMs: number = Date.now(),
): string | null {
  const ms = snapshotProviderUpdatedMs(snapshot, nowMs);
  if (ms === null) return null;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function formatSnapshotProviderUpdatedEt(
  snapshot: unknown,
  nowMs: number = Date.now(),
): string | null {
  const ms = snapshotProviderUpdatedMs(snapshot, nowMs);
  if (ms === null) return null;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}