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

// Exact paths on integration at 912858482223af27fbbb1b7cae62b147719c4021.
// New recovery files require review, even within an existing evidence directory.
const R12_EXECUTION_EVIDENCE = new Set([
  "docs/release/r12-final-continuation-dec07-stopped/README.md",
  "docs/release/r12-final-continuation-dec07-stopped/invocations.json",
  "docs/release/r12-final-continuation-dec07-stopped/summary.json",
  "docs/release/r12-final-dec02-dec06-stopped/README.md",
  "docs/release/r12-final-dec02-dec06-stopped/invocations.json",
  "docs/release/r12-final-dec02-dec06-stopped/summary.json",
  "docs/release/r12-group1-oct28-blocked/README.md",
  "docs/release/r12-group1-oct28-blocked/dry_run_response.json",
  "docs/release/r12-group1-oct28-nov01/README.md",
  "docs/release/r12-group1-oct28-nov01/invocations.json",
  "docs/release/r12-group1-oct28-nov01/summary.json",
  "docs/release/r12-group2-nov02-blocked/README.md",
  "docs/release/r12-group2-nov02-blocked/dry_run_response.json",
  "docs/release/r12-group3-nov07-nov11/README.md",
  "docs/release/r12-group3-nov07-nov11/invocations.json",
  "docs/release/r12-group3-nov07-nov11/summary.json",
  "docs/release/r12-group4-continuation-nov13-nov16/README.md",
  "docs/release/r12-group4-continuation-nov13-nov16/invocations.json",
  "docs/release/r12-group4-continuation-nov13-nov16/summary.json",
  "docs/release/r12-group4-nov12-nov13-stopped/README.md",
  "docs/release/r12-group4-nov12-nov13-stopped/invocations.json",
  "docs/release/r12-group4-nov12-nov13-stopped/summary.json",
  "docs/release/r12-group5-nov17-nov21/README.md",
  "docs/release/r12-group5-nov17-nov21/invocations.json",
  "docs/release/r12-group5-nov17-nov21/summary.json",
  "docs/release/r12-group6-continuation-nov23-nov26/README.md",
  "docs/release/r12-group6-continuation-nov23-nov26/invocations.json",
  "docs/release/r12-group6-continuation-nov23-nov26/summary.json",
  "docs/release/r12-group6-nov22-nov23-stopped/README.md",
  "docs/release/r12-group6-nov22-nov23-stopped/invocations.json",
  "docs/release/r12-group6-nov22-nov23-stopped/summary.json",
  "docs/release/r12-group7-nov27-dec01/README.md",
  "docs/release/r12-group7-nov27-dec01/invocations.json",
  "docs/release/r12-group7-nov27-dec01/summary.json",
  "docs/release/r12-iss075-oct28-dry-run/README.md",
  "docs/release/r12-iss075-oct28-dry-run/dry_run_response.json",
  "docs/release/r12-iss076-group2-nov02-nov06/README.md",
  "docs/release/r12-iss076-group2-nov02-nov06/invocations.json",
  "docs/release/r12-iss076-group2-nov02-nov06/nov02_dry_run_response.json",
  "docs/release/r12-iss076-group2-nov02-nov06/nov02_write.json",
  "docs/release/r12-iss076-group2-nov02-nov06/summary.json",
  "docs/release/r12-oct27-after-snapshot/README.md",
  "docs/release/r12-oct27-after-snapshot/recovery_row.json",
  "docs/release/r12-oct27-after-snapshot/sec_filings_all.csv",
  "docs/release/r12-oct27-after-snapshot/sec_filings_oct27_inserted.csv",
  "docs/release/r12-oct27-after-snapshot/summary.json",
  "docs/release/r12-oct27-after-snapshot/sync_state_row.json",
  "docs/release/r12-oct27-after-snapshot/write_result.json",
  "docs/release/r12-oct27-before-snapshot/README.md",
  "docs/release/r12-oct27-before-snapshot/captured_at_utc.txt",
  "docs/release/r12-oct27-before-snapshot/dry_run_result.json",
  "docs/release/r12-oct27-before-snapshot/recovery_row.json",
  "docs/release/r12-oct27-before-snapshot/sec_filings_all.csv",
  "docs/release/r12-oct27-before-snapshot/sec_filings_oct27_existing.csv",
  "docs/release/r12-oct27-before-snapshot/summary.json",
  "docs/release/r12-oct27-before-snapshot/sync_state_row.json",
  "docs/release/r12.3-containment-deployment/README.md",
  "docs/release/r12.3-containment-deployment/summary.json",
  "docs/release/r12.3-predeploy-stopped/README.md",
]);

/** Lovable-executed deployment / activation reports — not canonical app source. */
export function isLovableExecutionEvidence(path) {
  if (R12_EXECUTION_EVIDENCE.has(path)) return true;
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