/**
 * Lovable integration overlay ownership (Batch 1 / ISS-040).
 * Main remains canonical for continuity; integration may retain execution evidence.
 */

const EXPLICIT_OVERLAY_PATHS = new Set([
  "bun.lock",
  "deno.lock",
  "drizzle.config.ts",
  "src/integrations/supabase/types.ts",
  "supabase/functions/mcp/index.ts",
  "supabase/functions/sync-screener-data/handler_test.ts",
]);

/** Generated sources that must match GitHub main on the integration branch after forward sync. */
export const MAIN_PINNED_INTEGRATION_SOURCES = [
  "src/integrations/supabase/previewAuthStorage.ts",
];

/** GitHub main wins on the integration branch after every forward sync. */
export const MAIN_AUTHORITATIVE_CONTINUITY_PATHS = [
  "AGENTS.md",
  "docs/PROJECT_MEMORY.md",
  "docs/SESSION_HANDOFF.md",
  "docs/ISSUE_REGISTER.md",
  "docs/DEPLOYMENT_STATUS.md",
  "docs/ARCHITECTURE.md",
  "docs/ROUTE_MAP.md",
  "docs/DATA_AND_SERVICES.md",
  "docs/CHANGELOG.md",
];

const MAIN_AUTHORITATIVE_SET = new Set(MAIN_AUTHORITATIVE_CONTINUITY_PATHS);

export function isApprovedLovableOverlay(path) {
  return (
    path.startsWith(".lovable/") ||
    path.startsWith("drizzle/migrations/") ||
    EXPLICIT_OVERLAY_PATHS.has(path)
  );
}

/** Lovable-executed deployment / activation reports — not canonical app source. */
export function isLovableExecutionEvidence(path) {
  if (!path.startsWith("docs/release/")) return false;
  if (path.startsWith("docs/release/manifests/")) return false;
  if (path.startsWith("docs/release/STOCKSIST_MASTER_")) return false;
  return (
    /-(lovable-cloud-)?deployment-report\.md$/i.test(path) ||
    /-(production-activation|lovable-activation)[^/]*\.md$/i.test(path) ||
    /-fly-[^/]+-deployment-report\.md$/i.test(path) ||
    /^docs\/release\/final-\d[^/]*report[^/]*\.md$/i.test(path) ||
    /^docs\/release\/batch[^/]+-report[^/]*\.md$/i.test(path)
  );
}

export function isPermittedIntegrationOverlay(path) {
  return isApprovedLovableOverlay(path) || isLovableExecutionEvidence(path);
}

export function isMainAuthoritativeContinuity(path) {
  return MAIN_AUTHORITATIVE_SET.has(path);
}