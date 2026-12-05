import { existsSync, readFileSync } from "node:fs";
import {
  assertCampaignCanStart,
  CatchUpCampaignBudgetError,
  parseCatchUpCampaignState,
} from "@/lib/historical-backfill/catch-up-campaign-state";
import { readCampaignHaltSnapshot } from "@/lib/historical-derived/campaign-halt-snapshot";

export type ProviderIngestionBlockReason =
  | "campaign_state_missing"
  | "campaign_state_unreadable"
  | "campaign_state_malformed"
  | "campaign_halted"
  | "pending_run_unreconciled"
  | "authorization_flag_missing"
  | "execution_budget_exhausted"
  | "provider_budget_exhausted"
  | "insufficient_provider_allowance";

export interface ProviderIngestionAuthorization {
  allowed: boolean;
  blockReason: ProviderIngestionBlockReason | null;
  detail: string | null;
  campaignId: string | null;
  campaignHalted: boolean;
  haltReason: string | null;
  pendingRun: boolean;
  readOk: boolean;
}

function readAuthorizationFlag(env: NodeJS.Dict<string> = process.env): boolean {
  return env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED === "1"
    || env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED === "true";
}

/**
 * Fail-closed gate for Polygon-backed incremental ingestion.
 * Derived recomputation runners do not call this.
 */
export function evaluateProviderIngestionAuthorization(
  env: NodeJS.Dict<string> = process.env,
): ProviderIngestionAuthorization {
  const snapshot = readCampaignHaltSnapshot(env);
  const base: ProviderIngestionAuthorization = {
    allowed: false,
    blockReason: null,
    detail: null,
    campaignId: null,
    campaignHalted: snapshot.campaignHalted === true,
    haltReason: snapshot.haltReason,
    pendingRun: false,
    readOk: snapshot.readOk,
  };

  if (!readAuthorizationFlag(env)) {
    return {
      ...base,
      blockReason: "authorization_flag_missing",
      detail: "HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED=1 is required for execute",
    };
  }

  if (!snapshot.path) {
    return {
      ...base,
      blockReason: "campaign_state_missing",
      detail: "campaign state path could not be resolved",
    };
  }

  if (!existsSync(snapshot.path)) {
    return {
      ...base,
      readOk: false,
      blockReason: "campaign_state_missing",
      detail: snapshot.path,
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(snapshot.path, "utf8"));
  } catch (error) {
    return {
      ...base,
      blockReason: "campaign_state_malformed",
      detail: error instanceof Error ? error.message : String(error),
    };
  }

  if (!raw || typeof raw !== "object") {
    return {
      ...base,
      blockReason: "campaign_state_malformed",
      detail: "campaign state is not an object",
    };
  }

  const o = raw as Record<string, unknown>;
  const campaignHalted = o.campaignHalted === true;
  const haltReason = typeof o.haltReason === "string" ? o.haltReason : null;
  const pendingRun = o.pendingRun === true;

  base.campaignHalted = campaignHalted;
  base.haltReason = haltReason;
  base.pendingRun = pendingRun;

  if (campaignHalted) {
    return {
      ...base,
      blockReason: "campaign_halted",
      detail: haltReason ?? "campaign halted",
    };
  }

  if (pendingRun) {
    return {
      ...base,
      blockReason: "pending_run_unreconciled",
      detail: "pendingRun must be reconciled before provider ingestion",
    };
  }

  try {
    const state = parseCatchUpCampaignState(raw);
    base.campaignId = state.campaignId;
    assertCampaignCanStart(state);
  } catch (error) {
    if (error instanceof CatchUpCampaignBudgetError) {
      const message = error.message;
      let blockReason: ProviderIngestionBlockReason = "insufficient_provider_allowance";
      if (message.includes("execution budget exhausted")) {
        blockReason = "execution_budget_exhausted";
      } else if (message.includes("provider budget exhausted")) {
        blockReason = "provider_budget_exhausted";
      } else if (message.includes("pending run")) {
        blockReason = "pending_run_unreconciled";
      }
      return { ...base, blockReason, detail: message };
    }
    return {
      ...base,
      blockReason: "campaign_state_malformed",
      detail: error instanceof Error ? error.message : String(error),
    };
  }

  return {
    ...base,
    readOk: true,
    allowed: true,
    blockReason: null,
    detail: null,
  };
}