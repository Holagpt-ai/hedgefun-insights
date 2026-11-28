import { describe, expect, it } from "vitest";
import {
  classifySubscriberRow,
  interpretConcurrentResubscribe,
  shouldSendWelcomeEmail,
} from "@/lib/newsletter/subscriber-lifecycle";

describe("subscriber lifecycle", () => {
  it("classifies list phases", () => {
    expect(classifySubscriberRow(null)).toBe("not_on_list");
    expect(classifySubscriberRow({ unsubscribed_at: null })).toBe("active");
    expect(classifySubscriberRow({ unsubscribed_at: "2026-01-01" })).toBe("unsubscribed");
  });

  it("welcome email only for new or resubscribe", () => {
    expect(shouldSendWelcomeEmail("not_on_list")).toBe(true);
    expect(shouldSendWelcomeEmail("unsubscribed")).toBe(true);
  });

  it("concurrent resubscribe: winner sends welcome, loser is duplicate active", () => {
    expect(
      interpretConcurrentResubscribe({
        transitionRow: { email: "a@example.com" },
        currentRow: null,
      }),
    ).toBe("send_welcome");
    expect(
      interpretConcurrentResubscribe({
        transitionRow: null,
        currentRow: { unsubscribed_at: null },
      }),
    ).toBe("duplicate_active");
    expect(
      interpretConcurrentResubscribe({
        transitionRow: null,
        currentRow: { unsubscribed_at: "2026-01-01" },
      }),
    ).toBe("failed");
  });
});