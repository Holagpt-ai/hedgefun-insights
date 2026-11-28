/** Pure terminal-evidence classification mirrored by scripts/historical/catchup-campaign-execution.ps1 */

export type CatchupTerminalEvidence =
  | "authoritative"
  | "unknown_machine_outcome"
  | "incomplete_terminal_evidence"
  | "contradictory_terminal_evidence";

export function classifyCatchupMachineRunEvidence(input: {
  outcomeKnown: boolean;
  exitCode: number | null;
  hasAuthoritativeTerminal: boolean;
}): CatchupTerminalEvidence {
  if (!input.outcomeKnown && input.exitCode == null) {
    return "unknown_machine_outcome";
  }
  if (input.outcomeKnown && !input.hasAuthoritativeTerminal) {
    return "incomplete_terminal_evidence";
  }
  if (input.exitCode != null && input.exitCode !== 0 && input.hasAuthoritativeTerminal) {
    return "contradictory_terminal_evidence";
  }
  return "authoritative";
}