import { readCampaignHaltSnapshot } from "@/lib/historical-derived/campaign-halt-snapshot";

export type PostMarketAutomationMode = "disabled" | "preflight" | "execute";

export interface PostMarketAutomationDecision {
  mode: PostMarketAutomationMode;
  enabled: boolean;
  executeAuthorized: boolean;
  campaignHalted: boolean | null;
  campaignHaltReason: string | null;
  overlapLockRequired: boolean;
  reasons: readonly string[];
}

const TRUTHY = new Set(["1", "true", "yes"]);

function isTruthy(raw: string | undefined): boolean {
  if (!raw) return false;
  return TRUTHY.has(raw.trim().toLowerCase());
}

/**
 * Post-market derived automation is disabled unless explicitly enabled.
 * Execute mode additionally requires HISTORICAL_POST_MARKET_DERIVED_EXECUTE=1.
 * Incremental Polygon ingestion remains blocked while campaign is halted.
 */
export function resolvePostMarketAutomationDecision(
  env: NodeJS.Dict<string> = process.env,
): PostMarketAutomationDecision {
  const campaign = readCampaignHaltSnapshot(env);
  const enabled = isTruthy(env.HISTORICAL_POST_MARKET_DERIVED_ENABLED);
  const executeFlag = isTruthy(env.HISTORICAL_POST_MARKET_DERIVED_EXECUTE);
  const incrementalAuthorized = isTruthy(env.HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED);

  const reasons: string[] = [];
  if (!enabled) {
    reasons.push("post_market_derived_disabled_by_default");
  }
  if (enabled && !executeFlag) {
    reasons.push("preflight_only_until_execute_flag");
  }
  if (executeFlag && campaign.campaignHalted && !incrementalAuthorized) {
    reasons.push("incremental_ingestion_blocked_campaign_halt");
  }

  let mode: PostMarketAutomationMode = "disabled";
  if (enabled && executeFlag) {
    mode = "execute";
  } else if (enabled) {
    mode = "preflight";
  }

  return {
    mode,
    enabled,
    executeAuthorized: enabled && executeFlag,
    campaignHalted: campaign.campaignHalted,
    campaignHaltReason: campaign.haltReason,
    overlapLockRequired: true,
    reasons,
  };
}