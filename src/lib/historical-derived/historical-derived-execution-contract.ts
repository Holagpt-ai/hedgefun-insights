import { PRODUCTION_PROJECT_REF } from "@/lib/persistence/production-database";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type HistoricalDerivedRunnerKind =
  | "forward_outcomes"
  | "episode_event_link"
  | "stale_profile_inventory"
  | "post_market_lifecycle"
  | "incremental_observations";

export type HistoricalDerivedStopReason =
  | "exhausted"
  | "max_securities"
  | "max_batches"
  | "failed_security"
  | "fatal"
  | "disabled"
  | "campaign_ingestion_blocked"
  | "preflight_only";

export interface HistoricalDerivedRunCounters {
  batchesCompleted: number;
  securitiesProcessed: number;
  securitiesSkipped: number;
  securitiesFailed: number;
  recordsApplied: number;
  recordsSkipped: number;
  recordsGenerated: number;
  recordsUnavailable: number;
}

export interface HistoricalDerivedRunSummary {
  event: "summary";
  runner: HistoricalDerivedRunnerKind;
  executionId: string | null;
  projectRef: typeof PRODUCTION_PROJECT_REF;
  transport: "bridge" | "postgres" | "dry_run";
  identityVerified: boolean;
  done: boolean;
  stopReason: HistoricalDerivedStopReason;
  resumeAfterSecurityId: string | null;
  retrySecurityId: string | null;
  counters: HistoricalDerivedRunCounters;
  failedSecurityIds: readonly string[];
  failureSamples: readonly { securityId: string; error: string }[];
  campaignHaltObserved: boolean | null;
  campaignHaltReason: string | null;
  runtimeSeconds: number;
  limits: Record<string, number | string | boolean | null>;
  notes?: readonly string[];
}

export function parseOptionalUuidCursor(
  raw: string | undefined,
  envName: string,
): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (!UUID_RE.test(trimmed)) {
    throw new Error(`${envName} must be a valid UUID`);
  }
  return trimmed;
}

export function parseStrictPositiveInt(
  raw: string | undefined,
  name: string,
  min: number,
  max: number,
  fallback: number,
): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new Error(`${name} must be a finite integer between ${min} and ${max}`);
  }
  if (value < min || value > max) {
    throw new Error(`${name} must be between ${min} and ${max}`);
  }
  return value;
}

export function readHistoricalDerivedExecutionId(env: NodeJS.Dict<string> = process.env): string | null {
  const id = (env.HISTORICAL_DERIVED_EXECUTION_ID ?? "").trim();
  return id || null;
}

export function sanitizeDerivedError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted-db-url]")
    .replace(/Bearer\s+\S+/gi, "[redacted-bearer]");
}

export function buildHistoricalDerivedSummary(input: {
  runner: HistoricalDerivedRunnerKind;
  executionId: string | null;
  transport: HistoricalDerivedRunSummary["transport"];
  identityVerified: boolean;
  done: boolean;
  stopReason: HistoricalDerivedStopReason;
  resumeAfterSecurityId: string | null;
  retrySecurityId: string | null;
  counters: HistoricalDerivedRunCounters;
  failedSecurityIds: readonly string[];
  failureSamples: readonly { securityId: string; error: string }[];
  campaignHaltObserved: boolean | null;
  campaignHaltReason: string | null;
  runtimeSeconds: number;
  limits: Record<string, number | string | boolean | null>;
  notes?: readonly string[];
}): HistoricalDerivedRunSummary {
  return {
    event: "summary",
    projectRef: PRODUCTION_PROJECT_REF,
    ...input,
  };
}

export function logDerivedEvent(payload: Record<string, unknown> | HistoricalDerivedRunSummary): void {
  console.log(JSON.stringify(payload));
}