import { describe, expect, it, vi } from "vitest";
import { assembleNewsletterEdition } from "@/lib/newsletter/content-assembly";
import { runNewsletterDeliveryBatch } from "@/lib/newsletter/delivery-execution";

describe("newsletter delivery execution", () => {
  it("stays disabled without explicit execute authorization", async () => {
    const summary = await runNewsletterDeliveryBatch(
      {
        env: {},
        loadSubscribers: async () => [],
        loadEdition: async () => null,
        upsertEdition: async () => ({ id: "e1", edition_key: "k" }),
        getRecipient: async () => null,
        recordRecipient: async () => {},
        sendEmail: async () => ({ ok: true, providerMessageId: "m1" }),
      },
      {
        tradingSessionIso: "2026-12-05",
        assembled: assembleNewsletterEdition({
          tradingSessionIso: "2026-12-05",
          generatedAtIso: "2026-12-05T11:00:00.000Z",
          marketSessionLabel: "Pre-market",
          sections: [],
        }),
      },
    );
    expect(summary.stopReason).toBe("disabled");
    expect(summary.attempted).toBe(0);
  });

  it("skips unsubscribed recipients and prevents duplicate sends", async () => {
    const send = vi.fn(async () => ({ ok: true as const, providerMessageId: "r1" }));
    const summary = await runNewsletterDeliveryBatch(
      {
        env: { NEWSLETTER_DELIVERY_ENABLED: "1", NEWSLETTER_DELIVERY_EXECUTE: "1" },
        loadSubscribers: async () => [
          { email: "active@example.com", unsubscribed_at: null },
          { email: "gone@example.com", unsubscribed_at: "2026-01-01T00:00:00.000Z" },
        ],
        loadEdition: async () => null,
        upsertEdition: async () => ({ id: "ed1", edition_key: "market-bullets:2026-12-05" }),
        getRecipient: async (key) =>
          key.includes("active@example.com")
            ? { delivery_key: key, status: "sent", attempt_count: 1 }
            : null,
        recordRecipient: async () => {},
        sendEmail: send,
      },
      {
        tradingSessionIso: "2026-12-05",
        assembled: assembleNewsletterEdition({
          tradingSessionIso: "2026-12-05",
          generatedAtIso: "2026-12-05T11:00:00.000Z",
          marketSessionLabel: "Pre-market",
          sections: [],
        }),
      },
    );
    expect(send).not.toHaveBeenCalled();
    expect(summary.skipped).toBeGreaterThanOrEqual(2);
  });
});