import { describe, expect, it } from "vitest";
import {
  TargetSessionEligibilityError,
  completedSymbolsFromLegacyCoverage,
  completedSymbolsFromTargetSessionRows,
  legacyCoverageFromDailyHistory,
  parseTargetSessionCompletionRows,
  targetSessionRowsFromDailyHistory,
} from "@/lib/historical-backfill/target-session-eligibility";

const TARGET = "2026-11-25";
const FROM = "2020-01-01";

function history(entries: Record<string, string[]>): Map<string, readonly string[]> {
  return new Map(Object.entries(entries));
}

describe("target-session eligibility V2", () => {
  it("matches legacy completed sets for contiguous history through target", () => {
    const map = history({
      AAA: ["2026-11-23", "2026-11-24", "2026-11-25"],
      BBB: ["2026-11-20", "2026-11-21"],
      CCC: ["2026-11-25", "2026-11-26"],
      DDD: ["2026-11-24"],
    });
    const legacy = legacyCoverageFromDailyHistory(map, FROM, TARGET);
    const v2 = targetSessionRowsFromDailyHistory(map, TARGET);
    expect(completedSymbolsFromLegacyCoverage(legacy, TARGET)).toEqual(
      completedSymbolsFromTargetSessionRows(v2, TARGET),
    );
    expect(completedSymbolsFromTargetSessionRows(v2, TARGET)).toEqual(new Set(["AAA", "CCC"]));
  });

  it("excludes symbols missing target-session row despite later sessions", () => {
    const map = history({
      GAP: ["2026-11-24", "2026-11-26"],
    });
    const legacy = legacyCoverageFromDailyHistory(map, FROM, TARGET);
    expect(completedSymbolsFromLegacyCoverage(legacy, TARGET)).toEqual(new Set());
    expect(completedSymbolsFromTargetSessionRows(targetSessionRowsFromDailyHistory(map, TARGET), TARGET)).toEqual(
      new Set(),
    );
  });

  it("treats empty history as no completions", () => {
    expect(completedSymbolsFromTargetSessionRows([], TARGET)).toEqual(new Set());
  });

  it("rejects duplicate symbols", () => {
    expect(() => parseTargetSessionCompletionRows([
      { symbol: "AAA", latest_session: TARGET, session_count: 1 },
      { symbol: "AAA", latest_session: TARGET, session_count: 1 },
    ], TARGET)).toThrow(TargetSessionEligibilityError);
  });

  it("rejects rows with latest_session not equal to target", () => {
    expect(() => parseTargetSessionCompletionRows([
      { symbol: "AAA", latest_session: "2026-11-24", session_count: 1 },
    ], TARGET)).toThrow(TargetSessionEligibilityError);
  });

  it("rejects invalid target session", () => {
    expect(() => completedSymbolsFromTargetSessionRows([], "not-a-date")).toThrow(TargetSessionEligibilityError);
  });

  it("handles large completion sets with stable ordering in source rows", () => {
    const map = new Map<string, readonly string[]>();
    for (let i = 0; i < 2500; i += 1) {
      map.set(`SYM${i}`, [TARGET]);
    }
    const rows = targetSessionRowsFromDailyHistory(map, TARGET);
    expect(rows).toHaveLength(2500);
    const symbols = rows.map((row) => String(row.symbol));
    expect(symbols).toEqual([...symbols].sort((a, b) => a.localeCompare(b)));
    expect(completedSymbolsFromTargetSessionRows(rows, TARGET).size).toBe(2500);
  });

  it("parses bridge-shaped snake_case rows", () => {
    const set = completedSymbolsFromTargetSessionRows([
      { symbol: "nvda", latest_session: TARGET, session_count: 1 },
    ], TARGET);
    expect(set).toEqual(new Set(["NVDA"]));
  });
});