import type {
  BrokerConnectionStatus,
  BrokerHistoricalExecution,
  BrokerHistoricalOrder,
  BrokerProviderId,
  BrokerReadOnlyAccount,
  BrokerReadOnlyBalance,
  BrokerReadOnlyCapabilities,
  BrokerReadOnlyPosition,
  BrokerSyncPage,
  BrokerSyncPageRequest,
} from "@/lib/broker-connectivity/types";

/**
 * Read-only brokerage connectivity — no order submission surface (R09).
 * Execution remains on {@link BrokerAdapter} in the execution layer.
 */
export interface ReadOnlyBrokerAdapter {
  readonly providerId: BrokerProviderId;
  readonly displayName: string;

  getCapabilities(): BrokerReadOnlyCapabilities;

  getConnectionStatus(): Promise<BrokerConnectionStatus>;

  listAccounts(): Promise<BrokerReadOnlyAccount[]>;

  getBalances(
    externalAccountId: string,
  ): Promise<BrokerReadOnlyBalance | null>;

  listPositions(
    externalAccountId: string,
  ): Promise<BrokerReadOnlyPosition[]>;

  listHistoricalOrders(
    externalAccountId: string,
    request: BrokerSyncPageRequest,
  ): Promise<BrokerSyncPage<BrokerHistoricalOrder>>;

  listHistoricalExecutions(
    externalAccountId: string,
    request: BrokerSyncPageRequest,
  ): Promise<BrokerSyncPage<BrokerHistoricalExecution>>;
}

/** Type guard — read-only adapters must not expose execution methods. */
export function isReadOnlyBrokerAdapter(
  value: unknown,
): value is ReadOnlyBrokerAdapter {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.providerId === "string" &&
    typeof candidate.getConnectionStatus === "function" &&
    typeof candidate.listAccounts === "function" &&
    !("submitOrder" in candidate) &&
    !("cancelOrder" in candidate) &&
    !("closePosition" in candidate)
  );
}