import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { TRUNCATE_REMEDIATION_V2_TABLES } from "../../src/lib/security/truncate-remediation-v2-tables.ts";

const revokes = TRUNCATE_REMEDIATION_V2_TABLES.map(
  (t) => `REVOKE TRUNCATE ON TABLE public.${t} FROM anon, authenticated;`,
).join("\n");

const sql = `-- Batch G.1: revoke excessive TRUNCATE on private/account tables (Lovable 2026-12-03 interim acceptance).
-- Does NOT repeat 20261128180000 (28 shared/market tables). Forward-only.
-- Pre-apply (expected): anon/authenticated effective TRUNCATE on listed tables per Lovable inventory.
-- Post-apply (expected): 0 effective TRUNCATE for anon/authenticated on all ${TRUNCATE_REMEDIATION_V2_TABLES.length} tables.
-- service_role TRUNCATE unchanged where already granted for operational jobs.
-- Rollback (owner-only, not automated): re-GRANT TRUNCATE only on tables where a documented operational job requires it;
--   default is leave revocations in place.

${revokes}
`;

writeFileSync(
  resolve("supabase/migrations/20261204120000_revoke_anon_authenticated_truncate_private_tables_v2.sql"),
  sql,
  "utf8",
);
console.log(`wrote ${TRUNCATE_REMEDIATION_V2_TABLES.length} revokes`);