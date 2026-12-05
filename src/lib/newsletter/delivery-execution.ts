import {
  isNewsletterDeliveryExecuteAuthorized,
  parseNewsletterDeliveryBatchSize,
} from "@/lib/newsletter/delivery-controls";
import { buildEditionKey, type AssembledNewsletterEdition } from "@/lib/newsletter/content-assembly";
import {
  runNewsletterDispatchBatch,
  type DispatchBatchSummary,
  type NewsletterDispatchStore,
} from "../../../supabase/functions/_shared/newsletter/dispatch-batch.ts";

export type { DispatchBatchSummary as NewsletterDeliveryRunSummary };

export interface NewsletterDeliveryDeps {
  env?: NodeJS.Dict<string>;
  store: NewsletterDispatchStore;
  upsertEdition?: (
    edition: AssembledNewsletterEdition,
    tradingSession: string,
    editionKey: string,
  ) => Promise<{ id: string; edition_key: string }>;
  loadEdition?: (editionKey: string) => Promise<{ id: string; edition_key: string; subject: string; html_body: string; text_body: string } | null>;
  unsubscribeSecret: string;
  sendEmail: Parameters<typeof runNewsletterDispatchBatch>[0]["sendEmail"];
}

export async function runNewsletterDeliveryBatch(
  deps: NewsletterDeliveryDeps,
  input: {
    tradingSessionIso: string;
    editionKind?: string;
    assembled?: AssembledNewsletterEdition;
  },
): Promise<DispatchBatchSummary & { stopReason: DispatchBatchSummary["stop_reason"] }> {
  const env = deps.env ?? process.env;
  const editionKey = buildEditionKey(input.tradingSessionIso, input.editionKind ?? "market-bullets-am");

  if (!isNewsletterDeliveryExecuteAuthorized(env)) {
    return {
      stop_reason: "disabled",
      stopReason: "disabled",
      edition_key: editionKey,
      attempted: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      remaining_outstanding: 0,
    };
  }

  let edition = deps.loadEdition ? await deps.loadEdition(editionKey) : null;
  if (!edition && input.assembled && deps.upsertEdition) {
    const row = await deps.upsertEdition(
      input.assembled,
      input.tradingSessionIso.slice(0, 10),
      editionKey,
    );
    edition = {
      ...row,
      subject: input.assembled.subject,
      html_body: input.assembled.htmlBody,
      text_body: input.assembled.textBody,
    };
  }
  if (!edition) {
    return {
      stop_reason: "no_candidates",
      stopReason: "no_candidates",
      edition_key: editionKey,
      attempted: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      remaining_outstanding: 0,
    };
  }

  const batchSize = parseNewsletterDeliveryBatchSize(env.NEWSLETTER_DELIVERY_BATCH_SIZE);
  const summary = await runNewsletterDispatchBatch({
    store: deps.store,
    edition,
    batchSize,
    unsubscribeSecret: deps.unsubscribeSecret,
    sendEmail: deps.sendEmail,
  });

  return { ...summary, stopReason: summary.stop_reason };
}