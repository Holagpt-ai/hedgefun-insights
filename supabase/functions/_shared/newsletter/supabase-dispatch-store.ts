import type { DispatchCandidate, NewsletterDispatchStore } from "./dispatch-batch.ts";

/** Minimal admin client surface (Deno Edge + Node operator runner). */
export type NewsletterDispatchAdminClient = {
  rpc(
    fn: string,
    params: Record<string, unknown>,
  ): Promise<{ data: unknown; error: { message: string } | null }>;
  from(table: string): {
    update(values: Record<string, unknown>): unknown;
    upsert(
      values: Record<string, unknown>,
      options: { onConflict: string },
    ): PromiseLike<{ error: { message: string } | null }>;
  };
};
import { buildNewsletterDeliveryKey } from "./delivery-controls.ts";

function mapCandidate(editionKey: string, row: Record<string, unknown>): DispatchCandidate {
  const email = String(row.email ?? "").trim().toLowerCase();
  return {
    email,
    unsubscribed_at: (row.unsubscribed_at as string | null) ?? null,
    consent_at: (row.consent_at as string | null) ?? null,
    consent_version: (row.consent_version as string | null) ?? null,
    delivery_key: buildNewsletterDeliveryKey(editionKey, email),
    ledger_status: (row.ledger_status as string | null) ?? null,
    attempt_count: Number(row.attempt_count ?? 0),
    claim_token: (row.claim_token as string | null) ?? null,
    claimed_at: (row.claimed_at as string | null) ?? null,
  };
}

export function createSupabaseNewsletterDispatchStore(admin: NewsletterDispatchAdminClient): NewsletterDispatchStore {
  return {
    async listOutstandingCandidates({ editionKey, limit }) {
      const { data, error } = await admin.rpc("newsletter_list_dispatch_candidates_v1", {
        p_edition_key: editionKey,
        p_limit: limit,
      });
      if (error) throw error;
      return (data ?? []).map((row: Record<string, unknown>) => mapCandidate(editionKey, row));
    },

    async tryClaimRecipient(input) {
      const { data, error } = await admin.rpc("newsletter_try_claim_delivery_v1", {
        p_edition_id: input.editionId,
        p_email: input.email,
        p_delivery_key: input.deliveryKey,
        p_claim_token: input.claimToken,
      });
      if (error) throw error;
      return data === true ? "claimed" : "not_claimed";
    },

    async markProviderAccepted() {
      return "ledger_conflict";
    },

    async markSent({ deliveryKey, claimToken, providerMessageId }) {
      const { data, error } = await admin
        .from("newsletter_delivery_recipients")
        .update({
          status: "sent",
          provider_message_id: providerMessageId,
          sent_at: new Date().toISOString(),
        })
        .eq("delivery_key", deliveryKey)
        .eq("claim_token", claimToken)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      return data ? "ok" : "ledger_conflict";
    },

    async markFailed({ deliveryKey, claimToken, error: message, attemptCount }) {
      await admin
        .from("newsletter_delivery_recipients")
        .update({
          status: "failed",
          delivery_error: message,
          attempt_count: attemptCount,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("delivery_key", deliveryKey)
        .eq("claim_token", claimToken);
    },

    async markSkipped({ editionId, email, deliveryKey, status }) {
      await admin.from("newsletter_delivery_recipients").upsert(
        {
          edition_id: editionId,
          email,
          delivery_key: deliveryKey,
          status,
          provider_idempotency_key: deliveryKey,
        },
        { onConflict: "delivery_key" },
      );
    },

    async countOutstanding({ editionKey }) {
      const { data, error } = await admin.rpc("newsletter_list_dispatch_candidates_v1", {
        p_edition_key: editionKey,
        p_limit: 1000,
      });
      if (error) throw error;
      return (data ?? []).length;
    },
  };
}