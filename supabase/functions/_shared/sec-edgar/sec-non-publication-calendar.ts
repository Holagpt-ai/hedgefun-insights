/**
 * SEC EDGAR daily master index non-publication days (recovery window authority).
 * SEC does not publish a daily index on federal holidays when the Commission is closed.
 * @see https://www.sec.gov/about/opm-status
 */

import { isWeekendUtc } from "./gap-recovery.ts";

export type SecNonPublicationClassification = {
  reason: "weekend" | "sec_holiday";
  label: string;
  evidence: string;
};

const SEC_HOLIDAY_BY_DATE: Readonly<Record<string, Omit<SecNonPublicationClassification, "reason">>> = {
  // Veterans Day — federal holiday; SEC Washington operations closed (2026).
  "2026-11-11": {
    label: "Veterans Day (federal holiday)",
    evidence:
      "SEC Washington headquarters observe federal holidays; no EDGAR daily index on Commission closure days (https://www.sec.gov/about/opm-status).",
  },
  // Thanksgiving Day — federal holiday; SEC closed (2026).
  "2026-11-26": {
    label: "Thanksgiving Day (federal holiday)",
    evidence:
      "SEC Washington headquarters observe federal holidays; no EDGAR daily index on Commission closure days (https://www.sec.gov/about/opm-status).",
  },
};

export function classifySecNonPublicationDay(partitionDate: string): SecNonPublicationClassification | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(partitionDate)) return null;
  if (isWeekendUtc(partitionDate)) {
    return {
      reason: "weekend",
      label: "Saturday or Sunday (UTC calendar day)",
      evidence: "EDGAR daily master indices are published for business filing days only.",
    };
  }
  const holiday = SEC_HOLIDAY_BY_DATE[partitionDate];
  if (holiday) {
    return { reason: "sec_holiday", ...holiday };
  }
  return null;
}

export function isExpectedSecNonPublicationDay(partitionDate: string): boolean {
  return classifySecNonPublicationDay(partitionDate) !== null;
}