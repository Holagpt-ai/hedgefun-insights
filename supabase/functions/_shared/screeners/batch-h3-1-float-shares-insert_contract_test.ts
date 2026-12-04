import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const MIGRATION = "../../../migrations/20261204210000_screener_float_shares_insert_fix_v1.sql";

Deno.test("static: H.3.1 float migration persists float_shares in INSERT SELECT", async () => {
  const sql = await Deno.readTextFile(new URL(MIGRATION, import.meta.url));
  assert(sql.includes("invalid float_shares"));
  assert(sql.includes("NULLIF(e ->> 'float_shares', '')::numeric"));
  const insertBlock = sql.slice(sql.indexOf("INSERT INTO public.screener_results"));
  assert(!insertBlock.match(/float_shares,\s*\n[\s\S]*?NULL,\s*\n\s*NULLIF\(e ->> 'gap_percent'/));
});

Deno.test("static: latest replace_screener_results_generation_v1 is H.3.1 float insert fix", async () => {
  const migrationsDir = new URL("../../../migrations/", import.meta.url);
  let latest = "";
  for await (const entry of Deno.readDir(migrationsDir)) {
    if (!entry.isFile || !entry.name.endsWith(".sql")) continue;
    const body = await Deno.readTextFile(new URL(entry.name, migrationsDir));
    if (body.includes("CREATE OR REPLACE FUNCTION public.replace_screener_results_generation_v1")) {
      if (entry.name > latest) latest = entry.name;
    }
  }
  assertEquals(latest, "20261204210000_screener_float_shares_insert_fix_v1.sql");
});