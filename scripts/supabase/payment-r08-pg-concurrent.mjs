#!/usr/bin/env node
/** Two parallel RPC calls with the same event id — one applies, one duplicates. */

import pg from "pg";

const url = process.env.PAYMENT_R08_PG_TEST_URL;
if (!url) process.exit(1);

const payload = {
  provider: "stripe",
  event_id: "evt_concurrent_dup",
  observed_at: "2026-12-12T16:00:00+00",
  event_type: "subscription.updated",
  user_id: "a0000000-0000-4000-8000-000000000001",
  provider_customer_id: "cus_paid",
  provider_subscription_id: "sub_paid",
  billable_plan: "pro_monthly",
  subscription_status: "past_due",
  grant_entitlement: false,
  mutate_entitlement: true,
};

async function runOnce(client) {
  const { rows } = await client.query(
    `SELECT public.apply_payment_provider_event_v1($1::jsonb)->>'outcome' AS outcome`,
    [JSON.stringify(payload)],
  );
  return rows[0]?.outcome;
}

async function main() {
  const resetClient = new pg.Client({ connectionString: url });
  await resetClient.connect();
  await resetClient.query(
    `DELETE FROM public.payment_provider_events WHERE event_id = $1`,
    ["evt_concurrent_dup"],
  );
  await resetClient.end();

  const runParallel = async () => {
    const c1 = new pg.Client({ connectionString: url });
    const c2 = new pg.Client({ connectionString: url });
    await Promise.all([c1.connect(), c2.connect()]);
    const [a, b] = await Promise.all([runOnce(c1), runOnce(c2)]);
    await Promise.all([c1.end(), c2.end()]);
    return [a, b];
  };

  const [a, b] = await runParallel();
  const outcomes = new Set([a, b]);
  if (!outcomes.has("applied") || !outcomes.has("duplicate")) {
    console.error("expected one applied and one duplicate, got:", a, b);
    process.exit(1);
  }
  console.log("concurrent duplicate: PASS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});