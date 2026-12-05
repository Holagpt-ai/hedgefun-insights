import { describe, expect, it } from "vitest";
import {
  ACCOUNT_DELETION_STALE_PROCESSING_MS,
  canReclaimDeletionProcessing,
  subjectFingerprint,
} from "../../../../supabase/functions/_shared/account/deletion-process.ts";

describe("account deletion process", () => {
  it("computes stable subject fingerprints", async () => {
    const a = await subjectFingerprint("550e8400-e29b-41d4-a716-446655440000");
    const b = await subjectFingerprint("550e8400-e29b-41d4-a716-446655440000");
    expect(a).toBe(b);
  });

  it("reclaims stale processing locks", () => {
    const now = Date.now();
    expect(
      canReclaimDeletionProcessing(
        { status: "processing", processing_started_at: new Date(now - ACCOUNT_DELETION_STALE_PROCESSING_MS - 1000).toISOString() },
        now,
      ),
    ).toBe(true);
  });
});