import type { PaymentProvider } from "@/lib/payments/types";

/** Vitest/dev only — never registered in production `payments` export. */
export function createMockPaymentProvider(): PaymentProvider {
  return {
    async createCheckout(params) {
      return {
        checkoutId: "mock_chk",
        checkoutUrl: `${params.successUrl}?mock_checkout=1`,
        customerId: params.customerId ?? "mock_cus",
      };
    },
    async createSubscription(params) {
      return {
        subscriptionId: "mock_sub",
        customerId: params.customerId,
        status: "active",
        currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
        priceId: params.priceId,
      };
    },
    async cancelSubscription() {},
    async getSubscription(subscriptionId) {
      return {
        subscriptionId,
        customerId: "mock_cus",
        status: "active",
        currentPeriodEnd: new Date(),
        priceId: "mock_price",
      };
    },
    async createCustomer(params) {
      return { customerId: "mock_cus", email: params.email };
    },
    async handleWebhook() {
      return { type: "payment.completed" };
    },
  };
}