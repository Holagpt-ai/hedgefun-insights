// Static contract checks for Persistence V2 replace RPC fencing.
// Reads migration SQL only. Does not execute against Postgres and does not apply.

import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.224.0/assert/mod.ts";

const SCHEMA_MIGRATION_REL =
  "../../../migrations/20260901150000_radar_v22_persistence_v2.sql";
const LOVABLE_FULL_MIGRATION_NAME =
  "20260902223843_d8af27c1-7f12-477f-9860-b301d6395d62.sql";
const LATEST_RPC_MIGRATION_NAME =
  "20261203153000_radar_ah_safe_delete_predicates_v1.sql";
const AH_RPC_NAME = "replace_after_hours_generation_v1";
const LATEST_RPC_MIGRATION_REL =
  `../../../migrations/${LATEST_RPC_MIGRATION_NAME}`;
const RPC_NAME = "replace_radar_v22_candidates_v1";

async function loadSchema(): Promise<string> {
  const raw = await Deno.readTextFile(
    new URL(SCHEMA_MIGRATION_REL, import.meta.url),
  );
  return raw.replaceAll("\r\n", "\n");
}

async function loadRpc(): Promise<string> {
  const raw = await Deno.readTextFile(
    new URL(LATEST_RPC_MIGRATION_REL, import.meta.url),
  );
  return raw.replaceAll("\r\n", "\n");
}

function functionBody(sql: string): string {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${RPC_NAME}`);
  assert(start >= 0, `missing CREATE OR REPLACE for ${RPC_NAME}`);
  const begin = sql.indexOf("AS $fn$", start);
  const end = sql.indexOf("$fn$;", begin + 1);
  assert(begin >= 0 && end > begin, "missing function body delimiters");
  return sql.slice(begin, end);
}

Deno.test("static: v2_synced_at is a dedicated feed_state fence column", async () => {
  const sql = await loadSchema();
  assert(sql.includes("ADD COLUMN IF NOT EXISTS v2_synced_at timestamptz NULL"));
  assert(sql.includes("v2_synced_at = EXCLUDED.v2_synced_at"));
  assertFalse(/v2_synced_at\s*=\s*EXCLUDED\.updated_at/.test(sql));
  assertFalse(/v2_synced_at\s*=\s*EXCLUDED\.synced_at/.test(sql));
  assertFalse(/v2_synced_at\s*=\s*EXCLUDED\.last_receive_at/.test(sql));
});

Deno.test("static: RPC returns jsonb fence result, not integer", async () => {
  const sql = await loadRpc();
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${RPC_NAME}`);
  const returns = sql.slice(start, sql.indexOf("AS $fn$", start));
  assert(returns.includes("RETURNS jsonb"));
  assertFalse(returns.includes("RETURNS integer"));
});

Deno.test("static: fence locks feed_state FOR UPDATE before DELETE", async () => {
  const body = functionBody(await loadRpc());
  const lockAt = body.indexOf("FOR UPDATE");
  const deleteAt = body.indexOf("DELETE FROM public.radar_v22_candidates");
  const staleAt = body.indexOf("stale_generation");
  assert(lockAt >= 0, "missing SELECT FOR UPDATE");
  assert(deleteAt >= 0, "missing candidate DELETE");
  assert(staleAt >= 0, "missing stale_generation branch");
  assert(lockAt < deleteAt, "FOR UPDATE must precede DELETE");
  assert(staleAt < deleteAt, "stale fence must precede DELETE");
  assert(body.includes("WHERE state_key = 'current'"));
  assert(body.includes("radar_v22_feed_state"));
});

Deno.test("static: UUID values are never ordered for fencing", async () => {
  const body = functionBody(await loadRpc());
  assertFalse(body.includes("p_generation_id <"));
  assertFalse(body.includes("p_generation_id >"));
  assertFalse(body.includes("v_existing_gen <"));
  assertFalse(body.includes("v_existing_gen >"));
});

Deno.test("static: last_provider_event_at is non-regressive", async () => {
  const body = functionBody(await loadRpc());
  assert(body.includes("WHEN EXCLUDED.last_provider_event_at IS NULL THEN"));
  assert(
    body.includes(
      "WHEN public.radar_v22_feed_state.last_provider_event_at IS NULL THEN",
    ),
  );
  assert(
    body.includes(
      "WHEN EXCLUDED.last_provider_event_at >",
    ),
  );
  assertFalse(
    body.includes(
      "last_provider_event_at = COALESCE(\n      EXCLUDED.last_provider_event_at",
    ),
  );
});

Deno.test("static: events persist with set-based INSERT", async () => {
  const body = functionBody(await loadRpc());
  assert(body.includes("FROM jsonb_array_elements(p_events) AS ev(value)"));
  assert(body.includes("ON CONFLICT (trading_date, session_kind, symbol, event_type, event_at) DO NOTHING"));
  assertFalse(body.includes("INSERT INTO public.radar_v22_events (\n      trading_date, session_kind, symbol, event_type, event_at, generation_id, recorded_at\n    ) VALUES ("));
});

Deno.test("static: prior trading_date rows deleted before candidate INSERT", async () => {
  const body = functionBody(await loadRpc());
  const insertAt = body.indexOf("INSERT INTO public.radar_v22_candidates");
  const deleteOlderAt = body.indexOf(
    "DELETE FROM public.radar_v22_candidates\n  WHERE trading_date < p_trading_date",
  );
  const deleteSameAt = body.indexOf(
    "DELETE FROM public.radar_v22_candidates\n  WHERE trading_date = p_trading_date",
  );
  assert(insertAt >= 0, "missing candidate INSERT");
  assert(deleteOlderAt >= 0, "missing prior-date DELETE");
  assert(deleteSameAt >= 0, "missing same-date DELETE");
  assert(deleteOlderAt < insertAt, "prior-date DELETE must precede INSERT");
  assert(deleteSameAt < insertAt, "same-date DELETE must precede INSERT");
  const postInsertOlder = body.indexOf(
    "DELETE FROM public.radar_v22_candidates\n  WHERE trading_date < p_trading_date",
    insertAt,
  );
  assertEquals(postInsertOlder, -1, "must not delete prior-date only after INSERT");
  assertFalse(body.includes("DELETE FROM public.radar_v22_candidates\n  WHERE true"));
});

Deno.test("static: security surface unchanged", async () => {
  const sql = await loadRpc();
  assert(sql.includes("SECURITY DEFINER"));
  assert(sql.includes("SET search_path = ''"));
  assert(
    sql.includes(
      "GRANT EXECUTE ON FUNCTION public.replace_radar_v22_candidates_v1",
    ),
  );
  assert(
    sql.includes(
      "REVOKE ALL ON FUNCTION public.replace_radar_v22_candidates_v1",
    ),
  );
  assert(sql.includes("TO service_role"));
});

Deno.test("static: candidate INSERT persists Phase 2 scanner event fields", async () => {
  const body = functionBody(await loadRpc());
  assert(body.includes("primary_scanner_event, primary_scanner_event_at, scanner_events"));
  assert(body.includes("NULLIF(e ->> 'primary_scanner_event', '')"));
  assert(
    body.includes("NULLIF(e ->> 'primary_scanner_event_at', '')::timestamptz"),
  );
  assert(
    body.includes(
      "CASE WHEN e ? 'scanner_events' THEN e -> 'scanner_events' ELSE NULL END",
    ),
  );
  assertFalse(body.includes("COALESCE(e -> 'scanner_events', '[]'::jsonb)"));
});

Deno.test("static: candidate INSERT persists Phase 1 momentum fields", async () => {
  const body = functionBody(await loadRpc());
  assert(body.includes("rvol_5m, volume_velocity, volume_acceleration_pct"));
  assert(body.includes("NULLIF(e ->> 'rvol_5m', '')::numeric"));
  assert(body.includes("NULLIF(e ->> 'volume_velocity', '')::numeric"));
  assert(body.includes("NULLIF(e ->> 'volume_acceleration_pct', '')::numeric"));
  assert(body.includes("NULLIF(e ->> 'last_price', '')::numeric"));
  assert(body.includes("NULLIF(e ->> 'acceleration_5m', '')::numeric"));
});

Deno.test("static: candidate INSERT persists scanner intelligence stack fields", async () => {
  const body = functionBody(await loadRpc());
  assert(body.includes("promotion_reason, radar_event_lifecycle, radar_engine_events"));
  assert(body.includes("time_adjusted_rvol, volume_5m, volume_15m, volume_60m"));
  assert(body.includes("participation_state"));
  assert(body.includes("NULLIF(e ->> 'time_adjusted_rvol', '')::numeric"));
  assert(body.includes("'MOMENTUM_TRIGGER', 'RE_ACCELERATION'"));
});

Deno.test("static: V2 replace advances surveillance session_date", async () => {
  const body = functionBody(await loadRpc());
  assert(body.includes("session_date = EXCLUDED.session_date"));
});

Deno.test("static: closed snapshot insert uses named columns, not SELECT c.*", async () => {
  const body = functionBody(await loadRpc());
  const insertAt = body.indexOf("INSERT INTO public.radar_v22_closed_snapshot (");
  assert(insertAt >= 0, "closed snapshot INSERT must list target columns");
  assert(body.includes("snapshot_kind,\n      captured_at"));
  assert(body.includes("c.promotion_reason, c.radar_event_lifecycle"));
  assert(body.includes("c.participation_state"));
  assert(body.includes("'closed_session',\n      p_synced_at"));
  assertFalse(body.includes("SELECT c.*, 'closed_session'"));
  assertFalse(body.includes("SELECT c.*, 'closed_session', p_synced_at"));
});

Deno.test("static: latest forward migration is the authoritative replace RPC definition", async () => {
  const migrationsDir = new URL("../../../migrations/", import.meta.url);
  const defs: string[] = [];
  for await (const entry of Deno.readDir(migrationsDir)) {
    if (!entry.isFile || !entry.name.endsWith(".sql")) continue;
    const sql = await Deno.readTextFile(new URL(entry.name, migrationsDir));
    if (sql.includes(`CREATE OR REPLACE FUNCTION public.${RPC_NAME}`)) {
      defs.push(entry.name);
    }
  }
  defs.sort();
  assertEquals(defs[defs.length - 1], LATEST_RPC_MIGRATION_NAME);
  assert(defs.includes("20260901150000_radar_v22_persistence_v2.sql"));
  assert(defs.includes(LOVABLE_FULL_MIGRATION_NAME));
  assert(defs.includes("20261110193000_radar_v22_cross_date_candidate_delete_v1.sql"));
});

Deno.test("static: closed-session snapshot delete uses explicit trading_date predicate", async () => {
  const body = functionBody(await loadRpc());
  assert(
    body.includes(
      "DELETE FROM public.radar_v22_closed_snapshot WHERE trading_date = p_trading_date",
    ),
  );
  assertFalse(body.includes("DELETE FROM public.radar_v22_closed_snapshot;\n"));
});

Deno.test("static: after-hours replace uses WHERE true for intentional full generation wipe", async () => {
  const sql = await loadRpc();
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${AH_RPC_NAME}`);
  assert(start >= 0);
  const begin = sql.indexOf("AS $fn$", start);
  const end = sql.indexOf("$fn$;", begin + 1);
  const body = sql.slice(begin, end);
  assert(body.includes("DELETE FROM public.after_hours_mover_results WHERE true"));
  assert(body.includes("DELETE FROM public.after_hours_feed_state WHERE state_key = 'current'"));
  assert(
    sql.includes(
      "REVOKE ALL ON FUNCTION public.replace_after_hours_generation_v1(uuid, jsonb, date, timestamptz, text) FROM PUBLIC",
    ),
  );
  assert(
    sql.includes(
      "GRANT EXECUTE ON FUNCTION public.replace_after_hours_generation_v1(uuid, jsonb, date, timestamptz, text) TO service_role",
    ),
  );
});
