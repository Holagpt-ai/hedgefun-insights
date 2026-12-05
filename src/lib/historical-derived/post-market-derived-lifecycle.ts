import { providerIngestionExecuteAllowed, type PostMarketAutomationDecision } from "@/lib/historical-derived/automation-gate";

export type PostMarketDerivedStepId =
  | "incremental_observations"
  | "episode_maintenance"
  | "behavior_profile_recompute"
  | "forward_outcomes"
  | "episode_event_links"
  | "freshness_metadata";

export interface PostMarketDerivedStep {
  id: PostMarketDerivedStepId;
  order: number;
  script: string;
  description: string;
  requiresBridge: boolean;
  requiresProvider: boolean;
  blockedWhenCampaignHalted: boolean;
  defaultEnv: Record<string, string>;
}

export const POST_MARKET_DERIVED_STEPS: readonly PostMarketDerivedStep[] = [
  {
    id: "incremental_observations",
    order: 1,
    script: "scripts/historical/incremental-historical-observations-prod.ts",
    description: "Eligible missing daily observations inside rolling entitlement (provider-gated).",
    requiresBridge: true,
    requiresProvider: true,
    blockedWhenCampaignHalted: true,
    defaultEnv: {
      HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED: "required for execute",
    },
  },
  {
    id: "episode_maintenance",
    order: 2,
    script: "scripts/historical/intraday-reconstruction-prod.ts",
    description: "Optional intraday reconstruction when minute bars exist (separate ingestion authorization).",
    requiresBridge: true,
    requiresProvider: false,
    blockedWhenCampaignHalted: false,
    defaultEnv: {},
  },
  {
    id: "behavior_profile_recompute",
    order: 3,
    script: "scripts/historical/behavior-profile-recompute-prod.ts",
    description: "Bounded behavior-profile recompute for stale or new history.",
    requiresBridge: true,
    requiresProvider: false,
    blockedWhenCampaignHalted: false,
    defaultEnv: {
      PROFILE_BATCH_SIZE: "50",
      PROFILE_MAX_BATCHES: "5",
    },
  },
  {
    id: "forward_outcomes",
    order: 4,
    script: "scripts/historical/forward-outcomes-recompute-prod.ts",
    description: "Forward-outcome refresh for securities with episode/history drift.",
    requiresBridge: true,
    requiresProvider: false,
    blockedWhenCampaignHalted: false,
    defaultEnv: {
      FORWARD_OUTCOME_BATCH_SIZE: "25",
      FORWARD_OUTCOME_MAX_BATCHES: "10",
    },
  },
  {
    id: "episode_event_links",
    order: 5,
    script: "scripts/historical/episode-event-link-prod.ts",
    description: "Corporate-event reaction linkage for eligible securities.",
    requiresBridge: true,
    requiresProvider: false,
    blockedWhenCampaignHalted: false,
    defaultEnv: {
      EPISODE_LINK_BATCH_SIZE: "50",
      EPISODE_LINK_CANDIDATE_PAGE: "500",
      EPISODE_LINK_MAX_SECURITIES: "500",
    },
  },
  {
    id: "freshness_metadata",
    order: 6,
    script: "scripts/historical/list-stale-behavior-profiles-prod.ts",
    description: "Read-only stale-profile inventory and coverage spot-check.",
    requiresBridge: false,
    requiresProvider: false,
    blockedWhenCampaignHalted: false,
    defaultEnv: {
      STALE_PROFILE_LIST_LIMIT: "200",
    },
  },
];

export interface PostMarketDerivedPlan {
  version: "post_market_derived_lifecycle_v1";
  mode: PostMarketAutomationDecision["mode"];
  executeAuthorized: boolean;
  campaignHalted: boolean | null;
  steps: Array<PostMarketDerivedStep & { skipped: boolean; skipReason: string | null }>;
}

export function buildPostMarketDerivedPlan(decision: PostMarketAutomationDecision): PostMarketDerivedPlan {
  const steps = POST_MARKET_DERIVED_STEPS.map((step) => {
    let skipped = false;
    let skipReason: string | null = null;
    if (decision.mode === "disabled") {
      skipped = true;
      skipReason = "automation_disabled";
    } else if (decision.mode === "preflight") {
      skipped = true;
      skipReason = "preflight_only";
    } else if (
      step.blockedWhenCampaignHalted
      && (!providerIngestionExecuteAllowed() || decision.campaignHalted)
    ) {
      skipped = true;
      skipReason = "campaign_ingestion_not_authorized";
    }
    return { ...step, skipped, skipReason };
  });

  return {
    version: "post_market_derived_lifecycle_v1",
    mode: decision.mode,
    executeAuthorized: decision.executeAuthorized,
    campaignHalted: decision.campaignHalted,
    steps,
  };
}