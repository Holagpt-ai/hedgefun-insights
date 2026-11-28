/** Pure terminal-evidence classification mirrored by scripts/historical/catchup-campaign-execution.ps1 */

export type CatchupTerminalEvidence =
  | "authoritative"
  | "unknown_machine_outcome"
  | "incomplete_terminal_evidence"
  | "contradictory_terminal_evidence";

export type ProviderUsageEvidence =
  | { kind: "reliable"; total: number; legitimateZero: boolean }
  | { kind: "missing_or_invalid" };

export function classifyProviderUsage(
  provider: {
    dailyRequests?: number | null;
    referenceRequests?: number | null;
    nextPages?: number | null;
  } | null | undefined,
): ProviderUsageEvidence {
  if (!provider) return { kind: "missing_or_invalid" };
  const fields = [provider.dailyRequests, provider.referenceRequests, provider.nextPages];
  if (
    fields.some(
      (v) =>
        v == null ||
        typeof v === "boolean" ||
        typeof v === "string" ||
        (typeof v === "number" && !Number.isInteger(v)) ||
        (typeof v === "number" && v < 0),
    )
  ) {
    return { kind: "missing_or_invalid" };
  }
  const total = fields.reduce((sum, v) => sum + (v as number), 0);
  return { kind: "reliable", total, legitimateZero: total === 0 };
}

export function classifyCatchupMachineRunEvidence(input: {
  workerExitConfirmed: boolean;
  exitCode: number | null;
  terminalEvent?: "catch_up_partial_stop" | "rollout_complete" | null;
  hasAuthoritativeTerminal: boolean;
  hasQueueEvidence: boolean;
  queueMatchesTerminal: boolean;
  provider: ProviderUsageEvidence;
}): CatchupTerminalEvidence {
  if (!input.workerExitConfirmed) {
    return input.hasAuthoritativeTerminal
      ? "incomplete_terminal_evidence"
      : "unknown_machine_outcome";
  }
  if (!input.hasAuthoritativeTerminal) return "incomplete_terminal_evidence";
  if (!input.hasQueueEvidence || !input.queueMatchesTerminal) {
    return "incomplete_terminal_evidence";
  }
  if (input.exitCode != null && input.exitCode !== 0) return "contradictory_terminal_evidence";
  if (input.exitCode == null && input.terminalEvent !== "rollout_complete") {
    return "incomplete_terminal_evidence";
  }
  if (input.provider.kind !== "reliable") return "incomplete_terminal_evidence";
  return "authoritative";
}