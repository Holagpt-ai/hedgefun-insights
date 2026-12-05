import { buildNewsletterDeliveryKey, MAX_NEWSLETTER_DELIVERY_ATTEMPTS } from "./delivery-controls.ts";
import { hasDurableNewsletterConsent, type SubscriberConsentRow } from "./consent.ts";
import { injectRecipientUnsubscribeFooter, newsletterUnsubscribeHmacToken } from "./unsubscribe-link.ts";

export type DeliveryRecipientStatus =
  | "pending"
  | "claimed"
  | "sent"
  | "failed"
  | "skipped_unsubscribed"
  | "skipped_ineligible"
  | "provider_accepted";

export type DispatchCandidate = SubscriberConsentRow & {
  email: string;
  delivery_key: string;
  ledger_status: string | null;
  attempt_count: number;
  claim_token: string | null;
  claimed_at: string | null;
};

export type DispatchEdition = {
  id: string;
  edition_key: string;
  subject: string;
  html_body: string;
  text_body: string;
};

export type DispatchSendResult =
  | { ok: true; providerMessageId: string }
  | { ok: false; error: string };

export interface NewsletterDispatchStore {
  listOutstandingCandidates(input: {
    editionId: string;
    editionKey: string;
    limit: number;
  }): Promise<DispatchCandidate[]>;
  tryClaimRecipient(input: {
    editionId: string;
    editionKey: string;
    email: string;
    deliveryKey: string;
    claimToken: string;
    prior: DispatchCandidate | null;
  }): Promise<"claimed" | "not_claimed">;
  markProviderAccepted(input: {
    editionId: string;
    deliveryKey: string;
    claimToken: string;
    providerMessageId: string;
    providerIdempotencyKey: string;
  }): Promise<"ok" | "ledger_conflict">;
  markSent(input: {
    editionId: string;
    deliveryKey: string;
    claimToken: string;
    providerMessageId: string;
  }): Promise<"ok" | "ledger_conflict">;
  markFailed(input: {
    editionId: string;
    deliveryKey: string;
    claimToken: string;
    error: string;
    attemptCount: number;
  }): Promise<void>;
  markSkipped(input: {
    editionId: string;
    editionKey: string;
    email: string;
    deliveryKey: string;
    status: "skipped_unsubscribed" | "skipped_ineligible";
  }): Promise<void>;
  countOutstanding(input: { editionId: string; editionKey: string }): Promise<number>;
}

export type DispatchBatchSummary = {
  stop_reason: "completed" | "provider_error" | "no_candidates" | "disabled" | "edition_missing";
  edition_key: string;
  attempted: number;
  sent: number;
  skipped: number;
  failed: number;
  remaining_outstanding: number;
};

function staleClaimMs(): number {
  return 15 * 60 * 1000;
}

export function isRecipientDispatchComplete(status: string | null): boolean {
  return status === "sent" || status === "provider_accepted";
}

export function canRetryRecipient(status: string | null, attemptCount: number, claimedAt: string | null): boolean {
  if (isRecipientDispatchComplete(status)) return false;
  if (attemptCount >= MAX_NEWSLETTER_DELIVERY_ATTEMPTS) return false;
  if (status === "claimed" && claimedAt) {
    const age = Date.now() - Date.parse(claimedAt);
    if (Number.isFinite(age) && age < staleClaimMs()) return false;
  }
  return status == null || status === "pending" || status === "failed" || status === "claimed";
}

export async function runNewsletterDispatchBatch(input: {
  store: NewsletterDispatchStore;
  edition: DispatchEdition;
  batchSize: number;
  unsubscribeSecret: string;
  sendEmail: (payload: {
    to: string;
    subject: string;
    html: string;
    text: string;
    providerIdempotencyKey: string;
  }) => Promise<DispatchSendResult>;
}): Promise<DispatchBatchSummary> {
  const editionKey = input.edition.edition_key;
  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  const candidates = await input.store.listOutstandingCandidates({
    editionId: input.edition.id,
    editionKey,
    limit: input.batchSize,
  });

  for (const candidate of candidates) {
    const email = candidate.email.trim().toLowerCase();
    const deliveryKey = buildNewsletterDeliveryKey(editionKey, email);

    if (!hasDurableNewsletterConsent(candidate)) {
      await input.store.markSkipped({
        editionId: input.edition.id,
        editionKey,
        email,
        deliveryKey,
        status: candidate.unsubscribed_at != null ? "skipped_unsubscribed" : "skipped_ineligible",
      });
      skipped += 1;
      continue;
    }

    if (!canRetryRecipient(candidate.ledger_status, candidate.attempt_count, candidate.claimed_at)) {
      skipped += 1;
      continue;
    }

    const claimToken = crypto.randomUUID();
    const claimed = await input.store.tryClaimRecipient({
      editionId: input.edition.id,
      editionKey,
      email,
      deliveryKey,
      claimToken,
      prior: candidate,
    });
    if (claimed !== "claimed") {
      skipped += 1;
      continue;
    }

    attempted += 1;
    const attemptCount = candidate.attempt_count + 1;
    const providerIdempotencyKey = deliveryKey;
    const token = await newsletterUnsubscribeHmacToken(email, input.unsubscribeSecret);
    const unsubUrl = `https://stocksist.com/unsubscribe?email=${encodeURIComponent(email)}&token=${token}`;
    const bodies = injectRecipientUnsubscribeFooter(
      input.edition.html_body,
      input.edition.text_body,
      unsubUrl,
    );

    const send = await input.sendEmail({
      to: email,
      subject: input.edition.subject,
      html: bodies.html,
      text: bodies.text,
      providerIdempotencyKey,
    });

    if (send.ok === true) {
      const marked = await input.store.markSent({
        editionId: input.edition.id,
        deliveryKey,
        claimToken,
        providerMessageId: send.providerMessageId,
      });
      if (marked === "ok") {
        sent += 1;
      } else {
        failed += 1;
      }
    } else {
      failed += 1;
      await input.store.markFailed({
        editionId: input.edition.id,
        deliveryKey,
        claimToken,
        error: send.error.slice(0, 500),
        attemptCount,
      });
    }
  }

  const remaining = await input.store.countOutstanding({
    editionId: input.edition.id,
    editionKey,
  });

  return {
    stop_reason: failed > 0 && sent === 0 && attempted > 0 ? "provider_error" : "completed",
    edition_key: editionKey,
    attempted,
    sent,
    skipped,
    failed,
    remaining_outstanding: remaining,
  };
}