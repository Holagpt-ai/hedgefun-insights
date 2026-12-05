import type { PostMarketDerivedStepId } from "@/lib/historical-derived/post-market-derived-lifecycle";
import type { HistoricalDerivedRunnerKind } from "@/lib/historical-derived/historical-derived-execution-contract";

const SUMMARY_RUNNER: Partial<Record<PostMarketDerivedStepId, HistoricalDerivedRunnerKind>> = {
  incremental_observations: "incremental_observations",
  forward_outcomes: "forward_outcomes",
  episode_event_links: "episode_event_link",
};

const REQUIRES_EXECUTION_ID_IN_SUMMARY = new Set<PostMarketDerivedStepId>([
  "incremental_observations",
  "forward_outcomes",
  "episode_event_links",
]);

export interface ParsedStepTerminalLine {
  event?: string;
  msg?: string;
  runner?: string;
  executionId?: string | null;
  done?: boolean;
  stopReason?: string;
}

export function extractTerminalJsonLines(stdout: string): ParsedStepTerminalLine[] {
  const lines: ParsedStepTerminalLine[] = [];
  for (const raw of stdout.split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed.startsWith("{")) continue;
    try {
      const parsed = JSON.parse(trimmed) as ParsedStepTerminalLine;
      lines.push(parsed);
    } catch {
      // ignore non-json lines
    }
  }
  return lines;
}

export function findStepTerminalEvidence(
  stdout: string,
  stepId: PostMarketDerivedStepId,
): ParsedStepTerminalLine | null {
  const lines = extractTerminalJsonLines(stdout);

  if (stepId === "freshness_metadata") {
    return [...lines].reverse().find((line) => line.event === "stale_profile_inventory") ?? null;
  }

  if (stepId === "episode_maintenance") {
    return [...lines].reverse().find((line) => line.msg === "intraday_reconstruction_complete") ?? null;
  }

  const expectedRunner = SUMMARY_RUNNER[stepId];
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    if (line.event !== "summary") continue;
    if (stepId === "behavior_profile_recompute") return line;
    if (expectedRunner && line.runner && line.runner !== expectedRunner) continue;
    return line;
  }

  return [...lines].reverse().find((line) => line.event === "summary") ?? null;
}

export function validateStepTerminalEvidence(input: {
  stepId: PostMarketDerivedStepId;
  stdout: string;
  executionId: string;
  exitCode: number | null;
}): { ok: true } | { ok: false; error: string } {
  if (input.exitCode !== 0) {
    return { ok: false, error: `subprocess_exit_${input.exitCode ?? "null"}` };
  }

  const terminal = findStepTerminalEvidence(input.stdout, input.stepId);
  if (!terminal) {
    return { ok: false, error: "missing_terminal_evidence" };
  }

  if (input.stepId === "freshness_metadata") {
    return { ok: true };
  }

  if (input.stepId === "episode_maintenance") {
    return { ok: true };
  }

  const summary = terminal;
  if (summary.done !== true) {
    return { ok: false, error: `incomplete_bounded_run:${summary.stopReason ?? "unknown"}` };
  }

  const stopReason = summary.stopReason ?? "";
  if (stopReason === "failed_security" || stopReason === "fatal") {
    return { ok: false, error: `terminal_stop_reason:${stopReason}` };
  }

  if (REQUIRES_EXECUTION_ID_IN_SUMMARY.has(input.stepId)) {
    const lineExecutionId = summary.executionId ?? null;
    if (!lineExecutionId || lineExecutionId !== input.executionId) {
      return { ok: false, error: "execution_id_mismatch" };
    }
  } else if (summary.executionId && summary.executionId !== input.executionId) {
    return { ok: false, error: "execution_id_mismatch" };
  }

  return { ok: true };
}