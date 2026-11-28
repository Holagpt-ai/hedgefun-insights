import { describe, expect, it } from "vitest";
import {
  classifySubscriberRow,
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
});