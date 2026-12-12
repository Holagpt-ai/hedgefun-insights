import { describe, expect, it, vi } from "vitest";
import { brokerExecutionIdentityKey } from "./broker-import-identity";
import { normalizeBrokerExecutionToTrade } from "./normalize-broker-execution";
import { runBrokerExecutionImport } from "./broker-import-service";

describe("broker journal import (R09)", () => {
  it("scopes identity keys per journal account", () => {
    const a = brokerExecutionIdentityKey({
      userId: "user-a",
      providerId: "fixture",
      journalAccountId: "acct-1",
      externalExecutionId: "ex-9",
    });
    const b = brokerExecutionIdentityKey({
      userId: "user-a",
      providerId: "fixture",
      journalAccountId: "acct-2",
      externalExecutionId: "ex-9",
    });
    expect(a).not.toBe(b);
  });

  it("normalizes fixture execution rows", () => {
    const row = normalizeBrokerExecutionToTrade({
      userId: "u1",
      providerId: "fixture",
      journalAccountId: "acct-1",
      execution: {
        externalExecutionId: "ex-1",
        externalOrderId: "ord-1",
        externalAccountId: "fixture-acct-1",
        symbol: "nvda",
        side: "buy",
        quantity: 10,
        price: 12.5,
        fees: 1,
        currency: "USD",
        executedAt: "2026-12-12T16:00:00.000Z",
      },
    });
    expect(row.trade?.symbol).toBe("NVDA");
    expect(row.trade?.executions).toHaveLength(1);
  });

  it("routes normalized rows through journal import RPC boundary", async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: { job_id: "job-1", rows: [{ id: "r1", row_index: 1, status: "pending" }] }, error: null })
      .mockResolvedValueOnce({ data: { ok: true }, error: null })
      .mockResolvedValueOnce({
        data: {
          ok: true,
          total_count: 1,
          imported_count: 1,
          failed_count: 0,
          invalid_count: 0,
          duplicate_count: 0,
        },
        error: null,
      });
    const result = await runBrokerExecutionImport({
      userId: "u1",
      journalAccountId: "acct-1",
      providerId: "fixture",
      client: { rpc, from: () => { throw new Error("not used"); } },
      executions: [{
        externalExecutionId: "ex-1",
        externalOrderId: null,
        externalAccountId: "fixture-acct-1",
        symbol: "AAPL",
        side: "buy",
        quantity: 1,
        price: 100,
        fees: 0,
        currency: "USD",
        executedAt: "2026-12-12T16:00:00.000Z",
      }],
    });
    expect(result.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("journal_import_start_v1", expect.any(Object));
  });
});