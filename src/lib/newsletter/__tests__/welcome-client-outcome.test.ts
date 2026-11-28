import { describe, expect, it } from "vitest";
import { mapNewsletterWelcomeResponse } from "@/lib/newsletter/welcome-client-outcome";

describe("mapNewsletterWelcomeResponse", () => {
  it("does not treat persistence-only success as delivered welcome", () => {
    expect(mapNewsletterWelcomeResponse(true, { success: true })).toBe("error");
    expect(mapNewsletterWelcomeResponse(true, { success: true, welcome_sent: false })).toBe(
      "error",
    );
  });

  it("accepts explicit welcome delivery", () => {
    expect(
      mapNewsletterWelcomeResponse(true, { success: true, welcome_sent: true }),
    ).toBe("success");
  });

  it("handles duplicate active subscription", () => {
    expect(mapNewsletterWelcomeResponse(true, { status: "duplicate" })).toBe("duplicate");
  });

  it("maps welcome send failure to error", () => {
    expect(mapNewsletterWelcomeResponse(false, { error: "Welcome email failed" })).toBe(
      "error",
    );
  });
});