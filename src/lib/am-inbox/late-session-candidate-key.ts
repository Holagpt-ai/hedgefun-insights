/** Stable identity for late-session ↔ Penny handoff matching. */

export function lateSessionContinuationCandidateKey(input: {
  symbol: string;
  sourceSessionDate: string;
}): string {
  return `${input.sourceSessionDate}:${input.symbol.trim().toUpperCase()}`;
}