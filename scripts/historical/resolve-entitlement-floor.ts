/**
 * CLI: resolve rolling provider entitlement floor (stdout JSON).
 * Requires POLYGON_API_KEY. Used by campaign orchestration and Fly one-shot machines.
 */
import { readHistoricalEntitlementConfigFromEnv } from "@/config/historical-entitlement.config";
import {
  resolveAccessibleProviderEntitlementFloor,
} from "@/lib/historical-backfill/resolve-provider-entitlement-floor";

const key = (process.env.POLYGON_API_KEY ?? "").trim();
if (!key) {
  console.error(JSON.stringify({ event: "entitlement_floor_resolve_failed", error: "POLYGON_API_KEY missing" }));
  process.exit(2);
}

async function probe(symbol: string, sessionDate: string) {
  const url = new URL(`https://api.polygon.io/v2/aggs/ticker/${symbol}/range/1/day/${sessionDate}/${sessionDate}`);
  url.searchParams.set("adjusted", "true");
  url.searchParams.set("sort", "asc");
  url.searchParams.set("limit", "50000");
  url.searchParams.set("apiKey", key);
  const response = await fetch(url);
  const text = await response.text();
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    body = {};
  }
  return {
    httpStatus: response.status,
    providerStatus: typeof body.status === "string" ? body.status : null,
    providerMessage: typeof body.message === "string" ? body.message : text.slice(0, 300),
  };
}

const entitlement = readHistoricalEntitlementConfigFromEnv();

resolveAccessibleProviderEntitlementFloor({
  configuredFloor: entitlement.floorDate,
  probe,
  probeSymbol: entitlement.probeSymbol,
})
  .then((result) => {
    console.log(JSON.stringify({
      event: "entitlement_floor_resolved",
      floor: result.floor,
      calendarCap: result.calendarCap,
      referenceSession: result.referenceSession,
      probesUsed: result.probesUsed,
      probeSymbol: entitlement.probeSymbol,
    }));
    process.exit(0);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    const kind = error && typeof error === "object" && "kind" in error
      ? (error as { kind: string }).kind
      : "unknown";
    console.error(JSON.stringify({
      event: "entitlement_floor_resolve_failed",
      error: message,
      kind,
    }));
    process.exit(1);
  });