import {
  parseOptionalUuidCursor,
  parseStrictPositiveInt,
  readHistoricalDerivedExecutionId,
} from "@/lib/historical-derived/historical-derived-execution-contract";

export const FORWARD_OUTCOME_BATCH_SIZE_MIN = 1;
export const FORWARD_OUTCOME_BATCH_SIZE_MAX = 500;
export const FORWARD_OUTCOME_MAX_BATCHES_MIN = 1;
export const FORWARD_OUTCOME_MAX_BATCHES_MAX = 10_000;
export const FORWARD_OUTCOME_MAX_SECURITIES_MIN = 1;
export const FORWARD_OUTCOME_MAX_SECURITIES_MAX = 100_000;

export interface ForwardOutcomeRunnerConfig {
  batchSize: number;
  maxBatches: number;
  maxSecurities: number | null;
  afterSecurityId: string | null;
  refreshUnavailable: boolean;
  executionId: string | null;
}

export function parseForwardOutcomeRunnerConfig(
  env: NodeJS.Dict<string> = process.env,
): ForwardOutcomeRunnerConfig {
  const batchSize = parseStrictPositiveInt(
    env.FORWARD_OUTCOME_BATCH_SIZE,
    "FORWARD_OUTCOME_BATCH_SIZE",
    FORWARD_OUTCOME_BATCH_SIZE_MIN,
    FORWARD_OUTCOME_BATCH_SIZE_MAX,
    25,
  );
  const maxBatches = parseStrictPositiveInt(
    env.FORWARD_OUTCOME_MAX_BATCHES,
    "FORWARD_OUTCOME_MAX_BATCHES",
    FORWARD_OUTCOME_MAX_BATCHES_MIN,
    FORWARD_OUTCOME_MAX_BATCHES_MAX,
    10_000,
  );
  const maxSecuritiesRaw = env.FORWARD_OUTCOME_MAX_SECURITIES;
  const maxSecurities = maxSecuritiesRaw === undefined || maxSecuritiesRaw.trim() === ""
    ? null
    : parseStrictPositiveInt(
      maxSecuritiesRaw,
      "FORWARD_OUTCOME_MAX_SECURITIES",
      FORWARD_OUTCOME_MAX_SECURITIES_MIN,
      FORWARD_OUTCOME_MAX_SECURITIES_MAX,
      0,
    );

  return {
    batchSize,
    maxBatches,
    maxSecurities,
    afterSecurityId: parseOptionalUuidCursor(
      env.FORWARD_OUTCOME_AFTER_SECURITY_ID,
      "FORWARD_OUTCOME_AFTER_SECURITY_ID",
    ),
    refreshUnavailable: env.FORWARD_OUTCOME_REFRESH_UNAVAILABLE === "1"
      || env.FORWARD_OUTCOME_REFRESH_UNAVAILABLE === "true",
    executionId: readHistoricalDerivedExecutionId(env),
  };
}