import { evaluateProviderIngestionAuthorization } from "@/lib/historical-derived/campaign-ingestion-authorization";

export type PostMarketAutomationMode = "disabled" | "preflight" | "execute";

export interface PostMarketAutomationDecision {
  mode: PostMarketAutomationMode;
  enabled: boolean;
  executeAuthorized: boolean;
  campaignHalted: boolean;
  haltReason: string | null;
  pendingRun: boolean;
  campaignStateReadable: boolean;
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
 */
export function resolvePostMarketAutomationDecision(
  env: NodeJS.Dict<string> = process.env,
): PostMarketAutomationDecision {
  const ingestionAuth = evaluateProviderIngestionAuthorization(env);
  const enabled = isTruthy(env.HISTORICAL_POST_MARKET_DERIVED_ENABLED);
  const executeFlag = isTruthy(env.HISTORICAL_POST_MARKET_DERIVED_EXECUTE);

  const reasons: string[] = [];
  if (!enabled) {
    reasons.push("post_market_derived_disabled_by_default");
  }
  if (enabled && !executeFlag) {
    reasons.push("preflight_only_until_execute_flag");
  }
  if (executeFlag && !ingestionAuth.readOk) {
    reasons.push("campaign_state_unverified");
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
    campaignHalted: ingestionAuth.campaignHalted,
    haltReason: ingestionAuth.haltReason,
    pendingRun: ingestionAuth.pendingRun,
    campaignStateReadable: ingestionAuth.readOk,
    overlapLockRequired: true,
    reasons,
  };
}

export function providerIngestionExecuteAllowed(env: NodeJS.Dict<string> = process.env): boolean {
  return evaluateProviderIngestionAuthorization(env).allowed;
}