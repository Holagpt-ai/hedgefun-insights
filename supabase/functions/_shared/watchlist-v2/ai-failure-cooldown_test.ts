import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  isWithinAiFailureCooldown,
  WATCHLIST_AI_FAILURE_COOLDOWN_MS,
} from "./ai-failure-cooldown.ts";

Deno.test("ai failure cooldown: recent AI_PROVIDER_ERROR blocks", () => {
  const now = Date.parse("2026-12-03T15:00:00.000Z");
  const recent = new Date(now - 5 * 60 * 1000).toISOString();
  assertEquals(
    isWithinAiFailureCooldown({ error_code: "AI_PROVIDER_ERROR", completed_at: recent }, now),
    true,
  );
});

Deno.test("ai failure cooldown: PROVIDER_ERROR on illiquid tickers blocks batch", () => {
  const now = Date.parse("2026-12-03T15:00:00.000Z");
  const recent = new Date(now - 9 * 60 * 1000).toISOString();
  assertEquals(
    isWithinAiFailureCooldown({ error_code: "PROVIDER_ERROR", completed_at: recent }, now),
    true,
  );
});

Deno.test("ai failure cooldown: expired failure allows retry", () => {
  const now = Date.parse("2026-12-03T15:00:00.000Z");
  const stale = new Date(now - WATCHLIST_AI_FAILURE_COOLDOWN_MS - 1).toISOString();
  assertEquals(
    isWithinAiFailureCooldown({ error_code: "AI_PROVIDER_ERROR", completed_at: stale }, now),
    false,
  );
});