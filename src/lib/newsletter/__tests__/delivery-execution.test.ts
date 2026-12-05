import { describe, expect, it, vi } from "vitest";
import { runNewsletterDeliveryBatch } from "@/lib/newsletter/delivery-execution";
import { assembleNewsletterEdition } from "@/lib/newsletter/content-assembly";
import type { NewsletterDispatchStore } from "../../../../supabase/functions/_shared/newsletter/dispatch-batch.ts";

const noopStore: NewsletterDispatchStore = {
  listOutstandingCandidates: async () => [],
  tryClaimRecipient: async () => "not_claimed",
  markProviderAccepted: async () => "ledger_conflict",
  markSent: async () => "ok",
  markFailed: async () => {},
  markSkipped: async () => {},
  countOutstanding: async () => 0,
};

describe("newsletter delivery execution wrapper", () => {
  it("stays disabled without explicit execute authorization", async () => {
    const summary = await runNewsletterDeliveryBatch(
      {
        env: {},
        store: noopStore,
        unsubscribeSecret: "secret",
        sendEmail: vi.fn(),
      },
      {
        tradingSessionIso: "2026-12-05",
        assembled: assembleNewsletterEdition({
          tradingSessionIso: "2026-12-05",
          generatedAtIso: "2026-12-05T11:00:00.000Z",
          marketSessionLabel: "Pre-market",
          sections: [{ kind: "headline", text: "Hello" }],
        }),
      },
    );
    expect(summary.stop_reason).toBe("disabled");
    expect(summary.attempted).toBe(0);
  });
});