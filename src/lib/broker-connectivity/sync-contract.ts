import type {
  BrokerExternalAccountId,
  BrokerHistoricalExecution,
  BrokerSyncCursor,
  BrokerSyncPage,
} from "@/lib/broker-connectivity/types";
import type { ReadOnlyBrokerAdapter } from "@/lib/broker-connectivity/read-only-adapter";

export interface BrokerSyncImportBatch {
  integrationId: string;
  journalAccountId: string;
  userId: string;
  providerId: string;
  externalAccountId: BrokerExternalAccountId;
  executions: BrokerHistoricalExecution[];
}

export interface BrokerSyncPersistenceResult {
  ok: boolean;
  confirmedImported: number;
}

export interface BrokerSyncPersistence {
  persistExecutions(batch: BrokerSyncImportBatch): Promise<BrokerSyncPersistenceResult>;
  loadCursor(
    integrationId: string,
    externalAccountId: string,
    resource: string,
  ): Promise<BrokerSyncCursor | null>;
  saveCursor(cursor: BrokerSyncCursor): Promise<void>;
}

export type BrokerSyncExecutionsResult =
  | {
      ok: true;
      confirmedImported: number;
      nextCursor: string | null;
      processedProviderRecords: number;
    }
  | {
      ok: false;
      code:
        | "SYNC_PERSISTENCE_FAILED"
        | "PROVIDER_PAGE_OVERSIZED"
        | "PROVIDER_UNAVAILABLE";
      confirmedImported: number;
    };

/**
 * Inactive synchronization orchestrator contract (R09 — fixtures only).
 * No production cron or background worker.
 */
export class BrokerSyncService {
  constructor(
    private readonly adapter: ReadOnlyBrokerAdapter,
    private readonly persistence: BrokerSyncPersistence,
    private readonly pageSize: number = 50,
  ) {}

  async syncExecutions(input: {
    integrationId: string;
    journalAccountId: string;
    userId: string;
    externalAccountId: string;
    resource?: string;
  }): Promise<BrokerSyncExecutionsResult> {
    const resource = input.resource ?? "executions";
    const existing = await this.persistence.loadCursor(
      input.integrationId,
      input.externalAccountId,
      resource,
    );

    let page: BrokerSyncPage<BrokerHistoricalExecution>;
    try {
      page = await this.adapter.listHistoricalExecutions(input.externalAccountId, {
        cursor: existing?.cursor ?? null,
        pageSize: this.pageSize,
      });
    } catch {
      return {
        ok: false,
        code: "PROVIDER_UNAVAILABLE",
        confirmedImported: 0,
      };
    }

    if (page.items.length > this.pageSize) {
      return {
        ok: false,
        code: "PROVIDER_PAGE_OVERSIZED",
        confirmedImported: 0,
      };
    }

    let confirmedImported = 0;
    for (let offset = 0; offset < page.items.length; offset += this.pageSize) {
      const chunk = page.items.slice(offset, offset + this.pageSize);
      if (chunk.length === 0) continue;
      const persist = await this.persistence.persistExecutions({
        integrationId: input.integrationId,
        journalAccountId: input.journalAccountId,
        userId: input.userId,
        providerId: this.adapter.providerId,
        externalAccountId: input.externalAccountId,
        executions: chunk,
      });
      if (!persist.ok) {
        return {
          ok: false,
          code: "SYNC_PERSISTENCE_FAILED",
          confirmedImported,
        };
      }
      confirmedImported += persist.confirmedImported;
    }

    const terminalPage = !page.hasMore && page.items.length < this.pageSize;
    const nextCursor = terminalPage
      ? null
      : page.hasMore
        ? page.nextCursor
        : page.nextCursor ?? null;

    if (!terminalPage && page.hasMore && !page.nextCursor) {
      return {
        ok: false,
        code: "PROVIDER_UNAVAILABLE",
        confirmedImported,
      };
    }

    await this.persistence.saveCursor({
      integrationId: input.integrationId,
      externalAccountId: input.externalAccountId,
      resource,
      cursor: nextCursor,
      updatedAt: new Date().toISOString(),
    });

    return {
      ok: true,
      confirmedImported,
      nextCursor,
      processedProviderRecords: page.items.length,
    };
  }
}