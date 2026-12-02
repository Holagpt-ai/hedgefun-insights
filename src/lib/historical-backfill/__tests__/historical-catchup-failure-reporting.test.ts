import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HISTORICAL_VERIFIED_EARLIEST_DAILY_DATE } from "@/config/historical-backfill.config";
import {
  HISTORICAL_CATCHUP_LIMITS,
  HISTORICAL_CATCHUP_TARGET_ENV,
} from "@/config/historical-catchup.config";
import {
  buildCatchUpFailedEvent,
  runHistoricalCatchUpRollout,
} from "@/lib/historical-backfill/production-rollout";
import {
  HistoricalBridgeClient,
  HistoricalBridgeError,
  RetryableBridgeError,
} from "@/lib/persistence/historical-bridge-client";
import type { HistoricalPersistence } from "@/lib/persistence/historical-persistence";
import { createSecurityIdentityStore } from "@/lib/security-identity/security-identity";
import { createSecurityIntelligenceStore } from "@/lib/security-intelligence/security-intelligence";

const TARGET = "2026-10-20";
const DATE_FROM = HISTORICAL_VERIFIED_EARLIEST_DAILY_DATE;

function okFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/v3/reference/tickers/")) {
      const symbol = decodeURIComponent(url.match(/tickers\/([^/?]+)/)?.[1] ?? "").toUpperCase();
      return new Response(JSON.stringify({
        status: "OK",
        results: { ticker: symbol, name: `${symbol} Inc`, primary_exchange: "XNAS", locale: "us", type: "CS", list_date: "2020-01-01" },
      }), { status: 200 });
    }
    if (url.includes("/events")) {
      return new Response(JSON.stringify({ status: "OK", results: { events: [] } }), { status: 200 });
    }
    if (url.includes("/v2/aggs/ticker/")) {
      return new Response(JSON.stringify({
        status: "OK",
        resultsCount: 1,
        results: [{ t: Date.parse(`${DATE_FROM}T00:00:00Z`), o: 1, h: 1, l: 1, c: 1, v: 1_000 }],
      }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  });
}

function captureEvents(spy: ReturnType<typeof vi.spyOn>): Array<Record<string, unknown>> {
  return spy.mock.calls
    .map((call) => {
      try {
        return JSON.parse(String(call[0])) as Record<string, unknown>;
      } catch {
        return null;
      }
    })
    .filter((row): row is Record<string, unknown> => row !== null && typeof row.event === "string");
}

function timeoutError(action: string): HistoricalBridgeError {
  const error = new HistoricalBridgeError("canceling statement due to statement timeout", 502, "57014");
  error.action = action;
  return error;
}

describe("catch_up_failed structured worker failure (Reliability V2)", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.stubEnv("POLYGON_API_KEY", "test-polygon-key");
    vi.stubEnv(HISTORICAL_CATCHUP_TARGET_ENV, TARGET);
    vi.stubEnv("HISTORICAL_PROVIDER_ENTITLEMENT_FLOOR_DATE", "");
    vi.stubGlobal("fetch", okFetch());
  });

  afterEach(() => {
    logSpy.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("buildCatchUpFailedEvent carries stage, bridge action, db code and redacted message", () => {
    const counters = { dailyRequests: 1, referenceRequests: 2, http403: 0, http429: 0, nextPages: 0 };
    const error = new HistoricalBridgeError("failed Bearer abc.def apikey=SECRET", 502, "57014");
    error.action = "historical_rollout_symbols_completed_at_target";
    const event = buildCatchUpFailedEvent({
      stage: "load_completed_symbols",
      writeOperationsAttempted: false,
      counters,
      error,
      targetSession: TARGET,
      batchesRun: 0,
      symbolsAttempted: 0,
      queueAfterSymbol: "DTCX",
    });
    expect(event).toMatchObject({
      event: "catch_up_failed",
      stage: "load_completed_symbols",
      writeOperationsAttempted: false,
      errorName: "HistoricalBridgeError",
      errorCode: "57014",
      bridgeAction: "historical_rollout_symbols_completed_at_target",
      bridgeStatus: 502,
      queueAfterSymbol: "DTCX",
      provider: counters,
    });
    expect(String(event.message)).not.toContain("abc.def");
    expect(String(event.message)).not.toContain("SECRET");
    expect(event.provider).not.toBe(counters);
  });

  it("emits catch_up_failed once, closes persistence once, and rethrows when a read fails", async () => {
    const close = vi.fn(async () => undefined);
    const persistence = {
      transport: "postgres",
      identity: createSecurityIdentityStore(),
      intelligence: createSecurityIntelligenceStore(),
      rollout: {
        findInterruptedJob: async () => null,
        loadBackfilledSymbols: async () => new Set(),
        loadSymbolSessionCoverage: async () => [],
        loadSymbolsCompletedAtTarget: async () => {
          throw timeoutError("historical_rollout_symbols_completed_at_target");
        },
        loadEligibleSymbols: async () => ["AAA"],
      },
      close,
    } as unknown as HistoricalPersistence;

    await expect(runHistoricalCatchUpRollout({
      targetSession: TARGET,
      limits: { ...HISTORICAL_CATCHUP_LIMITS, maxBatchesPerRun: 1, maxSymbolsPerRun: 2, maxProviderRequestsPerRun: 50 },
      persistenceOverride: persistence,
      loadLocalEnv: false,
    })).rejects.toBeInstanceOf(HistoricalBridgeError);

    const failed = captureEvents(logSpy).filter((e) => e.event === "catch_up_failed");
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({
      stage: "load_completed_symbols",
      writeOperationsAttempted: false,
      errorCode: "57014",
      bridgeAction: "historical_rollout_symbols_completed_at_target",
      targetSession: TARGET,
      batchesRun: 0,
      symbolsAttempted: 0,
    });
    const provider = failed[0]!.provider as Record<string, number>;
    for (const name of ["dailyRequests", "referenceRequests", "nextPages"]) {
      expect(Number.isInteger(provider[name])).toBe(true);
    }
    const terminals = captureEvents(logSpy).filter((e) =>
      e.event === "catch_up_partial_stop" || e.event === "rollout_complete" || e.event === "catch_up_queue_state");
    expect(terminals).toHaveLength(0);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("marks writes as attempted once a write-capable stage has started", async () => {
    const close = vi.fn(async () => undefined);
    const persistence = {
      transport: "postgres",
      identity: createSecurityIdentityStore(),
      intelligence: createSecurityIntelligenceStore(),
      rollout: {
        findInterruptedJob: async () => ({ jobId: "00000000-0000-4000-8000-000000000001" }),
        loadBackfilledSymbols: async () => new Set(),
        loadSymbolSessionCoverage: async () => [],
        loadSymbolsCompletedAtTarget: async () => new Set(),
        loadEligibleSymbols: async () => [],
      },
      close,
    } as unknown as HistoricalPersistence;

    await expect(runHistoricalCatchUpRollout({
      targetSession: TARGET,
      limits: { ...HISTORICAL_CATCHUP_LIMITS, maxBatchesPerRun: 1, maxSymbolsPerRun: 2, maxProviderRequestsPerRun: 50 },
      persistenceOverride: persistence,
      loadLocalEnv: false,
    })).rejects.toBeTruthy();

    const failed = captureEvents(logSpy).filter((e) => e.event === "catch_up_failed");
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ stage: "resume_interrupted_job", writeOperationsAttempted: true });
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("HistoricalBridgeClient failure context (Reliability V2)", () => {
  it("stamps the action and database code on persist_failed errors", async () => {
    const fetchImpl = vi.fn(async () => new Response(
      JSON.stringify({ ok: false, error: "persist_failed", code: "57014", detail: "canceling statement due to statement timeout" }),
      { status: 400 },
    ));
    const client = new HistoricalBridgeClient({
      bridgeUrl: "https://bridge.example.test",
      workerSecret: "s",
      fetch: fetchImpl as unknown as typeof fetch,
      sleep: async () => undefined,
    });
    const error = await client.call("historical_rollout_symbols_completed_at_target").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HistoricalBridgeError);
    expect((error as HistoricalBridgeError).action).toBe("historical_rollout_symbols_completed_at_target");
    expect((error as HistoricalBridgeError).code).toBe("57014");
  });

  it("stamps the action on exhausted retries", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 503 }));
    const client = new HistoricalBridgeClient({
      bridgeUrl: "https://bridge.example.test",
      workerSecret: "s",
      fetch: fetchImpl as unknown as typeof fetch,
      sleep: async () => undefined,
    });
    const error = await client.call("historical_get_job", { job_id: "x" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RetryableBridgeError);
    expect((error as RetryableBridgeError).action).toBe("historical_get_job");
  });
});
