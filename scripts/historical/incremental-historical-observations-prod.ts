/**
 * Incremental historical observations — preflight by default.
 * Execute requires HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED=1 and fail-closed campaign authorization.
 */

import {
  resolveIncrementalObservationsConfig,
  runIncrementalHistoricalObservations,
} from "@/lib/historical-derived/run-incremental-historical-observations";
import { loadDotEnvFiles } from "@/lib/persistence/production-database";

loadDotEnvFiles();

const config = resolveIncrementalObservationsConfig();

runIncrementalHistoricalObservations({ config })
  .then((result) => process.exit(result.exitCode))
  .catch((error) => {
    console.error(JSON.stringify({ event: "fatal", error: String(error) }));
    process.exit(1);
  });