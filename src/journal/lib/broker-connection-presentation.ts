import type { BrokerConnectionState, BrokerReadOnlyCapabilities } from "@/lib/broker-connectivity/types";

/** Internal presentation contract for future broker settings UI (R09 — disabled in product). */

export type BrokerConnectionPresentation = {
  headline: string;
  inactiveCopy: string;
  state: BrokerConnectionState | "inactive";
  capabilitiesSummary: string | null;
  lastSyncLabel: string | null;
  dataFreshnessLabel: string | null;
  errorLabel: string | null;
};

export function buildBrokerConnectionPresentation(input: {
  connectionsEnabled: boolean;
  capabilities: BrokerReadOnlyCapabilities | null;
  state?: BrokerConnectionState;
  lastSyncAt?: string | null;
  dataFreshness?: "fresh" | "stale" | "unknown";
  errorCode?: string | null;
}): BrokerConnectionPresentation {
  if (!input.connectionsEnabled) {
    return {
      headline: "Broker connections",
      inactiveCopy:
        "Broker connections are inactive. No live provider is configured.",
      state: "inactive",
      capabilitiesSummary: null,
      lastSyncLabel: null,
      dataFreshnessLabel: null,
      errorLabel: null,
    };
  }
  const enabledCaps = input.capabilities
    ? Object.entries(input.capabilities).filter(([, v]) => v).map(([k]) => k)
    : [];
  return {
    headline: "Broker connections",
    inactiveCopy: "Broker connectivity is not available for customer use.",
    state: input.state ?? "disconnected",
    capabilitiesSummary: enabledCaps.length
      ? enabledCaps.join(", ")
      : null,
    lastSyncLabel: input.lastSyncAt ? `Last sync: ${input.lastSyncAt}` : null,
    dataFreshnessLabel: input.dataFreshness
      ? `Data freshness: ${input.dataFreshness}`
      : null,
    errorLabel: input.errorCode ? `Connection error: ${input.errorCode}` : null,
  };
}