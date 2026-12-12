#!/usr/bin/env node
/** Concurrent evaluation with required revision + sequential duplicate replay. */

import pg from "pg";

const url = process.env.PRICE_ALERT_R10_PG_TEST_URL;
if (!url) process.exit(1);

const alertId = "c0000000-0000-4000-8000-000000000099";
const userId = "a0000000-0000-4000-8000-000000000002";

const triggerPayload = {
  symbol: "NVDA",
  condition_type: "price_above",
  threshold: 10,
  observed_price: 11,
  quote_observed_at: "2026-12-12T16:00:00+00",
  data_latency: "live_delayed",
};

async function ensureAlert(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.price_alert_r10_revision_snap (
      alert_id uuid PRIMARY KEY,
      rev timestamptz NOT NULL
    )
  `);
  await client.query(`DELETE FROM public.user_price_alert_triggers WHERE alert_id = $1`, [alertId]);
  await client.query(`DELETE FROM public.user_price_alerts WHERE id = $1`, [alertId]);
  await client.query(
    `INSERT INTO public.user_price_alerts (
      id, user_id, symbol, condition_type, threshold, status,
      last_observed_price, last_quote_at
    ) VALUES ($1, $2, 'NVDA', 'price_above', 10, 'active', 10.5, '2026-12-12T15:00:00+00')`,
    [alertId, userId],
  );
  await client.query(
    `INSERT INTO public.price_alert_r10_revision_snap (alert_id, rev)
     VALUES ($1, (SELECT updated_at FROM public.user_price_alerts WHERE id = $1))
     ON CONFLICT (alert_id) DO UPDATE
     SET rev = (SELECT updated_at FROM public.user_price_alerts WHERE id = $1)`,
    [alertId],
  );
}

async function readRevision(client) {
  const { rows } = await client.query(
    `SELECT rev FROM public.price_alert_r10_revision_snap WHERE alert_id = $1`,
    [alertId],
  );
  return rows[0]?.rev;
}

async function runEvalFrozen(client, patch = {}) {
  const { rows } = await client.query(
    `SELECT public.apply_user_price_alert_evaluation_v1(
      $1::uuid,
      $2::uuid,
      (SELECT rev FROM public.price_alert_r10_revision_snap WHERE alert_id = $1::uuid),
      true,
      $3::jsonb,
      coalesce($4::jsonb, '{}'::jsonb) || jsonb_build_object('last_evaluated_at', now())
    ) AS result`,
    [alertId, userId, JSON.stringify(triggerPayload), JSON.stringify(patch)],
  );
  const raw = rows[0]?.result;
  if (typeof raw === "string") return JSON.parse(raw);
  return raw;
}

async function runEvalLive(client, patch = {}) {
  const { rows } = await client.query(
    `SELECT public.apply_user_price_alert_evaluation_v1(
      $1::uuid,
      $2::uuid,
      (SELECT updated_at FROM public.user_price_alerts WHERE id = $1::uuid),
      true,
      $3::jsonb,
      coalesce($4::jsonb, '{}'::jsonb) || jsonb_build_object('last_evaluated_at', now())
    ) AS result`,
    [alertId, userId, JSON.stringify(triggerPayload), JSON.stringify(patch)],
  );
  const raw = rows[0]?.result;
  if (typeof raw === "string") return JSON.parse(raw);
  return raw;
}

function normalize(res) {
  if (res?.trigger_outcome) return res.trigger_outcome;
  return res?.code;
}

async function main() {
  const prep = new pg.Client({ connectionString: url });
  await prep.connect();
  await ensureAlert(prep);
  await prep.end();

  const c1 = new pg.Client({ connectionString: url });
  const c2 = new pg.Client({ connectionString: url });
  await Promise.all([c1.connect(), c2.connect()]);
  const [a, b] = await Promise.all([runEvalFrozen(c1), runEvalFrozen(c2)]);
  await Promise.all([c1.end(), c2.end()]);

  const labels = [normalize(a), normalize(b)].sort();
  if (!labels.includes("inserted") || !labels.includes("stale_alert_revision")) {
    console.error("expected one inserted and one stale revision, got:", a, b);
    process.exit(1);
  }
  console.log("concurrent revision integrity: PASS");

  const seq = new pg.Client({ connectionString: url });
  await seq.connect();
  await ensureAlert(seq);
  const first = await runEvalFrozen(seq, { last_observed_price: 12 });
  if (first?.trigger_outcome !== "inserted") {
    console.error("sequential first insert expected, got", first);
    process.exit(1);
  }
  const second = await runEvalLive(seq, { last_observed_price: 99 });
  if (second?.trigger_outcome !== "duplicate") {
    console.error("sequential duplicate expected, got", second);
    process.exit(1);
  }
  const { rows } = await seq.query(
    `SELECT last_observed_price FROM public.user_price_alerts WHERE id = $1`,
    [alertId],
  );
  if (Number(rows[0]?.last_observed_price) !== 12) {
    console.error("duplicate replay overwrote observation", rows[0]);
    process.exit(1);
  }
  await seq.end();
  console.log("sequential duplicate preserves observation: PASS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});