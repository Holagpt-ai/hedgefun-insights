import type { SecurityId } from "@/types/security-identity";

/** Exclusive list cursor: last security fully completed or safely skipped. */
export function nextExclusiveResumeCursor(
  lastCompletedExclusiveCursor: string | null,
  failedSecurityId: SecurityId | null,
): {
  resumeAfterSecurityId: string | null;
  retrySecurityId: string | null;
} {
  if (failedSecurityId) {
    return {
      resumeAfterSecurityId: lastCompletedExclusiveCursor,
      retrySecurityId: failedSecurityId,
    };
  }
  return {
    resumeAfterSecurityId: lastCompletedExclusiveCursor,
    retrySecurityId: null,
  };
}

export function securitiesAttemptedCount(input: {
  processed: number;
  skipped: number;
  failed: number;
}): number {
  return input.processed + input.skipped + input.failed;
}