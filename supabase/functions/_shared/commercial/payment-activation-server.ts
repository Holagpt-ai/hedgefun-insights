/**
 * Server-side billing activation (R08) — fail closed unless owner + processor configured.
 */

export type PaymentProcessorId = "stripe" | "mock";

export function resolvePaymentProcessor(
  readEnv: (key: string) => string | undefined,
): PaymentProcessorId | null {
  const raw = (readEnv("PAYMENT_PROCESSOR") ?? "").trim().toLowerCase();
  if (raw === "stripe") {
    if (!readEnv("STRIPE_SECRET_KEY")?.trim()) return null;
    return "stripe";
  }
  if (raw === "mock") {
    if (readEnv("PAYMENT_ALLOW_MOCK") !== "true") return null;
    return "mock";
  }
  return null;
}

export function isServerSelfServiceBillingEnabled(
  readEnv: (key: string) => string | undefined,
): boolean {
  if (readEnv("SELF_SERVICE_BILLING_ENABLED") !== "true") return false;
  if (readEnv("PAYMENT_OWNER_AUTHORIZED") !== "true") return false;
  return resolvePaymentProcessor(readEnv) !== null;
}

export function isWebhookIngressEnabled(
  readEnv: (key: string) => string | undefined,
): boolean {
  if (readEnv("PAYMENT_WEBHOOK_ENABLED") !== "true") return false;
  if (readEnv("PAYMENT_OWNER_AUTHORIZED") !== "true") return false;
  return resolvePaymentProcessor(readEnv) !== null;
}