import type { BehaviorProfileRunnerConfig } from "@/lib/behavior-profile/behavior-profile-runner-config";

/** FINAL-01 bounded launch freshness — behavior profile runner caps (see `behavior-profile-runner-config.ts`). */
export const FINAL_01_PROFILE_BATCH_SIZE = 50;
export const FINAL_01_PROFILE_MAX_BATCHES = 5;
export const FINAL_01_PROFILE_MAX_SECURITIES = 50;

export const FINAL_01_PROFILE_ENV_KEYS = {
  PROFILE_BATCH_SIZE: String(FINAL_01_PROFILE_BATCH_SIZE),
  PROFILE_MAX_BATCHES: String(FINAL_01_PROFILE_MAX_BATCHES),
  PROFILE_MAX_SECURITIES: String(FINAL_01_PROFILE_MAX_SECURITIES),
} as const;

export function behaviorProfileConfigMatchesFinal01Caps(
  config: Pick<BehaviorProfileRunnerConfig, "batchSize" | "maxBatches" | "maxSecurities">,
): boolean {
  return (
    config.batchSize === FINAL_01_PROFILE_BATCH_SIZE
    && config.maxBatches === FINAL_01_PROFILE_MAX_BATCHES
    && config.maxSecurities === FINAL_01_PROFILE_MAX_SECURITIES
  );
}

export function final01ProfileEnvFromProcess(
  env: NodeJS.Dict<string> = process.env,
): Record<string, string> {
  return {
    PROFILE_BATCH_SIZE: env.PROFILE_BATCH_SIZE ?? FINAL_01_PROFILE_ENV_KEYS.PROFILE_BATCH_SIZE,
    PROFILE_MAX_BATCHES: env.PROFILE_MAX_BATCHES ?? FINAL_01_PROFILE_ENV_KEYS.PROFILE_MAX_BATCHES,
    PROFILE_MAX_SECURITIES: env.PROFILE_MAX_SECURITIES ?? FINAL_01_PROFILE_ENV_KEYS.PROFILE_MAX_SECURITIES,
    ...(env.PROFILE_AFTER_SECURITY_ID?.trim()
      ? { PROFILE_AFTER_SECURITY_ID: env.PROFILE_AFTER_SECURITY_ID.trim() }
      : {}),
  };
}