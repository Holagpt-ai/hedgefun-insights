/**
 * Edge user-scoped Supabase client configuration (anon / publishable key).
 * Never falls back to service-role for user JWT authentication.
 */

export type SupabaseUserAuthConfigResult =
  | { ok: true; url: string; anonKey: string; keySource: "SUPABASE_ANON_KEY" | "SUPABASE_PUBLISHABLE_KEY" }
  | { ok: false; error: "missing_supabase_url" | "missing_supabase_anon_key" };

export function resolveSupabaseUserAuthConfig(
  env: { get(name: string): string | undefined },
): SupabaseUserAuthConfigResult {
  const url = env.get("SUPABASE_URL")?.trim();
  if (!url) return { ok: false, error: "missing_supabase_url" };

  const anonFromEnv = env.get("SUPABASE_ANON_KEY")?.trim();
  if (anonFromEnv) {
    return { ok: true, url, anonKey: anonFromEnv, keySource: "SUPABASE_ANON_KEY" };
  }

  const publishable = env.get("SUPABASE_PUBLISHABLE_KEY")?.trim();
  if (publishable) {
    return { ok: true, url, anonKey: publishable, keySource: "SUPABASE_PUBLISHABLE_KEY" };
  }

  return { ok: false, error: "missing_supabase_anon_key" };
}