/**
 * CLI: resolve rolling provider entitlement floor (stdout JSON).
 * Requires POLYGON_API_KEY (Fly production secrets for campaign probes).
 */
import { readHistoricalEntitlementConfigFromEnv } from "@/config/historical-entitlement.config";
import {
  EntitlementFloorResolutionError,
  resolveAccessibleProviderEntitlementFloor,
} from "@/lib/historical-backfill/resolve-provider-entitlement-floor";

const PROVIDER_FETCH_TIMEOUT_MS = 30_000;

const key = (process.env.POLYGON_API_KEY ?? "").trim();
const executionId = (process.env.HISTORICAL_ENTITLEMENT_EXECUTION_ID ?? "").trim();

if (!key) {
  console.error(JSON.stringify({
    event: "entitlement_floor_resolve_failed",
    error: "POLYGON_API_KEY missing",
    executionId: executionId || null,
    probesUsed: 0,
  }));
  process.exit(2);
}

async function probe(symbol: string, sessionDate: string) {
  const url = new URL(`https://api.polygon.io/v2/aggs/ticker/${symbol}/range/1/day/${sessionDate}/${sessionDate}`);
  url.searchParams.set("adjusted", "true");
  url.searchParams.set("sort", "asc");
  url.searchParams.set("limit", "50000");
  url.searchParams.set("apiKey", key);
  const response = await fetch(url, { signal: AbortSignal.timeout(PROVIDER_FETCH_TIMEOUT_MS) });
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
      executionId: executionId || null,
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
    const kind = error instanceof EntitlementFloorResolutionError
      ? error.kind
      : (error && typeof error === "object" && "kind" in error
        ? (error as { kind: string }).kind
        : "unknown");
    const probesUsed = error instanceof EntitlementFloorResolutionError
      ? error.probesUsed
      : 0;
    console.error(JSON.stringify({
      event: "entitlement_floor_resolve_failed",
      executionId: executionId || null,
      error: message,
      kind,
      probesUsed,
    }));
    process.exit(1);
  });