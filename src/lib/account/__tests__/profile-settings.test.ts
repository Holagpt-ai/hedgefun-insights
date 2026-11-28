import { describe, expect, it } from "vitest";
import { normalizeDisplayName, validateDisplayName } from "@/lib/account/profile-settings";

describe("profile-settings", () => {
  it("normalizes whitespace", () => {
    expect(normalizeDisplayName("  Jane   Doe  ")).toBe("Jane Doe");
  });

  it("rejects empty names", () => {
    expect(validateDisplayName("  ").ok).toBe(false);
  });

  it("accepts reasonable names", () => {
    const r = validateDisplayName("Alex");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe("Alex");
  });
});