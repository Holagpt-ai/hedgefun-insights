/**
 * Market-session-aware freshness (Operations Control Center V1).
 *
 * Uses the existing equities session helpers (ET wall clock, weekend
 * closure). The holiday calendar table `market_session_calendar` is
 * service-role only, so browser sessions resolve schedules from the weekday
 * fallback. A weekday holiday therefore cannot be confirmed here; freshness
 * caps at "degraded" (never "failing") when the calendar is unverified and
 * the session would otherwise be live, so a market holiday is not declared
 * an outage.
 */

import { resolveSessionSchedule, type SessionKind } from "@/lib/equities-session-calendar";
import { easternParts, resolveMarketSessionAt } from "@/lib/market-session";
import { parseTimestampMs } from "@/lib/screeners/contract";
import type { OpsStatus } from "@/lib/ops/status";

/**
 * Which clock the provider timestamp represents.
 * Production `provider_as_of` is Polygon snapshot `updated`, not the clock
 * of the price that was selected (`lastTrade.t` or `min.t`).
 */
export type ProviderPriceTimestampSource =
  | "snapshot_updated"
  | "selected_trade"
  | "minute_close"
  | "regular_close";

/** Polygon Stocks delayed tier (current development feed). */
export const DELAYED_FEED_ALLOWANCE_MS = 15 * 60_000;

export type ProviderDelayClass = "realtime" | "delayed" | "unknown";

export function providerDelayAllowanceMs(delay: ProviderDelayClass): number {
  // Unknown feed mode gets the delayed allowance: a deliberately delayed
  // feed must not read as an outage. The explanation says the mode is unknown.
  return delay === "realtime" ? 0 : DELAYED_FEED_ALLOWANCE_MS;
}

export function providerDelayFromFeedMode(mode: string | null | undefined): ProviderDelayClass {
  if (mode === "delayed") return "delayed";
  if (mode === "realtime" || mode === "streaming" || mode === "near_realtime") return "realtime";
  return "unknown";
}

export interface SessionContext {
  nowMs: number;
  session: SessionKind;
  /** False when the holiday/early-close calendar could not be read. */
  calendarVerified: boolean;
}

/**
 * Holiday calendar is unavailable in the browser; `resolveMarketSessionAt(ms)`
 * without an explicit schedule still uses `resolveSessionSchedule(date, null)`
 * (weekends closed; weekday exchange holidays stay unverified).
 */
export function resolveSessionContext(nowMs: number): SessionContext {
  const parts = easternParts(nowMs);
  if (!parts) return { nowMs, session: "closed", calendarVerified: false };
  const pad = (n: number) => String(n).padStart(2, "0");
  const etDate = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  const schedule = resolveSessionSchedule(etDate, null);
  return {
    nowMs,
    session: resolveMarketSessionAt(nowMs, schedule) as SessionKind,
    calendarVerified: false,
  };
}

export const SESSION_LABEL: Record<SessionKind, string> = {
  "pre-market": "Premarket",
  market: "Regular session",
  "after-hours": "After-hours",
  closed: "Closed",
};

export interface FreshnessInput {
  context: SessionContext;
  observedAtIso: string | null | undefined;
  /** Expected refresh cadence plus tolerance for this signal. */
  staleAfterMs: number;
  /** Extra allowance for a deliberately delayed provider (0 for internal signals). */
  providerDelayMs?: number;
  /** Multiplier of the window after which a live-session signal is failing. */
  failingMultiplier?: number;
}

export interface FreshnessAssessment {
  status: OpsStatus;
  ageMs: number | null;
  explanation: string;
}

export function formatAge(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "unknown age";
  if (ms < 0) return "in the future";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 48) return `${hr}h ${min % 60}m`;
  return `${Math.floor(hr / 24)}d ${hr % 24}h`;
}

export function assessFreshness(input: FreshnessInput): FreshnessAssessment {
  const { context } = input;
  const observedMs = parseTimestampMs(input.observedAtIso ?? null);
  if (observedMs === null) {
    return { status: "unknown", ageMs: null, explanation: "No observation timestamp recorded." };
  }
  const ageMs = context.nowMs - observedMs;
  if (ageMs < -5 * 60_000) {
    return {
      status: "degraded",
      ageMs,
      explanation: "Observation timestamp is in the future — clock or provider timestamp is suspect.",
    };
  }

  if (context.session === "closed") {
    return {
      status: "not_applicable",
      ageMs,
      explanation: `Market session closed; last observation ${formatAge(ageMs)} ago is retained, no refresh expected.`,
    };
  }

  const delay = input.providerDelayMs ?? 0;
  const window = input.staleAfterMs + delay;
  const failingAfter = input.staleAfterMs * (input.failingMultiplier ?? 3) + delay;
  const sessionLabel = SESSION_LABEL[context.session];

  if (ageMs <= window) {
    return {
      status: "healthy",
      ageMs,
      explanation:
        delay > 0
          ? `${formatAge(ageMs)} old during ${sessionLabel}; within refresh window plus delayed-feed allowance.`
          : `${formatAge(ageMs)} old during ${sessionLabel}; within refresh window.`,
    };
  }

  const holidayCaveat = context.calendarVerified
    ? ""
    : " Holiday calendar is not readable from this session; if today is a market holiday this is expected.";

  if (ageMs <= failingAfter || !context.calendarVerified) {
    return {
      status: "degraded",
      ageMs,
      explanation: `${formatAge(ageMs)} old during ${sessionLabel}; beyond the ${formatAge(window)} window.${holidayCaveat}`,
    };
  }

  return {
    status: "failing",
    ageMs,
    explanation: `${formatAge(ageMs)} old during ${sessionLabel}; beyond ${formatAge(failingAfter)} — data is genuinely stale.`,
  };
}

function etDateKey(ms: number): string | null {
  const parts = easternParts(ms);
  if (!parts) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export interface ScannerProviderFreshnessInput extends FreshnessInput {
  /**
   * Clock of the price that was actually selected. Absent when that clock
   * was not retained. Never filled with publication time.
   */
  selectedPriceAtIso?: string | null;
  priceSource?: ProviderPriceTimestampSource;
}

/**
 * Provider observation freshness for the scanner publication.
 *
 * Publication freshness stays on `synced_at` and is not decided here.
 * During an extended session, snapshot `updated` alone does not prove the
 * selected quote is fresh or stale, so that case is unverified. A retained
 * selected-price timestamp is classified on its own age. A previous trading
 * day is not excused.
 */
export function assessScannerProviderFreshness(input: ScannerProviderFreshnessInput): FreshnessAssessment {
  const source = input.priceSource ?? "snapshot_updated";
  const selected = input.selectedPriceAtIso ?? null;
  if (source === "selected_trade" || source === "minute_close" || source === "regular_close") {
    if (!selected) {
      return {
        status: "unknown",
        ageMs: null,
        explanation:
          "Selected price timestamp is missing. Quote age is unverified. Publication time was not used in its place.",
      };
    }
    const quote = assessFreshness({ ...input, observedAtIso: selected });
    const label =
      source === "selected_trade"
        ? "Selected last-trade time"
        : source === "minute_close"
          ? "Selected minute-close time"
          : "Regular-close fallback time";
    return { ...quote, explanation: `${label}: ${quote.explanation}` };
  }

  const snap = assessFreshness(input);
  if (snap.status === "unknown" || input.context.session === "closed") return snap;
  if (snap.ageMs !== null && snap.ageMs < -5 * 60_000) return snap;
  if (input.context.session === "market") {
    return { ...snap, explanation: `Regular-session observation: ${snap.explanation}` };
  }

  const observedMs = parseTimestampMs(input.observedAtIso ?? null);
  const observedDay = observedMs === null ? null : etDateKey(observedMs);
  const today = etDateKey(input.context.nowMs);
  if (observedDay && today && observedDay < today) {
    return { ...snap, explanation: `Previous-trading-day observation: ${snap.explanation}` };
  }

  return {
    status: "unknown",
    ageMs: snap.ageMs,
    explanation: `Snapshot metadata is ${formatAge(snap.ageMs)} old. The persisted provider timestamp is Polygon snapshot updated, not the selected last-trade or minute-close time. Extended-session quote age is unverified.`,
  };
}
