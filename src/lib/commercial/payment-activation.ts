import { payments } from "@/lib/payments";

/**
 * Self-service checkout is off unless a PaymentProvider is registered AND
 * VITE_SELF_SERVICE_BILLING_ENABLED is exactly "true".
 */
export function isSelfServiceBillingEnabled(): boolean {
  return (
    import.meta.env.VITE_SELF_SERVICE_BILLING_ENABLED === "true" && payments !== null
  );
}

export function isPaymentProviderRegistered(): boolean {
  return payments !== null;
}