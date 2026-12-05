import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  resetConversionEventDedupeForTests,
  trackNewsletterSubscription,
  trackSignupInitiated,
} from "@/lib/analytics/conversion-events";

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

import { trackEvent } from "@/lib/analytics";

describe("conversion events", () => {
  beforeEach(() => {
    resetConversionEventDedupeForTests();
    vi.mocked(trackEvent).mockClear();
  });

  it("dedupes rapid duplicate signup initiation events", () => {
    trackSignupInitiated("footer");
    trackSignupInitiated("footer");
    expect(trackEvent).toHaveBeenCalledTimes(1);
  });

  it("emits newsletter subscription with status", () => {
    trackNewsletterSubscription({ source: "newsletter_page", status: "success" });
    expect(trackEvent).toHaveBeenCalledWith("newsletter_subscribe", {
      source: "newsletter_page",
      status: "success",
    });
  });
});