export const NEWSLETTER_CONSENT_VERSION = "market-bullets-v1" as const;

export const NEWSLETTER_CONSENT_COPY =
  "I agree to receive Stocksist Market Bullets by email. I can unsubscribe anytime.";

export function hasValidNewsletterConsent(consent: unknown): boolean {
  return consent === true;
}