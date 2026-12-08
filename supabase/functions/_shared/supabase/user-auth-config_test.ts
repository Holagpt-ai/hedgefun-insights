import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { resolveSupabaseUserAuthConfig } from "./user-auth-config.ts";

Deno.test("user auth config prefers SUPABASE_ANON_KEY", () => {
  const res = resolveSupabaseUserAuthConfig({
    get: (name) => {
      if (name === "SUPABASE_URL") return "https://example.supabase.co";
      if (name === "SUPABASE_ANON_KEY") return "anon-key";
      if (name === "SUPABASE_PUBLISHABLE_KEY") return "publishable-key";
      return undefined;
    },
  });
  assertEquals(res.ok, true);
  if (res.ok) {
    assertEquals(res.anonKey, "anon-key");
    assertEquals(res.keySource, "SUPABASE_ANON_KEY");
  }
});

Deno.test("user auth config falls back to publishable key", () => {
  const res = resolveSupabaseUserAuthConfig({
    get: (name) => {
      if (name === "SUPABASE_URL") return "https://example.supabase.co";
      if (name === "SUPABASE_PUBLISHABLE_KEY") return "publishable-key";
      return undefined;
    },
  });
  assertEquals(res.ok, true);
  if (res.ok) assertEquals(res.keySource, "SUPABASE_PUBLISHABLE_KEY");
});

Deno.test("user auth config fails closed without keys", () => {
  const res = resolveSupabaseUserAuthConfig({
    get: (name) => (name === "SUPABASE_URL" ? "https://example.supabase.co" : undefined),
  });
  assertEquals(res.ok, false);
});