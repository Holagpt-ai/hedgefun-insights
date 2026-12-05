import { readHistoricalEntitlementConfigFromEnv } from "@/config/historical-entitlement.config";
import { readHistoricalCatchupLimitsFromEnv } from "@/config/historical-catchup.config";
import {
  buildHistoricalDerivedSummary,
  logDerivedEvent,
  type HistoricalDerivedRunCounters,
} from "@/lib/historical-derived/historical-derived-execution-contract";

export interface IncrementalObservationsPlanInput {
  targetSession: string;
  dryRun: boolean;
  maxSymbols: number;
  executionId: string | null;
  campaignHalted: boolean | null;
  campaignHaltReason: string | null;
}

export interface IncrementalObservationsPlanResult {
  ok: boolean;
  error: string | null;
  plan: {
    targetSession: string;
    entitlementFloor: string;
    maxSymbols: number;
    dryRun: boolean;
    providerBudgetPerRun: number;
    notes: readonly string[];
  };
  summary: ReturnType<typeof buildHistoricalDerivedSummary>;
}

export function planIncrementalHistoricalObservations(
  input: IncrementalObservationsPlanInput,
  env: NodeJS.Dict<string> = process.env,
): IncrementalObservationsPlanResult {
  const entitlement = readHistoricalEntitlementConfigFromEnv();
  const limits = readHistoricalCatchupLimitsFromEnv();

  const notes: string[] = [
    "Uses existing historical-backfill engine when execute is authorized; does not start campaign run #20.",
    "Requires POLYGON_API_KEY and bridge credentials only in authorized execute mode.",
    "Entitlement floor validation runs via validateProviderEntitlementFloor before provider requests.",
  ];

  let ok = Boolean(entitlement.floorDate?.trim());
  let error: string | null = ok ? null : "entitlement_floor_unconfigured";

  if (input.campaignHalted && !input.dryRun) {
    ok = false;
    error = "campaign_halted_blocks_incremental_ingestion";
  }

  const counters: HistoricalDerivedRunCounters = {
    batchesCompleted: 0,
    securitiesProcessed: 0,
    securitiesSkipped: 0,
    securitiesFailed: 0,
    recordsApplied: 0,
    recordsSkipped: 0,
    recordsGenerated: 0,
    recordsUnavailable: 0,
  };

  const summary = buildHistoricalDerivedSummary({
    runner: "incremental_observations",
    executionId: input.executionId,
    transport: input.dryRun ? "dry_run" : "bridge",
    identityVerified: false,
    done: input.dryRun,
    stopReason: input.dryRun ? "preflight_only" : ok ? "exhausted" : "campaign_ingestion_blocked",
    resumeAfterSecurityId: null,
    counters,
    failedSecurityIds: [],
    failureSamples: [],
    campaignHaltObserved: input.campaignHalted,
    campaignHaltReason: input.campaignHaltReason,
    runtimeSeconds: 0,
    limits: {
      targetSession: input.targetSession,
      maxSymbols: input.maxSymbols,
      dryRun: input.dryRun,
    },
    notes,
  });

  if (input.dryRun) {
    logDerivedEvent({ event: "incremental_observations_plan", ...summary });
  }

  return {
    ok,
    error,
    plan: {
      targetSession: input.targetSession,
      entitlementFloor: entitlement.floorDate,
      maxSymbols: input.maxSymbols,
      dryRun: input.dryRun,
      providerBudgetPerRun: limits.maxProviderRequestsPerRun,
      notes,
    },
    summary,
  };
}