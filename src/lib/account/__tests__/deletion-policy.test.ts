import { describe, expect, it } from "vitest";
import {
  ACCOUNT_DELETION_CONFIRM_PHRASE,
  isRecentAuth,
  isValidDeletionConfirmation,
} from "@/lib/account/deletion-policy";

describe("account deletion policy", () => {
  it("requires exact DELETE confirmation phrase", () => {
    expect(isValidDeletionConfirmation(ACCOUNT_DELETION_CONFIRM_PHRASE)).toBe(true);
    expect(isValidDeletionConfirmation("delete")).toBe(false);
  });

  it("enforces recent authentication window", () => {
    const now = Date.parse("2026-12-05T12:00:00.000Z");
    expect(isRecentAuth("2026-12-05T11:55:00.000Z", now)).toBe(true);
    expect(isRecentAuth("2026-12-05T10:00:00.000Z", now)).toBe(false);
  });
});