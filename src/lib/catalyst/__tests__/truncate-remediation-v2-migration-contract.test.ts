import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TRUNCATE_REMEDIATION_V1_TABLE_COUNT,
  TRUNCATE_REMEDIATION_V2_TABLES,
} from "@/lib/security/truncate-remediation-v2-tables";

const MIGRATION = "20261204120000_revoke_anon_authenticated_truncate_private_tables_v2.sql";

describe("TRUNCATE remediation v2 migration", () => {
  const sql = readFileSync(resolve(process.cwd(), "supabase/migrations", MIGRATION), "utf8");

  it("revokes TRUNCATE on exactly 43 private/account tables for anon and authenticated", () => {
    expect(TRUNCATE_REMEDIATION_V2_TABLES).toHaveLength(43);
    for (const table of TRUNCATE_REMEDIATION_V2_TABLES) {
      expect(sql).toMatch(new RegExp(`'${table}'`));
    }
    expect(sql).toMatch(/REVOKE TRUNCATE ON TABLE public\.%I FROM PUBLIC, anon, authenticated/i);
    expect(sql).toMatch(/to_regclass/i);
    expect(sql).toMatch(/FOREACH t IN ARRAY ARRAY/i);
    expect((sql.match(new RegExp(`'${TRUNCATE_REMEDIATION_V2_TABLES[0]}'`, "i")) ?? []).length).toBeGreaterThan(0);
  });

  it("does not overlap v1 shared-table inventory", () => {
    const v1 = readFileSync(
      resolve(process.cwd(), "supabase/migrations", "20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql"),
      "utf8",
    );
    expect(v1.match(/^REVOKE TRUNCATE/gim)?.length ?? 0).toBe(TRUNCATE_REMEDIATION_V1_TABLE_COUNT);
    for (const table of TRUNCATE_REMEDIATION_V2_TABLES) {
      expect(v1).not.toMatch(new RegExp(`REVOKE TRUNCATE ON TABLE public\\.${table}`, "i"));
    }
  });

  it("does not schema-wide revoke or alter RLS", () => {
    expect(sql).not.toMatch(/REVOKE.*ON ALL TABLES/i);
    expect(sql).not.toMatch(/^GRANT.*service_role/im);
    expect(sql).not.toMatch(/^REVOKE.*service_role/im);
    expect(sql).not.toMatch(/DROP POLICY/i);
  });

  it("pgTAP lists all manifest tables with fail-closed effective TRUNCATE checks", () => {
    const pgtap = readFileSync(
      resolve(process.cwd(), "supabase/tests/database/truncate_remediation_private_v2.test.sql"),
      "utf8",
    );
    for (const table of TRUNCATE_REMEDIATION_V2_TABLES) {
      expect(pgtap).toContain(`('${table}')`);
    }
    expect(pgtap).toMatch(/fail-closed: anon effective TRUNCATE denied/i);
    expect(pgtap).toMatch(/production acceptance: all 43 v2 manifest tables present/i);
    expect(pgtap).toMatch(/stocksist\.truncate_v2_lean_ok/i);
  });
});