import { resolveIncrementalTargetSession } from "@/lib/historical-derived/run-incremental-historical-observations";

export function resolvePostMarketTargetTradingSession(
  env: NodeJS.Dict<string> = process.env,
  now: Date = new Date(),
): { ok: true; targetSession: string } | { ok: false; error: string } {
  const explicit = (
    env.HISTORICAL_POST_MARKET_TARGET_SESSION
    ?? env.HISTORICAL_INCREMENTAL_TARGET_SESSION
    ?? env.HISTORICAL_CATCHUP_TARGET_SESSION
    ?? ""
  ).trim();
  const resolved = resolveIncrementalTargetSession({
    explicitTarget: explicit || null,
    now,
  });
  if (resolved.ok === false) {
    return { ok: false, error: resolved.error };
  }
  return { ok: true, targetSession: resolved.targetSession };
}