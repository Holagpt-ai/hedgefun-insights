import { describe, expect, it } from "vitest";
import { mapNewsletterWelcomeResponse } from "@/lib/newsletter/welcome-client-outcome";

describe("mapNewsletterWelcomeResponse", () => {
  it("does not treat persistence-only success as full welcome delivery", () => {
    expect(mapNewsletterWelcomeResponse(true, { success: true })).toBe("error");
  });

  it("maps persisted subscription with welcome failure honestly", () => {
    expect(
      mapNewsletterWelcomeResponse(true, {
        success: true,
        subscription_persisted: true,
        welcome_sent: false,
      }),
    ).toBe("subscribed_welcome_failed");
  });

  it("acknowledges a saved subscription when welcome delivery is disabled", () => {
    expect(mapNewsletterWelcomeResponse(true, {
      success: true, subscription_persisted: true, welcome_sent: false, welcome_delivery: "disabled",
    })).toBe("success");
  });

  it("accepts explicit welcome delivery", () => {
    expect(
      mapNewsletterWelcomeResponse(true, {
        success: true,
        subscription_persisted: true,
        welcome_sent: true,
      }),
    ).toBe("success");
  });

  it("handles duplicate active subscription", () => {
    expect(mapNewsletterWelcomeResponse(true, { status: "duplicate" })).toBe("duplicate");
  });

  it("maps unverified persistence claims to error", () => {
    expect(mapNewsletterWelcomeResponse(false, { error: "Welcome email failed" })).toBe("error");
    expect(
      mapNewsletterWelcomeResponse(true, {
        success: true,
        welcome_sent: false,
      }),
    ).toBe("error");
  });
});