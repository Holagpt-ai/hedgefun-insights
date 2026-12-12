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
  BrokerSyncPageRequest,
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

export type FixtureReadOnlyAdapterOptions = {
  executions?: BrokerHistoricalExecution[];
  ignorePageSize?: boolean;
  connectionState?: BrokerConnectionStatus["state"];
};

export function createFixtureReadOnlyBrokerAdapter(
  executions: BrokerHistoricalExecution[] = [],
  options: FixtureReadOnlyAdapterOptions = {},
): ReadOnlyBrokerAdapter {
  const allExecutions = options.executions ?? executions;
  const ignorePageSize = options.ignorePageSize === true;
  const connectionState = options.connectionState ?? "connected";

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
        state: connectionState,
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

    async listHistoricalOrders(
      _externalAccountId: string,
      _request: BrokerSyncPageRequest,
    ): Promise<BrokerSyncPage<BrokerHistoricalOrder>> {
      return { items: [], nextCursor: null, hasMore: false };
    },

    async listHistoricalExecutions(
      _externalAccountId: string,
      request: BrokerSyncPageRequest,
    ): Promise<BrokerSyncPage<BrokerHistoricalExecution>> {
      const offset = request.cursor ? Number(request.cursor) : 0;
      const pageSize = request.pageSize;
      const slice = ignorePageSize
        ? allExecutions
        : allExecutions.slice(offset, offset + pageSize);
      const nextOffset = offset + slice.length;
      const hasMore = ignorePageSize
        ? false
        : nextOffset < allExecutions.length;
      return {
        items: slice,
        nextCursor: hasMore ? String(nextOffset) : null,
        hasMore,
      };
    },
  };
}