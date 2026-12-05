/**
 * Post-market derived lifecycle — disabled by default; executes bounded steps when authorized.
 */

import { resolve } from "node:path";
import { runPostMarketDerivedLifecycle } from "@/lib/historical-derived/run-post-market-derived-lifecycle";
import { POST_MARKET_RECURRING_SCHEDULE_FOUNDATION } from "@/lib/historical-derived/run-post-market-derived-lifecycle";
import { loadDotEnvFiles } from "@/lib/persistence/production-database";

loadDotEnvFiles();

const repoRoot = resolve(import.meta.dirname, "../..");

runPostMarketDerivedLifecycle({ repoRoot })
  .then((result) => {
    console.log(JSON.stringify({
      event: "post_market_scheduler_foundation",
      foundation: POST_MARKET_RECURRING_SCHEDULE_FOUNDATION,
      campaign_halt_preserved: true,
      run_20_authorized: false,
    }));
    process.exit(result.exitCode);
  })
  .catch((error) => {
    console.error(JSON.stringify({ event: "fatal", error: String(error) }));
    process.exit(1);
  });