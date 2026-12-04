import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resolveRecoverSecGapEnv } from "./config.ts";
import { responseBodyOmitsSecret } from "../_shared/sec-edgar/sec-user-agent.ts";

Deno.test("recover SEC env uses production SEC_USER_AGENT", () => {
  const result = resolveRecoverSecGapEnv((key) => {
    if (key === "SEC_USER_AGENT") return "Stocksist H31 test@example.com";
    if (key === "SUPABASE_URL") return "https://example.supabase.co";
    if (key === "SUPABASE_SERVICE_ROLE_KEY") return "service-role-key";
    return undefined;
  });
  assertEquals(result.ok, true);
  if (!result.ok) return;
  assertEquals(result.env.secUserAgent, "Stocksist H31 test@example.com");
});

Deno.test("missing SEC_USER_AGENT fails closed with contract message", () => {
  const result = resolveRecoverSecGapEnv((key) => {
    if (key === "SUPABASE_URL") return "https://example.supabase.co";
    if (key === "SUPABASE_SERVICE_ROLE_KEY") return "service-role-key";
    return undefined;
  });
  assertEquals(result.ok, false);
  if (result.ok) return;
  assertEquals(result.status, 500);
  assertEquals(result.body, { error: "VALIDATION_ERROR", message: "SEC_USER_AGENT is required" });
});

Deno.test("validation response does not disclose SEC_USER_AGENT secret", () => {
  const secret = "Stocksist secret-agent@example.com";
  const okBody = { mode: "status", read_only: true };
  assertEquals(responseBodyOmitsSecret(okBody, secret), true);
  assertEquals(responseBodyOmitsSecret({ message: secret }, secret), false);
});