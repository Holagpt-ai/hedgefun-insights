import { describe, expect, it } from "vitest";
import {
  nextExclusiveResumeCursor,
  securitiesAttemptedCount,
} from "@/lib/historical-derived/derived-runner-continuation";

describe("derived-runner-continuation", () => {
  it("keeps exclusive cursor before failed security and records retry id", () => {
    const a = "00000000-0000-4000-8000-000000000001";
    const b = "00000000-0000-4000-8000-000000000002";
    expect(nextExclusiveResumeCursor(a, b)).toEqual({
      resumeAfterSecurityId: a,
      retrySecurityId: b,
    });
  });

  it("returns null retry when no failure", () => {
    const a = "00000000-0000-4000-8000-000000000001";
    expect(nextExclusiveResumeCursor(a, null)).toEqual({
      resumeAfterSecurityId: a,
      retrySecurityId: null,
    });
  });

  it("counts skipped candidates toward attempted budget", () => {
    expect(securitiesAttemptedCount({ processed: 2, skipped: 3, failed: 1 })).toBe(6);
  });
});