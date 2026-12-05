/** Production Penny Continuation publisher gate — disabled unless explicitly enabled. */

export const PENNY_CONTINUATION_PUBLISH_ENABLED_ENV = "PENNY_CONTINUATION_PUBLISH_ENABLED";

export type EnvReader = (key: string) => string | undefined;

export function isPennyContinuationPublishEnabled(env: EnvReader): boolean {
  const raw = env(PENNY_CONTINUATION_PUBLISH_ENABLED_ENV);
  return raw === "1" || raw === "true";
}