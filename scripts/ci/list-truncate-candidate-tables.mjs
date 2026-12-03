import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const V1 = [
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
];

const types = readFileSync(resolve("src/integrations/supabase/types.ts"), "utf8");
const tablesStart = types.indexOf("Tables: {");
const viewsStart = types.indexOf("Views: {", tablesStart);
const tablesBlock = types.slice(tablesStart, viewsStart);
const names = [...tablesBlock.matchAll(/^\s{6}([a-z][a-z0-9_]*): \{/gm)].map((m) => m[1]);
const v1 = new Set(V1);
const extra = names.filter((n) => !v1.has(n)).sort();

const serviceOnly = extra.filter((n) =>
  n.startsWith("ai_trader_") ||
  n.startsWith("catalyst_intel_") ||
  n.startsWith("screener_52w_") ||
  n.startsWith("screener_sync_") ||
  n.startsWith("screener_daily_") ||
  n.startsWith("screener_volume_") ||
  n.startsWith("sec_") ||
  n === "market_session_calendar" ||
  n === "radar_v22_archive" ||
  n === "radar_v22_lease" ||
  n === "forward_outcomes" ||
  n === "corporate_events" ||
  n === "event_reaction_links" ||
  n === "episode_intraday_reconstruction" ||
  n === "security_behavior_profiles" ||
  n === "penny_continuation_workflow_handoffs" ||
  n === "security_historical_coverage_gaps",
);

const userFacing = extra.filter((n) => !serviceOnly.includes(n));
console.log(JSON.stringify({ totalPublic: names.length, v1: V1.length, extra: extra.length, userFacingCount: userFacing.length, userFacing }, null, 2));