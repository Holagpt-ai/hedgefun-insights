/** IR feed semantics: announcement vs schedule-only calendar disclosure. */

const EARNINGS_RESULTS =
  /\b(reports (its )?(first|second|third|fourth|q[1-4]|quarterly|annual|fiscal|full[- ]year).{0,25}(results|earnings)\b|\b(quarterly|annual|fiscal|q[1-4]|fourth quarter|full[- ]year).{0,20}(results|earnings)\b|\bearnings results\b|\bfinancial results for\b|\bannounced (its )?(q[1-4]|fourth quarter|full[- ]year|fiscal year).{0,20}(results|earnings)\b)/i;

const EARNINGS_SCHEDULE =
  /\b(announces date for|to (report|announce) (its )?(q[1-4]|fourth quarter|results|earnings)|will (report|announce) (its )?(q[1-4]|results|earnings)|scheduled to report (its )?(results|earnings|q[1-4]))\b/i;

export type IrEarningsDisposition = "results_reported" | "schedule_announced" | null;

function earningsSchedulingPhrase(text: string): boolean {
  return EARNINGS_SCHEDULE.test(text) ||
    /\bannounces date for\b/i.test(text) ||
    /\bscheduled to report\b/i.test(text) ||
    /\bto announce\b.{0,56}\b(results|earnings|financial results)\b/i.test(text) ||
    /\bwill report\b.{0,40}\b(earnings|results|financial results|q[1-4]|fourth quarter)\b/i.test(text) ||
    /\bto report\b.{0,40}\b(earnings|results|financial results|q[1-4]|fourth quarter)\b/i.test(text);
}

export function isIrEarningsScheduleAnnouncementHeadline(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return earningsSchedulingPhrase(t);
}

export function isIrEarningsResultsReportedHeadline(text: string): boolean {
  if (isIrEarningsScheduleAnnouncementHeadline(text)) return false;
  return EARNINGS_RESULTS.test(text.trim());
}

export function classifyIrEarningsDispositionFromFields(input: {
  title: string;
  body?: string;
}): IrEarningsDisposition {
  const title = input.title.trim();
  if (title && isIrEarningsScheduleAnnouncementHeadline(title)) {
    return "schedule_announced";
  }
  if (title && isIrEarningsResultsReportedHeadline(title)) {
    return "results_reported";
  }

  const body = (input.body ?? "").trim();
  if (body) {
    if (isIrEarningsScheduleAnnouncementHeadline(body)) return "schedule_announced";
    if (isIrEarningsResultsReportedHeadline(body)) return "results_reported";
  }

  const combined = `${title} ${body}`.trim();
  if (!combined) return null;
  if (EARNINGS_SCHEDULE.test(combined) && !isIrEarningsResultsReportedHeadline(combined)) {
    return "schedule_announced";
  }
  return null;
}

/** Distinguish reported earnings from a schedule-only or date-announcement disclosure. */
export function classifyIrEarningsDisposition(text: string): IrEarningsDisposition {
  return classifyIrEarningsDispositionFromFields({ title: text, body: "" });
}

const ANNOUNCEMENT_VERBS =
  /\b(announces|announced|launches|launched|unveils|files (form )?8-k|merger|acquire[sd]?|partnership|guidance|outlook|to present|will present|will host|hosts|hosting|reports (its )?(q[1-4]|results|earnings))\b/i;

/**
 * Whether IR content represents a corporate announcement (vs a bare future calendar slot).
 * Schedule-only items keep scheduled fields but avoid treating the event as already announced.
 */
export function resolveIrIsAnnouncement(
  text: string,
  hasExplicitSchedule: boolean,
): boolean {
  if (EARNINGS_RESULTS.test(text) || EARNINGS_SCHEDULE.test(text)) return true;
  if (ANNOUNCEMENT_VERBS.test(text)) return true;
  if (hasExplicitSchedule && !ANNOUNCEMENT_VERBS.test(text)) return false;
  return true;
}