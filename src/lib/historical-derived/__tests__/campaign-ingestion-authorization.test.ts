import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { evaluateProviderIngestionAuthorization } from "@/lib/historical-derived/campaign-ingestion-authorization";

const BASE_STATE = {
  campaignId: "nov26-historical-2026-11-25",
  executionsCompleted: 18,
  maxExecutions: 20,
  providerUsed: 9071,
  providerReservedUncertain: 10014,
  maxProviderRequests: 50000,
  pendingRun: false,
  pendingProviderReservation: 0,
  campaignHalted: false,
};

describe("evaluateProviderIngestionAuthorization", () => {
  it("blocks without authorization flag", () => {
    const result = evaluateProviderIngestionAuthorization({
      HISTORICAL_CAMPAIGN_STATE_PATH: "/nonexistent/path.json",
    });
    expect(result.allowed).toBe(false);
    expect(result.blockReason).toBe("authorization_flag_missing");
  });

  it("blocks halted campaign", () => {
    const dir = mkdtempSync(join(tmpdir(), "stocksist-campaign-"));
    const path = join(dir, "campaign-state.json");
    writeFileSync(path, JSON.stringify({
      ...BASE_STATE,
      campaignHalted: true,
      haltReason: "incomplete_terminal_evidence",
    }));
    const result = evaluateProviderIngestionAuthorization({
      HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED: "1",
      HISTORICAL_CAMPAIGN_STATE_PATH: path,
    });
    expect(result.allowed).toBe(false);
    expect(result.blockReason).toBe("campaign_halted");
  });

  it("blocks pending run", () => {
    const dir = mkdtempSync(join(tmpdir(), "stocksist-campaign-"));
    const path = join(dir, "campaign-state.json");
    writeFileSync(path, JSON.stringify({ ...BASE_STATE, pendingRun: true }));
    const result = evaluateProviderIngestionAuthorization({
      HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED: "1",
      HISTORICAL_CAMPAIGN_STATE_PATH: path,
    });
    expect(result.allowed).toBe(false);
    expect(result.blockReason).toBe("pending_run_unreconciled");
  });

  it("blocks malformed campaign state", () => {
    const dir = mkdtempSync(join(tmpdir(), "stocksist-campaign-"));
    const path = join(dir, "campaign-state.json");
    writeFileSync(path, "not-json");
    const result = evaluateProviderIngestionAuthorization({
      HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED: "1",
      HISTORICAL_CAMPAIGN_STATE_PATH: path,
    });
    expect(result.allowed).toBe(false);
    expect(result.blockReason).toBe("campaign_state_malformed");
  });
});