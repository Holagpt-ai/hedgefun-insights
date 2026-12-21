// Node 24 loads the actual Edge entry points. All external boundaries are local fakes.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const handlers = [];
let env, writes, network, clients, legacy, raced, reads;
const address = "fixture@example.invalid";
const edition = { id: "id", edition_key: "sample", subject: "sample", html_body: "<body>Hello</body>", text_body: "Hello" };
globalThis.Deno = {
  serve: (handler) => handlers.push(handler),
  env: { get: (key) => env[key], toObject: () => ({ ...env }) },
};
globalThis.fetch = async () => { network++; throw new Error("unexpected network call"); };
globalThis.fakeClient = () => {
  clients++;
  return {
    auth: { getUser: async () => ({ data: { user: { email: address } } }) },
    rpc(name) {
      reads.push(name);
      assert.equal(name, "newsletter_list_dispatch_candidates_v1");
      return { data: [
        { email: address, consent_at: "2026-12-01" },
        { email: "legacy@example.invalid" },
        { email: "optout@example.invalid", consent_at: "2026-12-01", unsubscribed_at: "2026-12-02" },
        { email: "prior@example.invalid", consent_at: "2026-12-01", ledger_status: "sent" },
      ] };
    },
    from(table) {
      reads.push(table);
      const filters = {};
      let patch;
      return {
        select() { return this; },
        eq(key, val) { filters[key] = val; return this; },
        is(key, val) { return this.eq(key, val); },
        update(values) { patch = values; writes.push({ table, filters, patch }); return this; },
        insert() { writes.push({ table }); throw new Error("unexpected insert"); },
        maybeSingle() {
          if (table === "newsletter_editions") return { data: edition };
          if (patch) return { data: raced ? null : { email: address } };
          return { data: legacy };
        },
      };
    },
  };
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "https://esm.sh/@supabase/supabase-js@2") {
      return { shortCircuit: true, url: "data:text/javascript,export const createClient=globalThis.fakeClient" };
    }
    return next(specifier, context);
  },
});
for (const name of ["welcome", "dispatch", "manage"]) {
  await import("../../supabase/functions/newsletter-" + name + "/index.ts");
}
const [welcome, dispatch, manage] = handlers;
beforeEach(() => {
  env = { SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_ROLE_KEY: "fake",
    SUPABASE_ANON_KEY: "fake", NEWSLETTER_DELIVERY_OPERATOR_SECRET: "operator-fixture",
    NEWSLETTER_DELIVERY_ENABLED: "1", NEWSLETTER_DELIVERY_EXECUTE: "1", RESEND_API_KEY: "test-key" };
  network = clients = 0;
  writes = [];
  reads = [];
  raced = false;
  legacy = { id: "fixture-subscriber", unsubscribed_at: null, consent_at: null, consent_version: null };
});
function call(handler, body, secret = "operator-fixture", query = "") {
  return handler(new Request("https://example.invalid/" + query, {
    method: body ? "POST" : "GET",
    headers: { authorization: "Bearer test-user", ...(secret ? { "x-newsletter-delivery-authorization": secret } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }));
}
const payload = { email: address, consent: true, dry_run: true, edition_key: "sample" };
function noEffects() {
  assert.deepEqual(writes, []);
  assert.equal(network, 0);
}
test("welcome preview builds the actual template without even opening a database client", async () => {
  const response = await call(welcome, payload);
  const result = await response.json();
  assert.equal(result.template_ready, true);
  assert.equal(result.subscription_persisted, false);
  assert.equal(result.welcome_sent, false);
  assert.equal(clients, 0);
  noEffects();
});
for (const gate of ["0", "1"]) {
  test("edition preview only reads candidates with delivery gates " + gate, async () => {
    env.NEWSLETTER_DELIVERY_ENABLED = env.NEWSLETTER_DELIVERY_EXECUTE = gate;
    const result = await (await call(dispatch, payload)).json();
    assert.equal(result.eligible_in_batch, 1);
    assert.equal(result.excluded_in_batch, 3);
    assert.equal(result.template_ready, true);
    assert.equal(result.delivery_executed, false);
    assert.doesNotMatch(JSON.stringify(result), /@|test-key|operator-fixture|token=/);
    assert.deepEqual(reads, ["newsletter_editions", "newsletter_list_dispatch_candidates_v1"]);
    noEffects();
  });
}
test("preview authorization and malformed requests fail before persistence", async () => {
  for (const fn of [welcome, dispatch]) {
    assert.equal((await call(fn, payload, "bad")).status, 401);
    for (const dry_run of [null, "true", 1]) {
      assert.equal((await call(fn, { ...payload, dry_run })).status, 400);
    }
    assert.equal((await call(fn, { ...payload, dryRun: true })).status, 400);
    assert.equal((await call(fn, payload, "operator-fixture", "?dry_run=true")).status, 400);
  }
  assert.equal(clients, 0);
  noEffects();
});
test("live dispatch stays disabled and signup still requires consent", async () => {
  env.NEWSLETTER_DELIVERY_EXECUTE = "0";
  assert.equal((await (await call(dispatch, { edition_key: "sample" })).json()).stop_reason, "disabled");
  assert.equal((await call(welcome, { email: address }, null)).status, 400);
  assert.equal(clients, 0);
  noEffects();
});
test("legacy account remains ineligible without explicit renewal", async () => {
  const result = await (await call(manage)).json();
  assert.equal(result.subscribed, false);
  assert.equal(result.list_state, "consent_required");
  assert.equal((await call(manage, { action: "subscribe" })).status, 400);
  noEffects();
});
test("renewal binds consent to authenticated address with no mail and no wholesale changes", async () => {
  const result = await call(manage, { action: "subscribe", consent: true, email: "other@example.invalid" });
  assert.equal(result.status, 200);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].filters, { email: address, unsubscribed_at: null, consent_at: null, consent_version: null });
  assert.equal(writes[0].patch.consent_version, "market-bullets-v1");
  assert.equal(network, 0);
});
test("concurrent unsubscribe wins and existing consent stays intact", async () => {
  raced = true;
  assert.equal((await call(manage, { action: "subscribe", consent: true })).status, 409);
  legacy.consent_at = "2026-12-01";
  const result = await (await call(manage, { action: "subscribe", consent: true })).json();
  assert.equal(result.status, "already_subscribed");
  assert.equal(writes.length, 1);
  assert.equal(network, 0);
});

test("no ambiguous operator welcome or account preview can mutate subscribers", async () => {
  assert.equal((await call(welcome, { email: address, consent: true })).status, 400);
  assert.equal((await call(manage, { action: "unsubscribe", dry_run: true })).status, 400);
  noEffects();
});
test("ordinary public signup still accepts an existing consented subscriber without operator credentials", async () => {
  legacy = { ...legacy, consent_at: "2026-12-01", welcome_sent_at: "2026-12-01" };
  const result = await (await call(welcome, { email: address, consent: true }, null)).json();
  assert.equal(result.status, "duplicate");
  noEffects();
});

test("welcome delivery requires its own opt-in even when bulk delivery is enabled", async () => {
  legacy = { ...legacy, welcome_sent_at: null, welcome_delivery_status: null };
  const result = await (await call(welcome, { email: address, consent: true }, null)).json();
  assert.equal(result.subscription_persisted, true);
  assert.equal(result.welcome_delivery, "disabled");
  assert.equal(result.welcome_sent, false);
  noEffects();
});

test("welcome opt-in sends only to the subscriber with bulk delivery disabled", async () => {
  env.NEWSLETTER_WELCOME_ENABLED = "1";
  env.NEWSLETTER_DELIVERY_ENABLED = env.NEWSLETTER_DELIVERY_EXECUTE = "0";
  legacy = { ...legacy, welcome_sent_at: null, welcome_delivery_status: null };
  const originalFetch = globalThis.fetch;
  const messages = [];
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    messages.push({ body: JSON.parse(options.body), key: options.headers["Idempotency-Key"] });
    return new Response("{}", { status: 200 });
  };
  try {
    const result = await (await call(welcome, { email: address, consent: true }, null)).json();
    assert.equal(result.welcome_sent, true);
    assert.equal(messages.length, 1);
    assert.deepEqual(messages[0].body.to, [address]);
    assert.equal(messages[0].key, "stocksist-welcome/fixture-subscriber/legacy");
    assert.equal(writes.at(-1).patch.welcome_delivery_status, "sent");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("parallel welcome retries share a provider key and new consent starts a new cycle", async () => {
  env.NEWSLETTER_WELCOME_ENABLED = "1";
  legacy.consent_at = "2026-12-01T15:00:00+00:00";
  const originalFetch = globalThis.fetch;
  const keys = [];
  globalThis.fetch = async (_url, { headers }) => {
    keys.push(headers["Idempotency-Key"]);
    return new Response("{}", { status: 200 });
  };
  try {
    await Promise.all([call(welcome, { email: address, consent: true }, null),
      call(welcome, { email: address, consent: true }, null)]);
    assert.deepEqual(keys, Array(2).fill("stocksist-welcome/fixture-subscriber/2026-12-01T15:00:00+00:00"));
    assert.ok(writes.every(({ filters }) => filters.unsubscribed_at === null
      && filters.welcome_sent_at === null && filters.consent_at === legacy.consent_at));
    legacy.consent_at = "2026-12-02T15:00:00+00:00";
    await call(welcome, { email: address, consent: true }, null);
    assert.equal(keys[2], "stocksist-welcome/fixture-subscriber/2026-12-02T15:00:00+00:00");
    raced = true;
    await call(welcome, { email: address, consent: true }, null);
    assert.equal(keys.length, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
