import { assertEquals, assertExists } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { withPg } from "../screeners/sync-staging-postgres-helpers.ts";

const GEN1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SESSION = "2026-12-03";
const SYNCED = "2026-12-03T21:00:00.000Z";

Deno.test({
  name: "postgres: replace_after_hours_generation_v1 replaces generation with WHERE true",
  ignore: !Deno.env.get("SCREENER_SYNC_PG_TEST_URL"),
  fn: async () => {
    await withPg(async (client) => {
      await client.queryObject(
        `DELETE FROM public.after_hours_mover_results WHERE true;
         DELETE FROM public.after_hours_feed_state WHERE state_key = 'current';`,
      );

      const row = {
        side: "gainer",
        rank: 1,
        symbol: "ZZZZ",
        extended_last: 11.5,
        regular_close: 10,
        change_percent: 15,
        change_amount: 1.5,
        observation_source: "lastTrade",
        provider_as_of: SYNCED,
      };

      const first = await client.queryObject<{ n: number }>(
        `SELECT public.replace_after_hours_generation_v1(
          $1::uuid, $2::jsonb, $3::date, $4::timestamptz, 'available'
        )::int AS n`,
        [GEN1, JSON.stringify([row]), SESSION, SYNCED],
      );
      assertEquals(first.rows[0]?.n, 1);

      const count = await client.queryObject<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.after_hours_mover_results`,
      );
      assertEquals(count.rows[0]?.n, 1);

      const GEN2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
      const row2 = { ...row, symbol: "YYYY", rank: 2 };
      const second = await client.queryObject<{ n: number }>(
        `SELECT public.replace_after_hours_generation_v1(
          $1::uuid, $2::jsonb, $3::date, $4::timestamptz, 'available'
        )::int AS n`,
        [GEN2, JSON.stringify([row2]), SESSION, SYNCED],
      );
      assertEquals(second.rows[0]?.n, 1);

      const onlyNew = await client.queryObject<{ symbol: string }>(
        `SELECT symbol FROM public.after_hours_mover_results ORDER BY symbol`,
      );
      assertEquals(onlyNew.rows.length, 1);
      assertEquals(onlyNew.rows[0]?.symbol, "YYYY");

      const state = await client.queryObject<{ generation_id: string }>(
        `SELECT generation_id::text FROM public.after_hours_feed_state WHERE state_key = 'current'`,
      );
      assertExists(state.rows[0]);
      assertEquals(state.rows[0]?.generation_id, GEN2);
    });
  },
});