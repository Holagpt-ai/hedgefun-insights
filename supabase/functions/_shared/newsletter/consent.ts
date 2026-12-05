export const NEWSLETTER_CONSENT_VERSION = "market-bullets-v1";

export type SubscriberConsentRow = {
  unsubscribed_at: string | null;
  consent_at: string | null;
  consent_version: string | null;
};

/** Delivery requires explicit consent evidence; legacy rows without consent are ineligible. */
export function hasDurableNewsletterConsent(row: SubscriberConsentRow): boolean {
  if (row.unsubscribed_at != null) return false;
  if (row.consent_at != null) return true;
  if (row.consent_version != null && row.consent_version.trim() !== "") return true;
  return false;
}