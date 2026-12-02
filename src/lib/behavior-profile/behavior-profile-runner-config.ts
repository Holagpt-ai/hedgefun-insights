import { PRODUCTION_PROJECT_REF } from "@/lib/persistence/production-database";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const PROFILE_BATCH_SIZE_MIN = 1;
export const PROFILE_BATCH_SIZE_MAX = 500;
export const PROFILE_MAX_BATCHES_MIN = 1;
export const PROFILE_MAX_BATCHES_MAX = 10_000;
export const PROFILE_MAX_SECURITIES_MIN = 1;
export const PROFILE_MAX_SECURITIES_MAX = 100_000;
export const PROFILE_PILOT_CANDIDATE_CAP = 25;

function parseStrictPositiveInt(
  raw: string | undefined,
  name: string,
  min: number,
  max: number,
): number | null {
  if (raw === undefined || raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new Error(`${name} must be a finite integer between ${min} and ${max}`);
  }
  if (value < min || value > max) {
    throw new Error(`${name} must be between ${min} and ${max}`);
  }
  return value;
}

export interface BehaviorProfileRunnerConfig {
  batchSize: number;
  maxBatches: number;
  maxSecurities: number | null;
  afterSecurityId: string | null;
  force: boolean;
  pilotMode: boolean;
  projectRef: typeof PRODUCTION_PROJECT_REF;
}

export function parseBehaviorProfileRunnerConfig(
  env: NodeJS.Dict<string> = process.env,
): BehaviorProfileRunnerConfig {
  const batchSize = parseStrictPositiveInt(
    env.PROFILE_BATCH_SIZE ?? "50",
    "PROFILE_BATCH_SIZE",
    PROFILE_BATCH_SIZE_MIN,
    PROFILE_BATCH_SIZE_MAX,
  ) ?? 50;

  const maxBatches = parseStrictPositiveInt(
    env.PROFILE_MAX_BATCHES ?? "10000",
    "PROFILE_MAX_BATCHES",
    PROFILE_MAX_BATCHES_MIN,
    PROFILE_MAX_BATCHES_MAX,
  ) ?? 10_000;

  const maxSecurities = parseStrictPositiveInt(
    env.PROFILE_MAX_SECURITIES,
    "PROFILE_MAX_SECURITIES",
    PROFILE_MAX_SECURITIES_MIN,
    PROFILE_MAX_SECURITIES_MAX,
  );

  const afterRaw = (env.PROFILE_AFTER_SECURITY_ID ?? "").trim();
  if (afterRaw && !UUID_RE.test(afterRaw)) {
    throw new Error("PROFILE_AFTER_SECURITY_ID must be a valid UUID");
  }

  const force = env.PROFILE_FORCE === "1" || env.PROFILE_FORCE === "true";
  const pilotMode = maxSecurities !== null && maxSecurities <= PROFILE_PILOT_CANDIDATE_CAP;
  if (pilotMode && force) {
    throw new Error("PROFILE_FORCE is not allowed when PROFILE_MAX_SECURITIES is a pilot cap (≤25)");
  }

  return {
    batchSize,
    maxBatches,
    maxSecurities,
    afterSecurityId: afterRaw || null,
    force,
    pilotMode,
    projectRef: PRODUCTION_PROJECT_REF,
  };
}