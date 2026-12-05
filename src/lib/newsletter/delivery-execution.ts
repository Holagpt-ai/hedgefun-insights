import {
  buildNewsletterDeliveryKey,
  isNewsletterDeliveryExecuteAuthorized,
  MAX_NEWSLETTER_DELIVERY_ATTEMPTS,
  parseNewsletterDeliveryBatchSize,
} from "@/lib/newsletter/delivery-controls";
import type { AssembledNewsletterEdition } from "@/lib/newsletter/content-assembly";
import { buildEditionKey } from "@/lib/newsletter/content-assembly";

export type NewsletterSubscriberRow = {
  email: string;
  unsubscribed_at: string | null;
};

export type NewsletterEditionRow = {
  id: string;
  edition_key: string;
};

export type NewsletterDeliveryRecipientRow = {
  delivery_key: string;
  status: string;
  attempt_count: number;
};

export interface NewsletterDeliveryDeps {
  env?: NodeJS.Dict<string>;
  loadSubscribers: (limit: number) => Promise<NewsletterSubscriberRow[]>;
  loadEdition: (editionKey: string) => Promise<NewsletterEditionRow | null>;
  upsertEdition: (edition: AssembledNewsletterEdition, tradingSession: string, editionKey: string) => Promise<NewsletterEditionRow>;
  getRecipient: (deliveryKey: string) => Promise<NewsletterDeliveryRecipientRow | null>;
  recordRecipient: (input: {
    editionId: string;
    email: string;
    deliveryKey: string;
    status: string;
    providerMessageId?: string | null;
    error?: string | null;
    attemptCount: number;
  }) => Promise<void>;
  sendEmail: (input: { to: string; subject: string; html: string; text: string }) => Promise<
    | { ok: true; providerMessageId: string }
    | { ok: false; error: string }
  >;
}

export interface NewsletterDeliveryRunSummary {
  stopReason: "disabled" | "completed" | "provider_error" | "edition_missing";
  editionKey: string;
  attempted: number;
  sent: number;
  skipped: number;
  failed: number;
}

export async function runNewsletterDeliveryBatch(
  deps: NewsletterDeliveryDeps,
  input: {
    tradingSessionIso: string;
    assembled?: AssembledNewsletterEdition;
  },
): Promise<NewsletterDeliveryRunSummary> {
  const env = deps.env ?? process.env;
  const editionKey = buildEditionKey(input.tradingSessionIso);
  if (!isNewsletterDeliveryExecuteAuthorized(env)) {
    return {
      stopReason: "disabled",
      editionKey,
      attempted: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
    };
  }

  let edition = await deps.loadEdition(editionKey);
  if (!edition && input.assembled) {
    edition = await deps.upsertEdition(input.assembled, input.tradingSessionIso.slice(0, 10), editionKey);
  }
  if (!edition) {
    return {
      stopReason: "edition_missing",
      editionKey,
      attempted: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
    };
  }

  const batchSize = parseNewsletterDeliveryBatchSize(env.NEWSLETTER_DELIVERY_BATCH_SIZE);
  const subscribers = await deps.loadSubscribers(batchSize);
  const subject = input.assembled?.subject ?? "Stocksist Market Bullets";
  const html = input.assembled?.htmlBody ?? "";
  const text = input.assembled?.textBody ?? "";

  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const sub of subscribers) {
    const email = sub.email.trim().toLowerCase();
    const deliveryKey = buildNewsletterDeliveryKey(editionKey, email);
  const existing = await deps.getRecipient(deliveryKey);
    if (existing?.status === "sent") {
      skipped += 1;
      continue;
    }
    if (sub.unsubscribed_at != null) {
      await deps.recordRecipient({
        editionId: edition.id,
        email,
        deliveryKey,
        status: "skipped_unsubscribed",
        attemptCount: existing?.attempt_count ?? 0,
      });
      skipped += 1;
      continue;
    }
    if (existing && existing.attempt_count >= MAX_NEWSLETTER_DELIVERY_ATTEMPTS) {
      skipped += 1;
      continue;
    }

    attempted += 1;
    const attemptCount = (existing?.attempt_count ?? 0) + 1;
    const result = await deps.sendEmail({ to: email, subject, html, text });
    if (result.ok === true) {
      sent += 1;
      await deps.recordRecipient({
        editionId: edition.id,
        email,
        deliveryKey,
        status: "sent",
        providerMessageId: result.providerMessageId,
        attemptCount,
      });
    } else {
      failed += 1;
      await deps.recordRecipient({
        editionId: edition.id,
        email,
        deliveryKey,
        status: "failed",
        error: result.error,
        attemptCount,
      });
    }
  }

  return {
    stopReason: failed > 0 && sent === 0 ? "provider_error" : "completed",
    editionKey,
    attempted,
    sent,
    skipped,
    failed,
  };
}