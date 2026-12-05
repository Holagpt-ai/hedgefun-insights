import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface CampaignHaltSnapshot {
  path: string | null;
  readOk: boolean;
  campaignHalted: boolean | null;
  haltReason: string | null;
  run20Authorized: boolean | null;
  error: string | null;
}

const DEFAULT_CAMPAIGN_RELATIVE =
  "Stocksist/historical-campaign/nov26-historical-2026-11-25/campaign-state.nov26.json";

function resolveCampaignStatePath(env: NodeJS.Dict<string> = process.env): string | null {
  const explicit = (env.HISTORICAL_CAMPAIGN_STATE_PATH ?? "").trim();
  if (explicit) return explicit;
  const localAppData = (env.LOCALAPPDATA ?? "").trim();
  if (localAppData) {
    return join(localAppData, ...DEFAULT_CAMPAIGN_RELATIVE.split("/"));
  }
  return join(homedir(), "AppData", "Local", ...DEFAULT_CAMPAIGN_RELATIVE.split("/"));
}

/**
 * Read-only campaign halt observation for derived runners.
 * Never mutates campaign state.
 */
export function readCampaignHaltSnapshot(env: NodeJS.Dict<string> = process.env): CampaignHaltSnapshot {
  const path = resolveCampaignStatePath(env);
  if (!path) {
    return {
      path: null,
      readOk: false,
      campaignHalted: null,
      haltReason: null,
      run20Authorized: null,
      error: "campaign_state_path_unresolved",
    };
  }
  try {
    const raw = readFileSync(path, "utf8");
    const state = JSON.parse(raw) as {
      campaignHalted?: boolean;
      haltReason?: string | null;
      pendingRun?: unknown;
    };
    return {
      path,
      readOk: true,
      campaignHalted: state.campaignHalted === true,
      haltReason: typeof state.haltReason === "string" ? state.haltReason : null,
      run20Authorized: false,
      error: null,
    };
  } catch (error) {
    return {
      path,
      readOk: false,
      campaignHalted: null,
      haltReason: null,
      run20Authorized: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function incrementalIngestionBlockedByCampaign(snapshot: CampaignHaltSnapshot): boolean {
  if (snapshot.campaignHalted !== true) return false;
  return true;
}