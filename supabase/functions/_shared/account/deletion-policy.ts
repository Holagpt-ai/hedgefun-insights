/** Account deletion confirmation and recent-auth policy (mirrored in client tests). */

export const ACCOUNT_DELETION_CONFIRM_PHRASE = "DELETE";

export const ACCOUNT_DELETION_RECENT_AUTH_MAX_AGE_SEC = 600;

export function isValidDeletionConfirmation(value: unknown): boolean {
  return typeof value === "string" && value.trim() === ACCOUNT_DELETION_CONFIRM_PHRASE;
}

export function isRecentAuth(lastSignInAtIso: string | undefined, nowMs = Date.now()): boolean {
  if (!lastSignInAtIso) return false;
  const ms = Date.parse(lastSignInAtIso);
  if (!Number.isFinite(ms)) return false;
  const ageSec = (nowMs - ms) / 1000;
  return ageSec >= 0 && ageSec <= ACCOUNT_DELETION_RECENT_AUTH_MAX_AGE_SEC;
}

export function anonymizedDeletedEmail(userId: string): string {
  const compact = userId.replace(/-/g, "").slice(0, 24);
  return `deleted+${compact}@deleted.stocksist.invalid`;
}