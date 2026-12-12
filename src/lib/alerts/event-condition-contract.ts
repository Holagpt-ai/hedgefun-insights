/** Reusable alert condition contracts (R10 — volume/catalyst disabled until authorized). */

export const PRICE_ALERT_CONDITIONS = [
  "price_above",
  "price_below",
  "percent_move_up",
  "percent_move_down",
] as const;

export type SupportedPriceAlertCondition = (typeof PRICE_ALERT_CONDITIONS)[number];

export const FUTURE_ALERT_CONDITIONS = [
  "volume_rvol_above",
  "catalyst_event_near",
] as const;

export type FutureAlertCondition = (typeof FUTURE_ALERT_CONDITIONS)[number];

export type AlertConditionAvailability =
  | { condition: SupportedPriceAlertCondition; enabled: true }
  | { condition: FutureAlertCondition; enabled: false; reason: "evidence_not_authorized" };

export function futureAlertConditionAvailability(): AlertConditionAvailability[] {
  return FUTURE_ALERT_CONDITIONS.map((condition) => ({
    condition,
    enabled: false as const,
    reason: "evidence_not_authorized" as const,
  }));
}