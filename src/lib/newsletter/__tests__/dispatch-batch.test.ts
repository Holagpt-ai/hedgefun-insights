import { describe, expect, it, vi } from "vitest";
import {
  canRetryRecipient,
  runNewsletterDispatchBatch,
  type DispatchCandidate,
  type NewsletterDispatchStore,
} from "../../../../supabase/functions/_shared/newsletter/dispatch-batch.ts";
import { hasDurableNewsletterConsent } from "../../../../supabase/functions/_shared/newsletter/consent.ts";

function memoryStore(seed: DispatchCandidate[]): NewsletterDispatchStore {
  const ledger = new Map<string, Record<string, unknown>>();
  return {
    async listOutstandingCandidates({ editionKey, limit }) {
      return seed
        .filter((c) => {
          const row = ledger.get(c.delivery_key);
          const status = (row?.status as string | undefined) ?? c.ledger_status;
          return canRetryRecipient(status ?? null, Number(row?.attempt_count ?? c.attempt_count), (row?.claimed_at as string) ?? c.claimed_at);
        })
        .slice(0, limit);
    },
    async tryClaimRecipient(input) {
      const existing = ledger.get(input.deliveryKey);
      if (existing?.status === "sent") return "not_claimed";
      if (existing?.status === "claimed") return "not_claimed";
      ledger.set(input.deliveryKey, {
        status: "claimed",
        claim_token: input.claimToken,
        attempt_count: Number(existing?.attempt_count ?? 0) + 1,
        claimed_at: new Date().toISOString(),
      });
      return "claimed";
    },
    async markProviderAccepted() {
      return "ledger_conflict";
    },
    async markSent({ deliveryKey, claimToken, providerMessageId }) {
      const row = ledger.get(deliveryKey);
      if (!row || row.claim_token !== claimToken) return "ledger_conflict";
      ledger.set(deliveryKey, { ...row, status: "sent", provider_message_id: providerMessageId });
      return "ok";
    },
    async markFailed({ deliveryKey, claimToken, error, attemptCount }) {
      ledger.set(deliveryKey, {
        status: "failed",
        claim_token: claimToken,
        delivery_error: error,
        attempt_count: attemptCount,
      });
    },
    async markSkipped({ deliveryKey, status }) {
      ledger.set(deliveryKey, { status });
    },
    async countOutstanding() {
      return seed.filter((c) => !ledger.get(c.delivery_key) || ledger.get(c.delivery_key)?.status !== "sent").length;
    },
  };
}

describe("newsletter dispatch batch", () => {
  it("requires durable consent", () => {
    expect(hasDurableNewsletterConsent({ unsubscribed_at: null, consent_at: null, consent_version: null })).toBe(false);
    expect(
      hasDurableNewsletterConsent({
        unsubscribed_at: null,
        consent_at: "2026-01-01T00:00:00.000Z",
        consent_version: "market-bullets-v1",
      }),
    ).toBe(true);
  });

  it("skips ineligible and sends to consented subscribers", async () => {
    const send = vi.fn(async () => ({ ok: true as const, providerMessageId: "m1" }));
    const summary = await runNewsletterDispatchBatch({
      store: memoryStore([
        {
          email: "a@example.com",
          unsubscribed_at: null,
          consent_at: "2026-01-01",
          consent_version: "v1",
          delivery_key: "k:a",
          ledger_status: null,
          attempt_count: 0,
          claim_token: null,
          claimed_at: null,
        },
        {
          email: "b@example.com",
          unsubscribed_at: null,
          consent_at: null,
          consent_version: null,
          delivery_key: "k:b",
          ledger_status: null,
          attempt_count: 0,
          claim_token: null,
          claimed_at: null,
        },
      ]),
      edition: {
        id: "e1",
        edition_key: "market-bullets-am:2026-12-05",
        subject: "Test",
        html_body: "<html><body>Hi</body></html>",
        text_body: "Hi",
      },
      batchSize: 10,
      unsubscribeSecret: "secret",
      sendEmail: send,
    });
    expect(summary.sent).toBe(1);
    expect(summary.skipped).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("prevents double send when claim is lost to another worker", async () => {
    const base = memoryStore([
      {
        email: "a@example.com",
        unsubscribed_at: null,
        consent_at: "2026-01-01",
        consent_version: "v1",
        delivery_key: "k:a",
        ledger_status: null,
        attempt_count: 0,
        claim_token: null,
        claimed_at: null,
      },
    ]);
    const store: NewsletterDispatchStore = {
      ...base,
      async tryClaimRecipient() {
        return "not_claimed";
      },
    };
    const send = vi.fn();
    const summary = await runNewsletterDispatchBatch({
      store,
      edition: {
        id: "e1",
        edition_key: "market-bullets-am:2026-12-05",
        subject: "Test",
        html_body: "<html></html>",
        text_body: "Hi",
      },
      batchSize: 5,
      unsubscribeSecret: "secret",
      sendEmail: send,
    });
    expect(send).not.toHaveBeenCalled();
    expect(summary.skipped).toBe(1);
  });
});