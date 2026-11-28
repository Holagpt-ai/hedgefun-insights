import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const TRUNCATE_MIGRATION = "20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql";

const EXPECTED_TABLES = [
  "affiliate_applications",
  "after_hours_feed_state",
  "after_hours_mover_results",
  "catalyst_events",
  "contact_submissions",
  "day_trade_qualification_events",
  "day_trade_qualification_state",
  "earnings_calendar",
  "etfs",
  "game_config",
  "game_leaderboard",
  "game_seasons",
  "ipo_list",
  "market_indexes",
  "market_movers",
  "market_news",
  "newsletter_subscribers",
  "radar_v22_board",
  "radar_v22_candidates",
  "radar_v22_carryover_snapshot",
  "radar_v22_closed_snapshot",
  "radar_v22_events",
  "radar_v22_feed_state",
  "scanner_intelligence_alerts",
  "screener_feed_state",
  "screener_results",
  "stocks",
  "ticker_search",
] as const;

describe("anon/authenticated TRUNCATE remediation migration", () => {
  const sql = readFileSync(
    resolve(process.cwd(), "supabase/migrations", TRUNCATE_MIGRATION),
    "utf8",
  );

  it("revokes TRUNCATE on exactly 28 named tables for anon and authenticated only", () => {
    for (const table of EXPECTED_TABLES) {
      expect(sql).toMatch(
        new RegExp(`REVOKE TRUNCATE ON TABLE public\\.${table} FROM anon, authenticated`, "i"),
      );
    }
    const revokeLines = sql
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => /^REVOKE TRUNCATE/i.test(line));
    expect(revokeLines).toHaveLength(28);
  });

  it("does not schema-wide revoke or alter RLS", () => {
    expect(sql).not.toMatch(/REVOKE.*ON ALL TABLES/i);
    expect(sql).not.toMatch(/DROP POLICY/i);
    expect(sql).not.toMatch(/CREATE POLICY/i);
    expect(sql).not.toMatch(/service_role/i);
  });
});