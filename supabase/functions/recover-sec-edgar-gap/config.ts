import {
  readSecUserAgent,
  secUserAgentValidationFailure,
  type SecUserAgentValidationFailure,
} from "../_shared/sec-edgar/sec-user-agent.ts";

export type RecoverSecGapEnv = {
  supabaseUrl: string;
  serviceRole: string;
  secUserAgent: string;
};

export type RecoverSecGapEnvResult =
  | { ok: true; env: RecoverSecGapEnv }
  | { ok: false; status: number; body: SecUserAgentValidationFailure | { error: "VALIDATION_ERROR" } };

export function resolveRecoverSecGapEnv(getEnv: (key: string) => string | undefined): RecoverSecGapEnvResult {
  const supabaseUrl = getEnv("SUPABASE_URL") ?? "";
  const serviceRole = getEnv("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const secUserAgent = readSecUserAgent(getEnv);
  if (!secUserAgent) {
    return { ok: false, status: 500, body: secUserAgentValidationFailure() };
  }
  if (!supabaseUrl || !serviceRole) {
    return { ok: false, status: 500, body: { error: "VALIDATION_ERROR" } };
  }
  return { ok: true, env: { supabaseUrl, serviceRole, secUserAgent } };
}