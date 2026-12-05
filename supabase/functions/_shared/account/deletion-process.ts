export const ACCOUNT_DELETION_STALE_PROCESSING_MS = 15 * 60 * 1000;

export type AccountDeletionStatus = "pending" | "processing" | "completed" | "failed";

export type AccountDeletionRow = {
  id: string;
  user_id: string | null;
  subject_fingerprint: string;
  status: AccountDeletionStatus;
  processing_started_at: string | null;
  attempt_count: number;
};

export async function subjectFingerprint(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(userId.trim()),
  );
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function canReclaimDeletionProcessing(
  row: Pick<AccountDeletionRow, "status" | "processing_started_at">,
  nowMs = Date.now(),
): boolean {
  if (row.status === "pending" || row.status === "failed") return true;
  if (row.status !== "processing" || !row.processing_started_at) return false;
  const started = Date.parse(row.processing_started_at);
  if (!Number.isFinite(started)) return true;
  return nowMs - started >= ACCOUNT_DELETION_STALE_PROCESSING_MS;
}

export function shouldTreatDeletionAsCompleted(
  row: Pick<AccountDeletionRow, "status"> | null,
  authUserMissing: boolean,
): boolean {
  if (row?.status === "completed") return true;
  return authUserMissing && row?.status === "processing";
}