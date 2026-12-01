/**
 * Target-session completion rows (eligibility V2).
 * Completed catch-up symbols have a daily history row on the target session date.
 */

import type { SymbolSessionCoverage } from "@/lib/historical-backfill/catch-up-eligibility";
import { symbolCoverageCurrentThroughTarget } from "@/lib/historical-backfill/catch-up-eligibility";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class TargetSessionEligibilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TargetSessionEligibilityError";
  }
}

export function validateTargetSessionDate(targetSession: string): void {
  if (!ISO_DATE.test(targetSession)) {
    throw new TargetSessionEligibilityError(`invalid target session: ${targetSession}`);
  }
}

export function parseTargetSessionCompletionRows(
  rows: readonly Record<string, unknown>[],
  targetSession: string,
): readonly SymbolSessionCoverage[] {
  validateTargetSessionDate(targetSession);
  const seen = new Set<string>();
  const out: SymbolSessionCoverage[] = [];
  for (const row of rows) {
    const symbol = String(row.symbol ?? "").trim().toUpperCase();
    if (!symbol) {
      throw new TargetSessionEligibilityError("completion row missing symbol");
    }
    if (seen.has(symbol)) {
      throw new TargetSessionEligibilityError(`duplicate completion symbol: ${symbol}`);
    }
    seen.add(symbol);
    const latestRaw = row.latest_session ?? row.latestSession;
    const latestSession = latestRaw == null ? null : String(latestRaw).slice(0, 10);
    if (!latestSession || !ISO_DATE.test(latestSession)) {
      throw new TargetSessionEligibilityError(`invalid latest_session for ${symbol}`);
    }
    if (latestSession !== targetSession) {
      throw new TargetSessionEligibilityError(
        `latest_session ${latestSession} does not match target ${targetSession} for ${symbol}`,
      );
    }
    const sessionCount = typeof row.session_count === "number"
      ? row.session_count
      : Number(row.session_count ?? 1);
    if (!Number.isInteger(sessionCount) || sessionCount < 1) {
      throw new TargetSessionEligibilityError(`invalid session_count for ${symbol}`);
    }
    out.push({ symbol, latestSession, sessionCount });
  }
  return out;
}

export function completedSymbolsFromTargetSessionRows(
  rows: readonly Record<string, unknown>[],
  targetSession: string,
): Set<string> {
  return new Set(
    parseTargetSessionCompletionRows(rows, targetSession).map((row) => row.symbol),
  );
}

/** Legacy aggregate path (full-span RPC) — used for regression equivalence only. */
export function completedSymbolsFromLegacyCoverage(
  coverages: readonly SymbolSessionCoverage[],
  targetSession: string,
): Set<string> {
  return new Set(
    coverages
      .filter((row) => symbolCoverageCurrentThroughTarget(row, targetSession))
      .map((row) => row.symbol),
  );
}

export function targetSessionRowsFromDailyHistory(
  history: ReadonlyMap<string, readonly string[]>,
  targetSession: string,
): Record<string, unknown>[] {
  validateTargetSessionDate(targetSession);
  const rows: Record<string, unknown>[] = [];
  for (const [symbol, sessions] of history.entries()) {
    if (sessions.includes(targetSession)) {
      rows.push({
        symbol,
        latest_session: targetSession,
        session_count: 1,
      });
    }
  }
  return rows.sort((a, b) => String(a.symbol).localeCompare(String(b.symbol)));
}

export function legacyCoverageFromDailyHistory(
  history: ReadonlyMap<string, readonly string[]>,
  dateFrom: string,
  dateTo: string,
): SymbolSessionCoverage[] {
  const out: SymbolSessionCoverage[] = [];
  for (const [symbol, sessions] of history.entries()) {
    const inRange = sessions.filter((d) => d >= dateFrom && d <= dateTo);
    if (inRange.length === 0) continue;
    const latestSession = inRange.reduce((a, b) => (a > b ? a : b));
    out.push({
      symbol,
      latestSession,
      sessionCount: inRange.length,
    });
  }
  return out.sort((a, b) => a.symbol.localeCompare(b.symbol));
}