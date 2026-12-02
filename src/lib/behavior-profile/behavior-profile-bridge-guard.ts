import type { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";
import { PRODUCTION_PROJECT_REF } from "@/lib/persistence/production-database";

export interface BehaviorProfileBridgeEndpoint {
  hostname: string;
  pathname: string;
  hostMatchesProject: boolean;
}

export interface BehaviorProfileBridgeIdentity extends BehaviorProfileBridgeEndpoint {
  verified: boolean;
  canListCandidates: boolean;
}

export function parseBehaviorProfileBridgeEndpoint(bridgeUrl: string): BehaviorProfileBridgeEndpoint {
  let parsed: URL;
  try {
    parsed = new URL(bridgeUrl);
  } catch {
    throw new Error("RADAR_BRIDGE_URL is invalid");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("RADAR_BRIDGE_URL must use https");
  }
  const hostname = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;
  const hostMatchesProject = hostname.includes(PRODUCTION_PROJECT_REF);
  return { hostname, pathname, hostMatchesProject };
}

/** Probes list_candidates via service-role bridge without logging secrets. */
export async function verifyBehaviorProfileBridgeConnection(
  bridge: HistoricalBridgeClient,
  bridgeUrl: string,
): Promise<BehaviorProfileBridgeIdentity> {
  const endpoint = parseBehaviorProfileBridgeEndpoint(bridgeUrl);
  if (!endpoint.hostMatchesProject) {
    return {
      ...endpoint,
      verified: false,
      canListCandidates: false,
    };
  }
  try {
    const res = await bridge.call("behavior_profile_list_candidates", {
      after_security_id: null,
      page_limit: 1,
    });
    const payload = res.result ?? res.rows;
    const canListCandidates = Array.isArray(payload);
    return {
      ...endpoint,
      verified: canListCandidates,
      canListCandidates,
    };
  } catch {
    return {
      ...endpoint,
      verified: false,
      canListCandidates: false,
    };
  }
}