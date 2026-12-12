import { normalizeImportPart } from "@/journal/import/csv";

export const IMPORT_SOURCE_BROKER = "broker" as const;

/**
 * Account-scoped provider execution identity — same external id on different accounts stays distinct.
 */
export function brokerExecutionIdentityKey(input: {
  userId: string;
  providerId: string;
  journalAccountId: string;
  externalExecutionId: string;
}): string {
  const uid = normalizeImportPart(input.userId);
  const provider = normalizeImportPart(input.providerId);
  const account = normalizeImportPart(input.journalAccountId);
  const ext = input.externalExecutionId.trim().toLowerCase();
  return `${uid}|${IMPORT_SOURCE_BROKER}|${provider}|acct:${account}|exec:${ext}`;
}