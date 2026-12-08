/**
 * Penny Continuation publish session gate — canonical Radar / sync session kinds only.
 * Regular U.S. RTH is labeled `market` in session-schedule (not permissive aliases).
 */

import type { SessionKind } from "../markets/session-schedule.ts";

const BLOCKED_SESSION_KINDS = new Set<SessionKind | "regular" | "unknown" | "overnight">([
  "pre-market",
  "after-hours",
  "closed",
  "regular",
  "unknown",
  "overnight",
]);

/** True only for canonical regular-session (`market`) observations. */
export function isPennyContinuationPublishSessionKind(
  sessionKind: string | null | undefined,
): sessionKind is "market" {
  if (!sessionKind || typeof sessionKind !== "string") return false;
  const kind = sessionKind.trim() as SessionKind;
  if (BLOCKED_SESSION_KINDS.has(kind)) return false;
  return kind === "market";
}