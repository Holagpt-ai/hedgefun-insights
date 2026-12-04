/**
 * H.3.1 — verified float_shares must persist via replace_screener_results_generation_v1 INSERT.
 */

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  layerCSixTabEvidenceEvaluated,
  truncateStaging,
  validScreenerRow,
  withPg,
} from "./sync-staging-postgres-helpers.ts";

const MIGRATIONS = [
  new URL("../../../migrations/20261129103000_screener_rvol_5m_results_v1.sql", import.meta.url),
  new URL("../../../migrations/20261204170000_screener_verified_float_shares_v1.sql", import.meta.url),
  new URL("../../../migrations/20261204210000_screener_float_shares_insert_fix_v1.sql", import.meta.url),
] as const;

async function ensureFloatInsertFixMigrations(
  client: Parameters<Parameters<typeof withPg>[0]>[0],
): Promise<void> {
  for (const migrationUrl of MIGRATIONS) {
    const sql = await Deno.readTextFile(migrationUrl);
    await client.queryObject(sql);
  }
}

function rowWithFloat(symbol: string, syncedAt: string, floatShares: string | undefined) {
  const base = validScreenerRow(symbol, "gappers", syncedAt);
  if (floatShares === undefined) return base;
  return { ...base, float_shares: floatShares };
}

Deno.test({
  name: "H.3.1 postgres: float_shares INSERT persists validated values",
  ignore: !Deno.env.get("SCREENER_SYNC_PG_TEST_URL"),
  fn: async () => {
    await withPg(async (client) => {
      await ensureFloatInsertFixMigrations(client);
      await truncateStaging(client);
      const syncRunId = crypto.randomUUID();
      const syncedAt = new Date().toISOString();
      const evidence = layerCSixTabEvidenceEvaluated();
      const rows = [
        rowWithFloat("FLOATOK", syncedAt, "42050000"),
        rowWithFloat("FLOATMISS", syncedAt, undefined),
        rowWithFloat("FLOATZERO", syncedAt, "0"),
        rowWithFloat("FLOATNEG", syncedAt, "-1"),
        rowWithFloat("FLOATBIG", syncedAt, "10000000000000000"),
      ];

      let invalidRejected = false;
      try {
        await client.queryObject(
          `SELECT public.replace_screener_results_generation_v1($1::jsonb, $2::uuid, $3::timestamptz, 'available', $4::jsonb)`,
          [JSON.stringify(rows), syncRunId, syncedAt, JSON.stringify(evidence)],
        );
      } catch {
        invalidRejected = true;
      }
      assertEquals(invalidRejected, true);

      const validRows = [
        { ...rowWithFloat("FLOATOK", syncedAt, "42050000"), gap_percent: "2.5" },
        { ...rowWithFloat("FLOATMISS", syncedAt, undefined), gap_percent: "1.0" },
      ];
      await client.queryObject(
        `SELECT public.replace_screener_results_generation_v1($1::jsonb, $2::uuid, $3::timestamptz, 'available', $4::jsonb)`,
        [JSON.stringify(validRows), syncRunId, syncedAt, JSON.stringify(evidence)],
      );

      const persisted = await client.queryObject<{
        symbol: string;
        float_shares: string | null;
        rvol_5m: string | null;
        gap_percent: string | null;
      }>(
        `SELECT symbol, float_shares::text, rvol_5m::text, gap_percent::text
         FROM public.screener_results WHERE tab_id = 'gappers' ORDER BY symbol`,
      );

      assertEquals(persisted.rows.length, 2);
      const ok = persisted.rows.find((r) => r.symbol === "FLOATOK");
      const miss = persisted.rows.find((r) => r.symbol === "FLOATMISS");
      assertEquals(ok?.float_shares, "42050000");
      assertEquals(ok?.gap_percent, "2.5");
      assertEquals(miss?.float_shares, null);
    });
  },
});