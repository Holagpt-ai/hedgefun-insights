/**
 * Operator entry for bounded newsletter delivery batches.
 * Disabled by default — requires NEWSLETTER_DELIVERY_ENABLED=1 and NEWSLETTER_DELIVERY_EXECUTE=1.
 */
import {
  assembleNewsletterEdition,
  buildEditionKey,
  type NewsletterContentInput,
} from "../../src/lib/newsletter/content-assembly.ts";
import { runNewsletterDeliveryBatch } from "../../src/lib/newsletter/delivery-execution.ts";

const tradingSession = (process.env.NEWSLETTER_TRADING_SESSION ?? new Date().toISOString().slice(0, 10)).slice(
  0,
  10,
);

const input: NewsletterContentInput = {
  tradingSessionIso: tradingSession,
  generatedAtIso: new Date().toISOString(),
  marketSessionLabel: "U.S. pre-market",
  sections: [
    {
      kind: "unavailable",
      title: "Edition sources",
      reason:
        "Connect verified AM/PM inbox and calendar feeds before production assembly. This runner ships the execution path only.",
    },
  ],
};

const assembled = assembleNewsletterEdition(input);

void runNewsletterDeliveryBatch(
  {
    env: process.env,
    async loadSubscribers() {
      return [];
    },
    async loadEdition(editionKey: string) {
      return editionKey === buildEditionKey(tradingSession) ? { id: "local", edition_key: editionKey } : null;
    },
    async upsertEdition(edition) {
      return { id: "local", edition_key: buildEditionKey(tradingSession) };
    },
    async getRecipient() {
      return null;
    },
    async recordRecipient() {},
    async sendEmail() {
      return { ok: false, error: "disabled_local_runner" };
    },
  },
  { tradingSessionIso: tradingSession, assembled },
).then((summary) => {
  console.log(JSON.stringify({ event: "newsletter_delivery_summary", ...summary }));
});