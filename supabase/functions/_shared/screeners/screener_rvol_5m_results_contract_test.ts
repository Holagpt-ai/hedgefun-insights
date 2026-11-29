import { assert, assertEquals, assertFalse } from "https://deno.land/std@0.224.0/assert/mod.ts";

const MIGRATION = "../../../migrations/20261129103000_screener_rvol_5m_results_v1.sql";

async function load(): Promise<string> {
  const raw = await Deno.readTextFile(new URL(MIGRATION, import.meta.url));
  return raw.replaceAll("\r\n", "\n");
}

Deno.test("static: screener rvol_5m migration adds column and RPC field", async () => {
  const sql = await load();
  assert(sql.includes("ADD COLUMN IF NOT EXISTS rvol_5m numeric"));
  assert(sql.includes("v_rvol_5m_tabs"));
  assert(sql.includes("rvol_5m reserved for supported tabs"));
  assert(sql.includes("v_rvol5m::text IN ('NaN', 'Infinity', '-Infinity')"));
  assert(sql.includes("NULLIF(e ->> 'rvol_5m', '')::numeric"));
  assertFalse(sql.includes("DROP FUNCTION IF EXISTS public.replace_screener_results_generation_v1"));
});

Deno.test("static: latest replace_screener_results_generation_v1 is rvol_5m migration", async () => {
  const migrationsDir = new URL("../../../migrations/", import.meta.url);
  let latest = "";
  for await (const entry of Deno.readDir(migrationsDir)) {
    if (!entry.isFile || !entry.name.endsWith(".sql")) continue;
    const body = await Deno.readTextFile(new URL(entry.name, migrationsDir));
    if (body.includes("CREATE OR REPLACE FUNCTION public.replace_screener_results_generation_v1")) {
      if (entry.name > latest) latest = entry.name;
    }
  }
  assertEquals(latest, "20261129103000_screener_rvol_5m_results_v1.sql");
});