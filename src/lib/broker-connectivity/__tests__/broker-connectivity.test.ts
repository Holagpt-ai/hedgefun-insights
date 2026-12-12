import { describe, expect, it } from "vitest";
import {
  BrokerConnectionService,
  createFixtureReadOnlyBrokerAdapter,
  isReadOnlyBrokerAdapter,
  sanitizeBrokerProviderError,
} from "@/lib/broker-connectivity";
import { BrokerSyncService } from "@/lib/broker-connectivity/sync-contract";

function baseConnectionService(deps: Partial<ConstructorParameters<typeof BrokerConnectionService>[0]> = {}) {
  return new BrokerConnectionService({
    resolveAuthenticatedUserId: () => "u1",
    resolvePolicy: () => ({
      ownerAuthorized: true,
      configuredProviderId: "fixture",
      connectionsEnabled: true,
      credentialsReady: true,
    }),
    resolveIntegration: async () => ({
      integrationId: "int-1",
      userId: "u1",
      providerId: "fixture",
      authorizationState: "connected",
    }),
    resolveReadOnlyAdapter: () => createFixtureReadOnlyBrokerAdapter(),
    ...deps,
  });
}

describe("broker connectivity (R09)", () => {
  it("read-only fixture adapter exposes no execution methods", () => {
    const adapter = createFixtureReadOnlyBrokerAdapter();
    expect(isReadOnlyBrokerAdapter(adapter)).toBe(true);
    expect("submitOrder" in adapter).toBe(false);
  });

  it("connection service fail-closed when disabled", async () => {
    const service = baseConnectionService({
      resolvePolicy: () => ({
        ownerAuthorized: true,
        configuredProviderId: "fixture",
        connectionsEnabled: false,
        credentialsReady: true,
      }),
    });
    const result = await service.connect({ integrationId: "int-1", providerId: "fixture" });
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(result.code).toBe("BROKER_CONNECTION_DISABLED");
    }
  });

  it("connection service requires credential readiness", async () => {
    const service = baseConnectionService({
      resolvePolicy: () => ({
        ownerAuthorized: true,
        configuredProviderId: "fixture",
        connectionsEnabled: true,
        credentialsReady: false,
      }),
    });
    const result = await service.connect({ integrationId: "int-1", providerId: "fixture" });
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.code).toBe("BROKER_CREDENTIAL_STORE_UNAVAILABLE");
  });

  it("rejects unauthenticated connections", async () => {
    const service = baseConnectionService({
      resolveAuthenticatedUserId: () => null,
    });
    const result = await service.connect({ integrationId: "int-1", providerId: "fixture" });
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.code).toBe("BROKER_UNAUTHENTICATED");
  });

  it("rejects integration ownership mismatch", async () => {
    const service = baseConnectionService({
      resolveIntegration: async () => ({
        integrationId: "int-1",
        userId: "other-user",
        providerId: "fixture",
        authorizationState: "connected",
      }),
    });
    const result = await service.connect({ integrationId: "int-1", providerId: "fixture" });
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.code).toBe("BROKER_INTEGRATION_FORBIDDEN");
  });

  it("rejects expired and revoked authorization", async () => {
    const expired = baseConnectionService({
      resolveIntegration: async () => ({
        integrationId: "int-1",
        userId: "u1",
        providerId: "fixture",
        authorizationState: "authorization_expired",
      }),
    });
    const expiredResult = await expired.connect({ integrationId: "int-1", providerId: "fixture" });
    expect(expiredResult.ok).toBe(false);
    if (expiredResult.ok === false) expect(expiredResult.code).toBe("BROKER_AUTHORIZATION_EXPIRED");

    const revoked = baseConnectionService({
      resolveReadOnlyAdapter: () =>
        createFixtureReadOnlyBrokerAdapter([], { connectionState: "revoked" }),
    });
    const revokedResult = await revoked.connect({ integrationId: "int-1", providerId: "fixture" });
    expect(revokedResult.ok).toBe(false);
    if (revokedResult.ok === false) expect(revokedResult.code).toBe("BROKER_AUTHORIZATION_REVOKED");
  });

  it("sync advances cursor only after persistence succeeds", async () => {
    const executions = [
      {
        externalExecutionId: "ex-1",
        externalOrderId: "ord-1",
        externalAccountId: "fixture-acct-1",
        symbol: "AAPL",
        side: "buy" as const,
        quantity: 1,
        price: 100,
        fees: 0,
        currency: "USD",
        executedAt: "2026-12-12T15:00:00.000Z",
      },
      {
        externalExecutionId: "ex-2",
        externalOrderId: "ord-2",
        externalAccountId: "fixture-acct-1",
        symbol: "AAPL",
        side: "sell" as const,
        quantity: 1,
        price: 101,
        fees: 0,
        currency: "USD",
        executedAt: "2026-12-12T15:30:00.000Z",
      },
    ];
    const adapter = createFixtureReadOnlyBrokerAdapter(executions);
    let savedCursor: string | null | undefined;
    const sync = new BrokerSyncService(adapter, {
      async persistExecutions(batch) {
        return { ok: true, confirmedImported: batch.executions.length };
      },
      async loadCursor() {
        return null;
      },
      async saveCursor(cursor) {
        savedCursor = cursor.cursor;
      },
    }, 1);
    const result = await sync.syncExecutions({
      integrationId: "int-1",
      journalAccountId: "acct-1",
      userId: "u1",
      externalAccountId: "fixture-acct-1",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.confirmedImported).toBe(1);
      expect(result.processedProviderRecords).toBe(1);
      expect(savedCursor).toBe("1");
    }
  });

  it("rejects oversized provider pages without discarding records", async () => {
    const adapter = createFixtureReadOnlyBrokerAdapter(
      Array.from({ length: 3 }, (_, i) => ({
        externalExecutionId: `ex-${i}`,
        externalOrderId: null,
        externalAccountId: "fixture-acct-1",
        symbol: "AAPL",
        side: "buy" as const,
        quantity: 1,
        price: 100,
        fees: 0,
        currency: "USD",
        executedAt: "2026-12-12T16:00:00.000Z",
      })),
      { ignorePageSize: true },
    );
    let cursorSaved = false;
    const sync = new BrokerSyncService(adapter, {
      async persistExecutions() {
        return { ok: true, confirmedImported: 0 };
      },
      async loadCursor() {
        return null;
      },
      async saveCursor() {
        cursorSaved = true;
      },
    }, 2);
    const result = await sync.syncExecutions({
      integrationId: "int-1",
      journalAccountId: "acct-1",
      userId: "u1",
      externalAccountId: "fixture-acct-1",
    });
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.code).toBe("PROVIDER_PAGE_OVERSIZED");
    expect(cursorSaved).toBe(false);
  });

  it("does not advance cursor after partial persistence failure", async () => {
    const executions = Array.from({ length: 2 }, (_, i) => ({
      externalExecutionId: `ex-${i}`,
      externalOrderId: null,
      externalAccountId: "fixture-acct-1",
      symbol: "AAPL",
      side: "buy" as const,
      quantity: 1,
      price: 100,
      fees: 0,
      currency: "USD",
      executedAt: "2026-12-12T16:00:00.000Z",
    }));
    const adapter = createFixtureReadOnlyBrokerAdapter(executions);
    let cursorSaved = false;
    const sync = new BrokerSyncService(adapter, {
      async persistExecutions(batch) {
        if (batch.executions.length > 1) {
          return { ok: false, confirmedImported: 0 };
        }
        return { ok: true, confirmedImported: batch.executions.length };
      },
      async loadCursor() {
        return null;
      },
      async saveCursor() {
        cursorSaved = true;
      },
    }, 2);
    const result = await sync.syncExecutions({
      integrationId: "int-1",
      journalAccountId: "acct-1",
      userId: "u1",
      externalAccountId: "fixture-acct-1",
    });
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(result.code).toBe("SYNC_PERSISTENCE_FAILED");
      expect(result.confirmedImported).toBe(0);
    }
    expect(cursorSaved).toBe(false);
  });

  it("scopes cursors independently per external account", async () => {
    const loadAccounts: string[] = [];
    const saveAccounts: string[] = [];
    const adapter = createFixtureReadOnlyBrokerAdapter([
      {
        externalExecutionId: "ex-a",
        externalOrderId: null,
        externalAccountId: "acct-a",
        symbol: "AAPL",
        side: "buy",
        quantity: 1,
        price: 1,
        fees: 0,
        currency: "USD",
        executedAt: "2026-12-12T16:00:00.000Z",
      },
    ]);
    const sync = new BrokerSyncService(adapter, {
      async persistExecutions() {
        return { ok: true, confirmedImported: 1 };
      },
      async loadCursor(_integrationId, externalAccountId) {
        loadAccounts.push(externalAccountId);
        return null;
      },
      async saveCursor(cursor) {
        saveAccounts.push(cursor.externalAccountId);
      },
    }, 1);

    await sync.syncExecutions({
      integrationId: "int-1",
      journalAccountId: "ja-1",
      userId: "u1",
      externalAccountId: "acct-a",
    });
    await sync.syncExecutions({
      integrationId: "int-1",
      journalAccountId: "ja-2",
      userId: "u1",
      externalAccountId: "acct-b",
    });
    expect(loadAccounts).toEqual(["acct-a", "acct-b"]);
    expect(saveAccounts).toEqual(["acct-a", "acct-b"]);
  });

  it("sanitizes provider errors", () => {
    const err = sanitizeBrokerProviderError(new Error("secret token=abc"));
    expect(err.message).not.toContain("token");
  });
});