#!/usr/bin/env node
/** Parallel duplicate trigger persistence — one inserted, one duplicate. */

import pg from "pg";

const url = process.env.PRICE_ALERT_R10_PG_TEST_URL;
if (!url) process.exit(1);

const alertId = "c0000000-0000-4000-8000-000000000099";
const userId = "a0000000-0000-4000-8000-000000000002";

async function ensureAlert(client) {
  await client.query(`DELETE FROM public.user_price_alert_triggers WHERE alert_id = $1`, [alertId]);
  await client.query(`DELETE FROM public.user_price_alerts WHERE id = $1`, [alertId]);
  await client.query(
    `INSERT INTO public.user_price_alerts (
      id, user_id, symbol, condition_type, threshold, status
    ) VALUES ($1, $2, 'NVDA', 'price_above', 10, 'active')`,
    [alertId, userId],
  );
}

async function runOnce(client) {
  const { rows } = await client.query(
    `SELECT public.apply_user_price_alert_evaluation_v1(
      $1::uuid, $2::uuid, NULL::timestamptz, true,
      $3::jsonb,
      jsonb_build_object('last_evaluated_at', now())
    ) AS result`,
    [
      alertId,
      userId,
      JSON.stringify({
        symbol: "NVDA",
        condition_type: "price_above",
        threshold: 10,
        observed_price: 11,
        quote_observed_at: "2026-12-12T16:00:00+00",
        data_latency: "live_delayed",
      }),
    ],
  );
  const raw = rows[0]?.result;
  if (typeof raw === "string") return JSON.parse(raw);
  return raw;
}

async function main() {
  const prep = new pg.Client({ connectionString: url });
  await prep.connect();
  await ensureAlert(prep);
  await prep.end();

  const runParallel = async () => {
    const c1 = new pg.Client({ connectionString: url });
    const c2 = new pg.Client({ connectionString: url });
    await Promise.all([c1.connect(), c2.connect()]);
    const [a, b] = await Promise.all([runOnce(c1), runOnce(c2)]);
    await Promise.all([c1.end(), c2.end()]);
    return [a, b];
  };

  const [a, b] = await runParallel();
  const outcomes = [a?.trigger_outcome, b?.trigger_outcome].filter(Boolean);
  const inserted = outcomes.filter((o) => o === "inserted").length;
  const duplicate = outcomes.filter((o) => o === "duplicate").length;
  if (inserted !== 1 || duplicate !== 1) {
    console.error("expected one inserted and one duplicate, got:", a, b);
    process.exit(1);
  }
  console.log("concurrent trigger idempotency: PASS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});