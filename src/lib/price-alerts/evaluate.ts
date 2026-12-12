import type {
  PriceAlertCondition,
  PriceAlertRecurrence,
  PriceAlertStatus,
  QuoteDataLatency,
} from "./types";
import { DEFAULT_COOLDOWN_MINUTES, QUOTE_STALE_MS } from "./types";

export interface QuoteObservation {
  price: number;
  observedAtMs: number;
  latency: QuoteDataLatency;
  sessionNote?: string;
}

export interface AlertEvalInput {
  condition: PriceAlertCondition;
  threshold: number;
  referencePrice: number | null;
  lastObservedPrice: number | null;
  lastQuoteObservedAtMs: number | null;
  armed: boolean;
  status: PriceAlertStatus;
  recurrence: PriceAlertRecurrence;
  cooldownMinutes: number;
  lastTriggeredAtMs: number | null;
}

export type EvalSkipReason =
  | "paused"
  | "unavailable"
  | "stale"
  | "future_dated"
  | "out_of_order"
  | "cooldown"
  | "no_cross"
  | "init_only";

export interface AlertEvalOutcome {
  shouldTrigger: boolean;
  skipReason?: EvalSkipReason;
  nextLastObservedPrice: number | null;
  nextReferencePrice: number | null;
  nextArmed: boolean;
  nextStatus: PriceAlertStatus;
  observedMovePct: number | null;
}

const MAX_FUTURE_SKEW_MS = 5 * 60_000;

function percentMove(price: number, reference: number): number {
  return ((price - reference) / reference) * 100;
}

function inCooldown(lastTriggeredAtMs: number | null, cooldownMinutes: number, nowMs: number): boolean {
  if (lastTriggeredAtMs == null) return false;
  return nowMs - lastTriggeredAtMs < cooldownMinutes * 60_000;
}

function isQuoteUsable(quote: QuoteObservation, nowMs: number): boolean {
  if (quote.latency === "unavailable" || !Number.isFinite(quote.price) || quote.price <= 0) {
    return false;
  }
  if (quote.latency === "stale") return false;
  if (!Number.isFinite(quote.observedAtMs)) return false;
  if (quote.observedAtMs > nowMs + MAX_FUTURE_SKEW_MS) return false;
  if (nowMs - quote.observedAtMs > QUOTE_STALE_MS) return false;
  return true;
}

function isOutOfOrderObservation(
  quote: QuoteObservation,
  lastQuoteObservedAtMs: number | null,
): boolean {
  if (lastQuoteObservedAtMs == null || !Number.isFinite(lastQuoteObservedAtMs)) return false;
  return quote.observedAtMs < lastQuoteObservedAtMs;
}

function conditionMet(
  condition: PriceAlertCondition,
  price: number,
  threshold: number,
  referencePrice: number | null,
): { met: boolean; movePct: number | null } {
  switch (condition) {
    case "price_above":
      return { met: price > threshold, movePct: null };
    case "price_below":
      return { met: price < threshold, movePct: null };
    case "percent_move_up": {
      if (referencePrice == null || referencePrice <= 0) return { met: false, movePct: null };
      const pct = percentMove(price, referencePrice);
      return { met: pct >= threshold, movePct: pct };
    }
    case "percent_move_down": {
      if (referencePrice == null || referencePrice <= 0) return { met: false, movePct: null };
      const pct = percentMove(price, referencePrice);
      return { met: pct <= -threshold, movePct: pct };
    }
    default:
      return { met: false, movePct: null };
  }
}

function wasConditionMet(
  condition: PriceAlertCondition,
  price: number,
  threshold: number,
  referencePrice: number | null,
): boolean {
  return conditionMet(condition, price, threshold, referencePrice).met;
}

/** Crossing: prior observation on the other side of the threshold (or pct band). */
export function evaluatePriceAlert(
  alert: AlertEvalInput,
  quote: QuoteObservation,
  nowMs: number = Date.now(),
): AlertEvalOutcome {
  const price = quote.price;
  const referencePrice = alert.referencePrice;

  const base: AlertEvalOutcome = {
    shouldTrigger: false,
    nextLastObservedPrice: alert.lastObservedPrice,
    nextReferencePrice: referencePrice,
    nextArmed: alert.armed,
    nextStatus: alert.status,
    observedMovePct: null,
  };

  if (alert.status === "paused") {
    return { ...base, skipReason: "paused" };
  }

  if (quote.latency !== "unavailable" && quote.observedAtMs > nowMs + MAX_FUTURE_SKEW_MS) {
    return { ...base, skipReason: "future_dated" };
  }

  if (!isQuoteUsable(quote, nowMs)) {
    return {
      ...base,
      skipReason: quote.latency === "unavailable" ? "unavailable" : "stale",
    };
  }

  if (isOutOfOrderObservation(quote, alert.lastQuoteObservedAtMs)) {
    return { ...base, skipReason: "out_of_order" };
  }

  let effectiveReference = referencePrice;
  if (
    (alert.condition === "percent_move_up" || alert.condition === "percent_move_down") &&
    effectiveReference == null
  ) {
    effectiveReference = price;
  }

  const { met, movePct } = conditionMet(alert.condition, price, alert.threshold, effectiveReference);

  if (alert.lastObservedPrice == null) {
    return {
      shouldTrigger: false,
      skipReason: "init_only",
      nextLastObservedPrice: price,
      nextReferencePrice: effectiveReference,
      nextArmed: alert.armed,
      nextStatus: alert.status,
      observedMovePct: movePct,
    };
  }

  if (inCooldown(alert.lastTriggeredAtMs, alert.cooldownMinutes ?? DEFAULT_COOLDOWN_MINUTES, nowMs)) {
    return {
      shouldTrigger: false,
      skipReason: "cooldown",
      nextLastObservedPrice: price,
      nextReferencePrice: effectiveReference,
      nextArmed: alert.armed,
      nextStatus: alert.status,
      observedMovePct: movePct,
    };
  }

  const prevMet = wasConditionMet(
    alert.condition,
    alert.lastObservedPrice,
    alert.threshold,
    effectiveReference,
  );

  const crossed = met && !prevMet && alert.armed;

  let nextArmed = alert.armed;
  if (crossed) {
    nextArmed = false;
  } else if (!met && !alert.armed) {
    nextArmed = true;
  }

  let nextStatus: PriceAlertStatus = alert.status;
  if (crossed && alert.recurrence === "one_time") {
    nextStatus = "paused";
  }

  return {
    shouldTrigger: crossed,
    skipReason: crossed ? undefined : "no_cross",
    nextLastObservedPrice: price,
    nextReferencePrice: effectiveReference,
    nextArmed,
    nextStatus,
    observedMovePct: movePct,
  };
}