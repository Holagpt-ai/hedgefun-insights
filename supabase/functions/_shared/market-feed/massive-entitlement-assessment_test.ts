import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  assessMassiveEntitlementFromSnapshotProbe,
  extractSnapshotObservationLatency,
  runBoundedMassiveEntitlementProbe,
} from "./massive-entitlement-assessment.ts";

const NOW = Date.parse("2026-12-11T18:00:00.000Z");

Deno.test("entitlement from snapshot stays unknown regardless of latency", () => {
  const tradeNs = Math.trunc(NOW * 1_000_000);
  const observation = extractSnapshotObservationLatency({
    ticker: {
      lastTrade: { t: tradeNs },
      updated: tradeNs + 5_000_000,
    },
  }, NOW, { activeTradingSession: true });
  const r = assessMassiveEntitlementFromSnapshotProbe({
    httpStatus: 200,
    responseOk: true,
    resultsCount: 1,
    observation,
  });
  assertEquals(r.realtime_trades, "unknown");
  assertEquals(r.realtime_quotes, "unknown");
  assertEquals(r.realtime_aggregates, "unknown");
  assertEquals(r.delayed_trades, "unknown");
});

Deno.test("stale trade timestamp does not assert non-entitlement", () => {
  const observation = extractSnapshotObservationLatency({
    ticker: { lastTrade: { t: 1_000_000_000_000 } },
  }, NOW, { activeTradingSession: true });
  const r = assessMassiveEntitlementFromSnapshotProbe({
    httpStatus: 200,
    responseOk: true,
    resultsCount: 1,
    observation,
  });
  assertEquals(r.realtime_trades, "unknown");
  assertEquals(r.delayed_trades, "unknown");
});

Deno.test("closed session omits receive-to-trade latency", () => {
  const observation = extractSnapshotObservationLatency({
    ticker: { lastTrade: { t: NOW * 1_000_000 } },
  }, NOW, { activeTradingSession: false });
  assertEquals(observation?.receive_to_trade_latency_ms, null);
});

Deno.test("updated metadata is not used as trade clock", () => {
  const observation = extractSnapshotObservationLatency({
    ticker: { updated: NOW * 1_000_000 },
  }, NOW, { activeTradingSession: true });
  assertEquals(observation?.trade_observation_ms, null);
  assert(observation?.provider_metadata_updated_ms !== null);
});

Deno.test("runBoundedMassiveEntitlementProbe — missing key", async () => {
  const r = await runBoundedMassiveEntitlementProbe(fetch, "");
  assertEquals(r.api_key_present, false);
  assertEquals(r.probe_errors.includes("missing_api_key"), true);
});

Deno.test("probe errors never echo api key or query URLs", async () => {
  const secret = "super_secret_polygon_key_xyz";
  const fetchImpl: typeof fetch = () => {
    throw new Error(
      `request failed ${secret} https://api.polygon.io?apiKey=${secret}`,
    );
  };
  const r = await runBoundedMassiveEntitlementProbe(fetchImpl, secret);
  const blob = JSON.stringify(r);
  assertEquals(blob.includes(secret), false);
  assertEquals(blob.includes("apiKey"), false);
  assertEquals(r.probe_errors, ["probe_network_error"]);
});

Deno.test("probe uses header auth without apiKey in request URL", async () => {
  const secret = "test_header_key";
  let seenUrl = "";
  let auth = "";
  const fetchImpl: typeof fetch = async (input, init) => {
    seenUrl = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.href
      : input.url;
    auth = String(
      (init?.headers as Record<string, string>)?.Authorization ?? "",
    );
    return new Response(JSON.stringify({ ticker: { ticker: "AAPL" } }), {
      status: 200,
    });
  };
  await runBoundedMassiveEntitlementProbe(fetchImpl, secret, NOW);
  assertEquals(seenUrl.includes("apiKey"), false);
  assertEquals(auth, `Bearer ${secret}`);
});