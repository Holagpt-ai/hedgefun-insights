import type {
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
  executions: BrokerHistoricalExecution[];
}

export interface BrokerSyncPersistence {
  persistExecutions(batch: BrokerSyncImportBatch): Promise<{ ok: boolean }>;
  loadCursor(integrationId: string, resource: string): Promise<BrokerSyncCursor | null>;
  saveCursor(cursor: BrokerSyncCursor): Promise<void>;
}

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
  }): Promise<
    { ok: true; imported: number; nextCursor: string | null } | { ok: false }
  > {
    const resource = input.resource ?? "executions";
    const existing = await this.persistence.loadCursor(
      input.integrationId,
      resource,
    );
    const page: BrokerSyncPage<BrokerHistoricalExecution> = await this.adapter
      .listHistoricalExecutions(
        input.externalAccountId,
        existing?.cursor ?? null,
      );
    const bounded = page.items.slice(0, this.pageSize);
    const persist = await this.persistence.persistExecutions({
      integrationId: input.integrationId,
      journalAccountId: input.journalAccountId,
      userId: input.userId,
      providerId: this.adapter.providerId,
      executions: bounded,
    });
    if (!persist.ok) {
      return { ok: false };
    }
    if (page.nextCursor) {
      await this.persistence.saveCursor({
        integrationId: input.integrationId,
        resource,
        cursor: page.nextCursor,
        updatedAt: new Date().toISOString(),
      });
    }
    return { ok: true, imported: bounded.length, nextCursor: page.nextCursor };
  }
}