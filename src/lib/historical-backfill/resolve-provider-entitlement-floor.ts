/**
 * Rolling Massive/Polygon entitlement floor — resolve earliest accessible
 * U.S. trading session from execution date + bounded SPY probes.
 */
import { HISTORICAL_PROVIDER_ENTITLEMENT_DEFAULT_PROBE_SYMBOL } from "@/config/historical-entitlement.config";
import type { EntitlementFloorProbeResult } from "@/lib/historical-backfill/entitlement-floor-validation";
import {
  HistoricalEntitlementFloorValidationError,
  validateProviderEntitlementFloor,
} from "@/lib/historical-backfill/entitlement-floor-validation";
import { rollingFiveYearEntitlementFloorCap } from "@/lib/historical-backfill/catch-up-schedule";
import {
  classifyPolygonAggregateResponse,
  isProviderEntitlementTimeframeMessage,
} from "@/lib/historical-backfill/provider-failure";
import type { ProviderFailureKind } from "@/types/historical-backfill";
import {
  getEtParts,
  isMarketHoliday,
  isTradingDay,
  isWeekendDate,
  nextTradingDay,
} from "@/lib/market-calendar";

export const DEFAULT_MAX_FLOOR_WALK_PROBES = 12;

/** Conservative pre-reservation bound: walk probes + validation boundary probes. */
export const ENTITLEMENT_RESOLUTION_MAX_PROBE_ALLOWANCE =
  DEFAULT_MAX_FLOOR_WALK_PROBES + 2;

export type EntitlementFloorProbe = (
  symbol: string,
  sessionDate: string,
) => Promise<EntitlementFloorProbeResult>;

export type ResolveProviderEntitlementFloorInput = {
  /** Execution instant (ET calendar used for five-year roll). */
  now?: Date;
  probe: EntitlementFloorProbe;
  probeSymbol?: string;
  /** Optional stale configured floor — walk forward from later of cap or this date when expired. */
  configuredFloor?: string | null;
  maxWalkProbes?: number;
};

export type ResolveProviderEntitlementFloorResult = {
  floor: string;
  calendarCap: string;
  referenceSession: string;
  probesUsed: number;
};

export class EntitlementFloorResolutionError extends Error {
  readonly kind: ProviderFailureKind | "walk_exhausted" | "validation_failed";
  readonly probesUsed: number;

  constructor(
    message: string,
    kind: ProviderFailureKind | "walk_exhausted" | "validation_failed",
    probesUsed = 0,
  ) {
    super(message);
    this.name = "EntitlementFloorResolutionError";
    this.kind = kind;
    this.probesUsed = probesUsed;
  }
}

function weekdayForDate(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** First U.S. trading session on or after `date` (ET session dates). */
export function firstTradingDayOnOrAfter(date: string): string {
  const start = weekdayForDate(date);
  if (isTradingDay(date, start) && !isMarketHoliday(date) && !isWeekendDate(start)) {
    return date;
  }
  const next = nextTradingDay(date);
  if (next.daysAhead < 1) {
    throw new EntitlementFloorResolutionError(
      `no trading session on or after ${date}`,
      "validation_failed",
    );
  }
  return next.date;
}

export function entitlementReferenceSessionForExecution(now: Date = new Date()): string {
  return getEtParts(now).date;
}

function classifyProbeFailure(result: EntitlementFloorProbeResult): ProviderFailureKind | null {
  return classifyPolygonAggregateResponse(result.httpStatus, {
    status: result.providerStatus,
    message: result.providerMessage,
  });
}

function isTimeframeDenial(result: EntitlementFloorProbeResult): boolean {
  const kind = classifyProbeFailure(result);
  if (kind === "PROVIDER_ENTITLEMENT_TIMEFRAME") return true;
  return (
    result.httpStatus === 403
    && isProviderEntitlementTimeframeMessage(result.providerMessage)
  );
}

function assertRecoverableProviderFailure(
  result: EntitlementFloorProbeResult,
  session: string,
  probesUsed: number,
): void {
  const kind = classifyProbeFailure(result);
  if (isTimeframeDenial(result)) return;
  if (kind === "PROVIDER_RATE_LIMIT") {
    throw new EntitlementFloorResolutionError(
      `entitlement probe rate limited for ${session}`,
      "PROVIDER_RATE_LIMIT",
      probesUsed,
    );
  }
  if (kind === "PROVIDER_RETRYABLE" || (result.httpStatus >= 500 && result.httpStatus < 600)) {
    throw new EntitlementFloorResolutionError(
      `entitlement probe transient failure for ${session} (http=${result.httpStatus})`,
      "PROVIDER_RETRYABLE",
      probesUsed,
    );
  }
  if (kind === "PROVIDER_NOT_AUTHORIZED_OTHER" || result.httpStatus === 401) {
    throw new EntitlementFloorResolutionError(
      `entitlement probe not authorized for ${session} (likely invalid API credentials)`,
      "PROVIDER_NOT_AUTHORIZED_OTHER",
      probesUsed,
    );
  }
  if (result.httpStatus !== 200 || result.providerStatus !== "OK") {
    throw new EntitlementFloorResolutionError(
      `entitlement probe failed for ${session} (http=${result.httpStatus}, status=${result.providerStatus ?? "null"})`,
      "validation_failed",
      probesUsed,
    );
  }
}

function initialCandidateFloor(calendarCap: string, configuredFloor: string | null | undefined): string {
  const capTrading = firstTradingDayOnOrAfter(calendarCap);
  if (!configuredFloor) return capTrading;
  const configuredTrading = firstTradingDayOnOrAfter(configuredFloor);
  return configuredTrading > capTrading ? configuredTrading : capTrading;
}

/**
 * Resolves the earliest provider-accessible trading floor and validates boundary
 * alignment (floor OK, prior session timeframe-denied).
 */
export async function resolveAccessibleProviderEntitlementFloor(
  input: ResolveProviderEntitlementFloorInput,
): Promise<ResolveProviderEntitlementFloorResult> {
  const now = input.now ?? new Date();
  const probeSymbol = input.probeSymbol ?? HISTORICAL_PROVIDER_ENTITLEMENT_DEFAULT_PROBE_SYMBOL;
  const maxWalk = Math.max(1, Math.min(input.maxWalkProbes ?? DEFAULT_MAX_FLOOR_WALK_PROBES, 30));
  const referenceSession = entitlementReferenceSessionForExecution(now);
  const calendarCap = rollingFiveYearEntitlementFloorCap(referenceSession);
  let floor = initialCandidateFloor(calendarCap, input.configuredFloor);
  let probesUsed = 0;
  const countingProbe: EntitlementFloorProbe = async (symbol, sessionDate) => {
    probesUsed += 1;
    return input.probe(symbol, sessionDate);
  };

  let resolved = false;
  for (let step = 0; step < maxWalk; step += 1) {
    const atFloor = await countingProbe(probeSymbol, floor);
    if (atFloor.httpStatus === 200 && atFloor.providerStatus === "OK") {
      resolved = true;
      break;
    }
    if (isTimeframeDenial(atFloor)) {
      floor = nextTradingDay(floor).date;
      continue;
    }
    assertRecoverableProviderFailure(atFloor, floor, probesUsed);
  }
  if (!resolved) {
    throw new EntitlementFloorResolutionError(
      `could not resolve accessible entitlement floor within ${maxWalk} trading probes (last=${floor})`,
      "walk_exhausted",
      probesUsed,
    );
  }

  try {
    await validateProviderEntitlementFloor(
      { floorDate: floor, probeSymbol },
      countingProbe,
    );
  } catch (error) {
    if (error instanceof HistoricalEntitlementFloorValidationError) {
      throw new EntitlementFloorResolutionError(error.message, "validation_failed", probesUsed);
    }
    throw error;
  }

  return {
    floor,
    calendarCap,
    referenceSession,
    probesUsed,
  };
}