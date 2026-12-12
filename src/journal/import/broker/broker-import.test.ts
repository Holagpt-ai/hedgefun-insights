import { describe, expect, it, vi } from "vitest";
import { brokerExecutionIdentityKey } from "./broker-import-identity";
import { normalizeBrokerExecution } from "./normalize-broker-execution";
import { runBrokerExecutionImport } from "./broker-import-service";

const sampleExecution = {
  externalExecutionId: "ex-1",
  externalOrderId: "ord-1",
  externalAccountId: "fixture-acct-1",
  symbol: "AAPL",
  side: "buy" as const,
  quantity: 10,
  price: 12.5,
  fees: 1,
  currency: "USD",
  executedAt: "2026-12-12T16:00:00.000Z",
};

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

  it("stages buy and sell executions without fabricated closed trades", () => {
    const buy = normalizeBrokerExecution({
      userId: "u1",
      providerId: "fixture",
      journalAccountId: "acct-1",
      expectedExternalAccountId: "fixture-acct-1",
      execution: sampleExecution,
    });
  const sell = normalizeBrokerExecution({
      userId: "u1",
      providerId: "fixture",
      journalAccountId: "acct-1",
      expectedExternalAccountId: "fixture-acct-1",
      execution: { ...sampleExecution, side: "sell", externalExecutionId: "ex-sell" },
    });
    expect(buy.trade).toBeNull();
    expect(sell.trade).toBeNull();
    expect(buy.stagingExecution?.side).toBe("buy");
    expect(sell.stagingExecution?.side).toBe("sell");
    expect(buy.stagingExecution?.tradeMaterialization).toBe("disabled");
  });

  it("rejects invalid timestamp and execution ids", () => {
    const missingId = normalizeBrokerExecution({
      userId: "u1",
      providerId: "fixture",
      journalAccountId: "acct-1",
      expectedExternalAccountId: "fixture-acct-1",
      execution: { ...sampleExecution, externalExecutionId: "" },
    });
    expect(missingId.errors).toContain("missing_external_execution_id");

    const badTime = normalizeBrokerExecution({
      userId: "u1",
      providerId: "fixture",
      journalAccountId: "acct-1",
      expectedExternalAccountId: "fixture-acct-1",
      execution: { ...sampleExecution, executedAt: "not-a-date" },
    });
    expect(badTime.errors).toContain("invalid_timestamp");
  });

  it("rejects unauthorized external account association", () => {
    const row = normalizeBrokerExecution({
      userId: "u1",
      providerId: "fixture",
      journalAccountId: "acct-1",
      expectedExternalAccountId: "fixture-acct-1",
      execution: { ...sampleExecution, externalAccountId: "other-acct" },
    });
    expect(row.errors).toContain("external_account_mismatch");
  });

  it("routes staging rows through journal start/finalize without row persistence", async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({
        data: { job_id: "job-1", rows: [{ id: "r1", row_index: 1, status: "invalid" }] },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          ok: true,
          status: "completed_with_errors",
          total_count: 1,
          imported_count: 0,
          failed_count: 0,
          invalid_count: 1,
          duplicate_count: 0,
        },
        error: null,
      });
    const result = await runBrokerExecutionImport({
      userId: "u1",
      journalAccountId: "acct-1",
      providerId: "fixture",
      externalAccountId: "fixture-acct-1",
      client: { rpc, from: () => { throw new Error("not used"); } },
      executions: [sampleExecution],
    });
    expect(result.ok).toBe(true);
    expect(result.counts.imported_count).toBe(0);
    expect(rpc).toHaveBeenCalledWith("journal_import_start_v1", expect.any(Object));
    expect(rpc).toHaveBeenCalledWith("journal_import_finalize_v1", { p_job_id: "job-1" });
    expect(rpc).not.toHaveBeenCalledWith("journal_import_row_v1", expect.anything());
  });

  it("fails when finalize is unconfirmed", async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: { job_id: "job-2", rows: [] }, error: null })
      .mockResolvedValueOnce({ data: { ok: false }, error: null });
    const result = await runBrokerExecutionImport({
      userId: "u1",
      journalAccountId: "acct-1",
      providerId: "fixture",
      externalAccountId: "fixture-acct-1",
      client: { rpc, from: () => { throw new Error("not used"); } },
      executions: [sampleExecution],
    });
    expect(result.ok).toBe(false);
  });
});