import type { ReadOnlyBrokerAdapter } from "@/lib/broker-connectivity/read-only-adapter";
import type {
  BrokerConnectionStatus,
  BrokerHistoricalExecution,
  BrokerHistoricalOrder,
  BrokerReadOnlyAccount,
  BrokerReadOnlyBalance,
  BrokerReadOnlyCapabilities,
  BrokerReadOnlyPosition,
  BrokerSyncPage,
} from "@/lib/broker-connectivity/types";

const FIXTURE_CAPABILITIES: BrokerReadOnlyCapabilities = {
  accounts: true,
  balances: true,
  buyingPower: true,
  positions: true,
  historicalOrders: true,
  historicalExecutions: true,
  transactions: false,
  realtimeQuotes: false,
};

export function createFixtureReadOnlyBrokerAdapter(
  executions: BrokerHistoricalExecution[] = [],
): ReadOnlyBrokerAdapter {
  return {
    providerId: "fixture",
    displayName: "Fixture read-only broker (test)",

    getCapabilities(): BrokerReadOnlyCapabilities {
      return { ...FIXTURE_CAPABILITIES };
    },

    async getConnectionStatus(): Promise<BrokerConnectionStatus> {
      return {
        connectionId: "fixture-conn",
        providerId: "fixture",
        state: "connected",
        lastSuccessAt: new Date().toISOString(),
        lastAttemptAt: new Date().toISOString(),
        lastErrorCode: null,
        dataFreshness: "fresh",
      };
    },

    async listAccounts(): Promise<BrokerReadOnlyAccount[]> {
      return [{
        externalAccountId: "fixture-acct-1",
        displayName: "Fixture account",
        currency: "USD",
        isPrimary: true,
      }];
    },

    async getBalances(
      externalAccountId: string,
    ): Promise<BrokerReadOnlyBalance | null> {
      if (externalAccountId !== "fixture-acct-1") return null;
      return {
        externalAccountId,
        cash: 25_000,
        equity: 25_000,
        buyingPower: 25_000,
        currency: "USD",
        asOf: new Date().toISOString(),
      };
    },

    async listPositions(
      externalAccountId: string,
    ): Promise<BrokerReadOnlyPosition[]> {
      if (externalAccountId !== "fixture-acct-1") return [];
      return [];
    },

    async listHistoricalOrders(): Promise<BrokerSyncPage<BrokerHistoricalOrder>> {
      return { items: [], nextCursor: null, hasMore: false };
    },

    async listHistoricalExecutions(
      _externalAccountId: string,
      cursor?: string | null,
    ): Promise<BrokerSyncPage<BrokerHistoricalExecution>> {
      if (cursor) {
        return { items: [], nextCursor: null, hasMore: false };
      }
      return {
        items: executions,
        nextCursor: executions.length > 0 ? "page-2" : null,
        hasMore: executions.length > 0,
      };
    },
  };
}