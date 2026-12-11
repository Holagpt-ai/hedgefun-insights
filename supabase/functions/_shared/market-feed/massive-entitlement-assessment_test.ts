import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  assessMassiveEntitlementFromSnapshotProbe,
  runBoundedMassiveEntitlementProbe,
} from "./massive-entitlement-assessment.ts";

Deno.test("assessMassiveEntitlementFromSnapshotProbe — realtime delay under 60s", () => {
  const r = assessMassiveEntitlementFromSnapshotProbe({
    httpStatus: 200,
    responseOk: true,
    serverTimeMs: 1_700_000_000_000,
    tickerUpdatedMs: 1_700_000_000_000 - 45_000,
    resultsCount: 1,
  });
  assertEquals(r.realtime_trades, "account_entitled");
  assertEquals(r.snapshot_delay_observed_ms, 45_000);
});

Deno.test("assessMassiveEntitlementFromSnapshotProbe — delayed snapshot", () => {
  const r = assessMassiveEntitlementFromSnapshotProbe({
    httpStatus: 200,
    responseOk: true,
    serverTimeMs: 1_000_000,
    tickerUpdatedMs: 100_000,
    resultsCount: 1,
  });
  assertEquals(r.realtime_trades, "not_entitled");
  assertEquals(r.delayed_trades, "account_entitled");
});

Deno.test("runBoundedMassiveEntitlementProbe — missing key", async () => {
  const r = await runBoundedMassiveEntitlementProbe(fetch, "");
  assertEquals(r.api_key_present, false);
  assertEquals(r.probe_errors.includes("missing_api_key"), true);
});