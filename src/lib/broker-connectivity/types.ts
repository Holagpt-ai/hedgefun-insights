/** Provider-neutral read-only brokerage domain types (R09). No vendor SDK fields. */

export const BROKER_CONNECTION_STATES = [
  "disconnected",
  "authorization_required",
  "connected",
  "synchronizing",
  "synchronized",
  "partial",
  "provider_unavailable",
  "authorization_expired",
  "revoked",
  "failed",
] as const;

export type BrokerConnectionState = (typeof BROKER_CONNECTION_STATES)[number];

export type BrokerProviderId = string;

export type BrokerConnectionId = string;

export type BrokerExternalAccountId = string;

export type BrokerExternalOrderId = string;

export type BrokerExternalExecutionId = string;

export interface BrokerReadOnlyCapabilities {
  accounts: boolean;
  balances: boolean;
  buyingPower: boolean;
  positions: boolean;
  historicalOrders: boolean;
  historicalExecutions: boolean;
  transactions: boolean;
  realtimeQuotes: boolean;
}

export interface BrokerConnectionStatus {
  connectionId: BrokerConnectionId;
  providerId: BrokerProviderId;
  state: BrokerConnectionState;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  lastErrorCode: string | null;
  dataFreshness: "fresh" | "stale" | "unknown";
}

export interface BrokerReadOnlyAccount {
  externalAccountId: BrokerExternalAccountId;
  displayName: string;
  currency: string;
  isPrimary: boolean;
}

export interface BrokerReadOnlyBalance {
  externalAccountId: BrokerExternalAccountId;
  cash: number | null;
  equity: number | null;
  buyingPower: number | null;
  currency: string;
  asOf: string | null;
}

export interface BrokerReadOnlyPosition {
  externalAccountId: BrokerExternalAccountId;
  symbol: string;
  quantity: number;
  averageEntryPrice: number | null;
  marketValue: number | null;
  side: "long" | "short";
  asOf: string | null;
}

export interface BrokerHistoricalOrder {
  externalOrderId: BrokerExternalOrderId;
  externalAccountId: BrokerExternalAccountId;
  symbol: string;
  side: "buy" | "sell";
  status: string;
  quantity: number;
  filledQuantity: number;
  submittedAt: string;
  updatedAt: string;
}

export interface BrokerHistoricalExecution {
  externalExecutionId: BrokerExternalExecutionId;
  externalOrderId: BrokerExternalOrderId | null;
  externalAccountId: BrokerExternalAccountId;
  symbol: string;
  side: "buy" | "sell";
  quantity: number;
  price: number;
  fees: number;
  currency: string;
  executedAt: string;
  assetClass?: "stock" | "equity_option" | "crypto_spot";
}

export interface BrokerSyncCursor {
  integrationId: string;
  externalAccountId: BrokerExternalAccountId;
  resource: string;
  cursor: string | null;
  updatedAt: string | null;
}

export interface BrokerSyncPageRequest {
  cursor?: string | null;
  pageSize: number;
}

export interface BrokerSyncPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}