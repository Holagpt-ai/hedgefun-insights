import { describe, expect, it } from "vitest";
import { hasValidNewsletterConsent } from "@/lib/newsletter/consent";

describe("newsletter consent", () => {
  it("requires explicit true", () => {
    expect(hasValidNewsletterConsent(true)).toBe(true);
    expect(hasValidNewsletterConsent(false)).toBe(false);
    expect(hasValidNewsletterConsent(undefined)).toBe(false);
  });
});