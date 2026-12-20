import type { DataDelayClass, MarketSessionId } from "./types";

const SESSION_ALIASES: Record<string, MarketSessionId> = {
  regular: "regular",
  rth: "regular",
  market: "regular",
  extended: "extended",
  eth: "extended",
  premarket: "extended",
  afterhours: "extended",
  closed: "closed",
  unknown: "unknown",
};

export function parseMarketSession(raw: string | null | undefined): MarketSessionId {
  if (!raw) return "unknown";
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  return SESSION_ALIASES[key] ?? "unknown";
}

/**
 * The retained equity feed is 15-minute delayed. This layer never upgrades
 * unknown or delayed meta into a real-time claim.
 */
export function honestDelayClass(raw: string | null | undefined): DataDelayClass {
  if (raw === "delayed") return "delayed";
  if (raw === "realtime") return "unknown";
  return "unknown";
}

export function sessionSupportsExtendedBars(session: MarketSessionId, feedSupportsExtended: boolean): boolean {
  return session === "extended" && feedSupportsExtended;
}
