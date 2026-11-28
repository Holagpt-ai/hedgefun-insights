import { describe, expect, it } from "vitest";
import {
  classifyCatchupMachineRunEvidence,
  classifyProviderUsage,
} from "@/lib/historical-backfill/catchup-orchestration-evidence";

describe("catchup orchestration evidence", () => {
  it("rejects terminal JSON without worker exit confirmation", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        workerExitConfirmed: false,
        exitCode: null,
        hasAuthoritativeTerminal: true,
        hasQueueEvidence: true,
        queueMatchesTerminal: true,
        provider: { kind: "reliable", total: 10, legitimateZero: false },
      }),
    ).toBe("incomplete_terminal_evidence");
  });

  it("rejects exit without terminal evidence", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        workerExitConfirmed: true,
        exitCode: 0,
        hasAuthoritativeTerminal: false,
        hasQueueEvidence: false,
        queueMatchesTerminal: false,
        provider: { kind: "missing_or_invalid" },
      }),
    ).toBe("incomplete_terminal_evidence");
  });

  it("distinguishes legitimate zero usage from malformed counters", () => {
    expect(
      classifyProviderUsage({ dailyRequests: 0, referenceRequests: 0, nextPages: 0 }),
    ).toEqual({ kind: "reliable", total: 0, legitimateZero: true });
    expect(classifyProviderUsage({ dailyRequests: -1, referenceRequests: 0, nextPages: 0 })).toEqual({
      kind: "missing_or_invalid",
    });
  });

  it("requires queue evidence consistency for authoritative reconciliation", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        workerExitConfirmed: true,
        exitCode: 0,
        hasAuthoritativeTerminal: true,
        hasQueueEvidence: false,
        queueMatchesTerminal: false,
        provider: { kind: "reliable", total: 0, legitimateZero: true },
      }),
    ).toBe("incomplete_terminal_evidence");
  });

  it("fails closed on contradictory exit and terminal", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        workerExitConfirmed: true,
        exitCode: 1,
        hasAuthoritativeTerminal: true,
        hasQueueEvidence: true,
        queueMatchesTerminal: true,
        provider: { kind: "reliable", total: 5, legitimateZero: false },
      }),
    ).toBe("contradictory_terminal_evidence");
  });
});