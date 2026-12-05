/** Newsletter delivery automation gates — disabled by default. */

export const NEWSLETTER_DELIVERY_ENABLED_ENV = "NEWSLETTER_DELIVERY_ENABLED";
export const NEWSLETTER_DELIVERY_EXECUTE_ENV = "NEWSLETTER_DELIVERY_EXECUTE";
export const NEWSLETTER_DELIVERY_AUTHORIZED_ENV = "NEWSLETTER_DELIVERY_AUTHORIZED";
export const NEWSLETTER_DELIVERY_BATCH_SIZE_ENV = "NEWSLETTER_DELIVERY_BATCH_SIZE";

export const DEFAULT_NEWSLETTER_DELIVERY_BATCH_SIZE = 50;
export const MAX_NEWSLETTER_DELIVERY_BATCH_SIZE = 100;
export const MAX_NEWSLETTER_DELIVERY_ATTEMPTS = 3;

export function parseNewsletterDeliveryBatchSize(raw: string | undefined): number {
  const n = Number.parseInt((raw ?? "").trim(), 10);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_NEWSLETTER_DELIVERY_BATCH_SIZE;
  return Math.min(n, MAX_NEWSLETTER_DELIVERY_BATCH_SIZE);
}

export function isNewsletterDeliveryExecuteAuthorized(env: NodeJS.Dict<string> = process.env): boolean {
  return env[NEWSLETTER_DELIVERY_ENABLED_ENV] === "1" && env[NEWSLETTER_DELIVERY_EXECUTE_ENV] === "1";
}

export function isNewsletterDeliveryOperatorAuthorized(env: NodeJS.Dict<string> = process.env): boolean {
  return env[NEWSLETTER_DELIVERY_AUTHORIZED_ENV] === "1";
}

export function buildNewsletterDeliveryKey(editionKey: string, email: string): string {
  return `${editionKey}:${email.trim().toLowerCase()}`;
}