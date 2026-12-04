/** Production SEC client identity — shared with sync-sec-edgar-filings and Catalyst SEC paths. */
export const SEC_USER_AGENT_ENV = "SEC_USER_AGENT";

export function readSecUserAgent(getEnv: (key: string) => string | undefined): string | null {
  const trimmed = (getEnv(SEC_USER_AGENT_ENV) ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

export type SecUserAgentValidationFailure = {
  error: "VALIDATION_ERROR";
  message: "SEC_USER_AGENT is required";
};

export function secUserAgentValidationFailure(): SecUserAgentValidationFailure {
  return { error: "VALIDATION_ERROR", message: "SEC_USER_AGENT is required" };
}

/** Ensure JSON bodies never echo the configured user agent. */
export function responseBodyOmitsSecret(body: Record<string, unknown>, secret: string): boolean {
  const json = JSON.stringify(body);
  return !json.includes(secret);
}