import { describe, expect, it } from "vitest";
import { classifyCatchupMachineRunEvidence } from "@/lib/historical-backfill/catchup-orchestration-evidence";

describe("classifyCatchupMachineRunEvidence", () => {
  it("requires authoritative terminal when outcome is known", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        outcomeKnown: true,
        exitCode: 0,
        hasAuthoritativeTerminal: false,
      }),
    ).toBe("incomplete_terminal_evidence");
  });

  it("fails closed on contradictory exit code with terminal json", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        outcomeKnown: true,
        exitCode: 1,
        hasAuthoritativeTerminal: true,
      }),
    ).toBe("contradictory_terminal_evidence");
  });

  it("accepts authoritative completion", () => {
    expect(
      classifyCatchupMachineRunEvidence({
        outcomeKnown: true,
        exitCode: 0,
        hasAuthoritativeTerminal: true,
      }),
    ).toBe("authoritative");
  });
});