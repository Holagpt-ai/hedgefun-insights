import { describe, expect, it } from "vitest";
import {
  BrokerConnectionService,
  createFixtureReadOnlyBrokerAdapter,
  isReadOnlyBrokerAdapter,
  sanitizeBrokerProviderError,
} from "@/lib/broker-connectivity";
import { BrokerSyncService } from "@/lib/broker-connectivity/sync-contract";

describe("broker connectivity (R09)", () => {
  it("read-only fixture adapter exposes no execution methods", () => {
    const adapter = createFixtureReadOnlyBrokerAdapter();
    expect(isReadOnlyBrokerAdapter(adapter)).toBe(true);
    expect("submitOrder" in adapter).toBe(false);
  });

  it("connection service fail-closed when disabled", async () => {
    const service = new BrokerConnectionService({
      resolvePolicy: () => ({
        ownerAuthorized: true,
        configuredProviderId: "fixture",
        connectionsEnabled: false,
        credentialsReady: true,
      }),
      resolveReadOnlyAdapter: () => createFixtureReadOnlyBrokerAdapter(),
    });
    const result = await service.connect({ userId: "u1", providerId: "fixture" });
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(result.code).toBe("BROKER_CONNECTION_DISABLED");
    }
  });

  it("connection service requires credential readiness", async () => {
    const service = new BrokerConnectionService({
      resolvePolicy: () => ({
        ownerAuthorized: true,
        configuredProviderId: "fixture",
        connectionsEnabled: true,
        credentialsReady: false,
      }),
      resolveReadOnlyAdapter: () => createFixtureReadOnlyBrokerAdapter(),
    });
    const result = await service.connect({ userId: "u1", providerId: "fixture" });
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.code).toBe("BROKER_CREDENTIAL_STORE_UNAVAILABLE");
  });

  it("sync advances cursor only after persistence succeeds", async () => {
    const adapter = createFixtureReadOnlyBrokerAdapter([{
      externalExecutionId: "ex-1",
      externalOrderId: "ord-1",
      externalAccountId: "fixture-acct-1",
      symbol: "AAPL",
      side: "buy",
      quantity: 1,
      price: 100,
      fees: 0,
      currency: "USD",
      executedAt: "2026-12-12T15:00:00.000Z",
    }]);
    let savedCursor: string | null = null;
    const sync = new BrokerSyncService(adapter, {
      async persistExecutions() {
        return { ok: true };
      },
      async loadCursor() {
        return null;
      },
      async saveCursor(cursor) {
        savedCursor = cursor.cursor;
      },
    });
    const result = await sync.syncExecutions({
      integrationId: "int-1",
      journalAccountId: "acct-1",
      userId: "u1",
      externalAccountId: "fixture-acct-1",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.imported).toBe(1);
      expect(savedCursor).toBe("page-2");
    }
  });

  it("sanitizes provider errors", () => {
    const err = sanitizeBrokerProviderError(new Error("secret token=abc"));
    expect(err.message).not.toContain("token");
  });
});