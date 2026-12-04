/**
 * Honest disclosure while SEC EDGAR gap recovery is paused post-launch (FINAL-01 freeze).
 * Does not imply filings are current through the surveillance window.
 */

export const SEC_EDGAR_COVERAGE_DEFERRED_NOTICE =
  "SEC EDGAR filing refresh is paused during post-launch stabilization. Catalyst rows may omit recent filing dates until checkpoint-gap recovery resumes. Stocksist does not represent this feed as complete real-time SEC coverage.";

export function secEdgarCoverageDeferredShort(): string {
  return "SEC filing refresh paused — coverage may be stale vs. the latest EDGAR window.";
}