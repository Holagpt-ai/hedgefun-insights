import { resolveAiRoute, resolveHomepageAiRoute, routedMessagesFetch, usageEvent } from "./model-router.ts";
import { MODEL_HAIKU, MODEL_SONNET, MODEL_OPUS } from "../ai-model-ids.ts";

function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("Assertion failed");
}
function env(values: Record<string, string | undefined>) { return (name: string) => values[name]; }

Deno.test("router defaults to existing Anthropic models and enforces server plan", () => {
  const off = env({ AI_ROUTER_FREE_PROVIDER: "deepseek" });
  equal(resolveAiRoute("deep", "free", off).model, MODEL_HAIKU);
  equal(resolveAiRoute("standard", "pro", off).model, MODEL_SONNET);
  equal(resolveAiRoute("deep", "unlimited", off).model, MODEL_OPUS);
  const on = env({ AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "deepseek" });
  equal(resolveAiRoute("deep", "free", on).provider, "deepseek");
  equal(resolveAiRoute("standard", "pro", on).provider, "anthropic");
  equal(resolveAiRoute("deep", "unlimited", on).model, MODEL_OPUS);
});
Deno.test("Qwen and model overrides are opt-in and invalid configuration fails closed", () => {
  equal(resolveAiRoute("fast", "free", env({ AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "qwen" })).model, "qwen-flash");
  for (const config of [
    { AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "https://evil.example" },
    { AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "qwen", AI_ROUTER_QWEN_MODEL: "../bad" },
  ]) {
    let failed = false;
    try { resolveAiRoute("fast", "free", env(config)); } catch { failed = true; }
    equal(failed, true);
  }
});
Deno.test("transport pins host, replaces model and uses only the selected key", async () => {
  const e = env({ AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "deepseek", DEEPSEEK_API_KEY: "test-key" });
  const route = resolveAiRoute("fast", "free", e);
  let called = false;
  const send = routedMessagesFetch(route, e, async (url, init) => {
    called = true;
    equal(url, "https://api.deepseek.com/anthropic/v1/messages");
    equal(new Headers(init?.headers).get("x-api-key"), "test-key");
    equal(JSON.parse(init?.body as string), { model: "deepseek-flash", messages: [], thinking: { type: "disabled" } });
    equal(init?.redirect, "error");
    return new Response("ok");
  });
  equal(await (await send("https://untrusted.example", { body: JSON.stringify({ model: "forged", messages: [] }) })).text(), "ok");
  equal(called, true);
});
Deno.test("usage estimates require measured tokens and valid configured rates", () => {
  const route = resolveAiRoute("fast", "free", env({}));
  const rates = JSON.stringify({ ["anthropic:" + MODEL_HAIKU]: { input: 1, output: 5 } });
  equal(usageEvent(route, { input_tokens: 3000, output_tokens: 700 }, rates, "homepage").estimated_usd, 0.0065);
  equal(usageEvent(route, { input_tokens: 3000 }, rates, "homepage").estimated_usd, null);
  equal(usageEvent(route, { input_tokens: 3000, output_tokens: 700, cache_read_input_tokens: 100 }, rates, "homepage").estimated_usd, null);
  equal(usageEvent(route, { input_tokens: 3000, output_tokens: 700 }, "bad json", "homepage").estimated_usd, null);
});

Deno.test("missing credentials never send a request", async () => {
  const e = env({ AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "qwen" });
  let called = false, failed = false;
  const send = routedMessagesFetch(resolveAiRoute("fast", "free", e), e, async () => {
    called = true;
    return new Response();
  });
  try { await send("", { body: "{}" }); } catch { failed = true; }
  equal(failed, true);
  equal(called, false);
});

Deno.test("routed messages preserve streaming tool payloads for continuation", async () => {
  const e = env({ AI_ROUTER_ENABLED: "1", AI_ROUTER_FREE_PROVIDER: "qwen", DASHSCOPE_API_KEY: "test" });
  const route = resolveAiRoute("fast", "free", e);
  const messages = [
    { role: "assistant", content: [{ type: "tool_use", id: "t1", name: "get_quote", input: { symbol: "ACME" } }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "delayed quote" }] },
  ];
  const send = routedMessagesFetch(route, e, async (url, init) => {
    equal(url, "https://dashscope-us.aliyuncs.com/apps/anthropic/v1/messages");
    const body = JSON.parse(init?.body as string);
    equal(body.messages, messages);
    equal(body.stream, true);
    equal(body.model, "qwen-flash");
    return new Response("data: {}\n\n", { headers: { "content-type": "text/event-stream" } });
  });
  const response = await send("", { body: JSON.stringify({ messages, stream: true }) });
  equal(response.headers.get("content-type"), "text/event-stream");
});

Deno.test("Claude candidate overrides apply only when routing is enabled", () => {
  const models = {
    AI_ROUTER_FAST_MODEL: "claude-haiku-5-5",
    AI_ROUTER_STANDARD_MODEL: "claude-sonnet-5-5",
    AI_ROUTER_DEEP_MODEL: "claude-opus-5-5",
  };
  const off = env(models);
  equal(resolveAiRoute("fast", "free", off).model, MODEL_HAIKU);
  equal(resolveAiRoute("standard", "pro", off).model, MODEL_SONNET);
  equal(resolveAiRoute("deep", "unlimited", off).model, MODEL_OPUS);
  const on = env({ ...models, AI_ROUTER_ENABLED: "1" });
  equal(resolveAiRoute("deep", "free", on).model, models.AI_ROUTER_FAST_MODEL);
  equal(resolveAiRoute("standard", "pro", on).model, models.AI_ROUTER_STANDARD_MODEL);
  equal(resolveAiRoute("deep", "unlimited", on).model, models.AI_ROUTER_DEEP_MODEL);
});


Deno.test("homepage model settings are isolated from public chat", () => {
  const values = {
    AI_ROUTER_ENABLED: "1",
    AI_ROUTER_FAST_MODEL: "claude-public-fast",
    HOMEPAGE_AI_ROUTER_ENABLED: "1",
    HOMEPAGE_AI_FAST_MODEL: "claude-haiku-5-5",
    HOMEPAGE_AI_STANDARD_MODEL: "claude-sonnet-5-5",
    HOMEPAGE_AI_DEEP_MODEL: "claude-opus-5-5",
  };
  equal(resolveAiRoute("fast", "free", env(values)).model, "claude-public-fast");
  equal(resolveHomepageAiRoute("fast", "free", env(values)).model, "claude-haiku-5-5");
  equal(resolveHomepageAiRoute("standard", "pro", env(values)).model, "claude-sonnet-5-5");
  equal(resolveHomepageAiRoute("deep", "unlimited", env(values)).model, "claude-opus-5-5");
});

Deno.test("homepage router remains on existing models until its own switch is enabled", () => {
  const values = {
    AI_ROUTER_ENABLED: "1",
    AI_ROUTER_FAST_MODEL: "claude-public-fast",
    HOMEPAGE_AI_FAST_MODEL: "claude-haiku-5-5",
  };
  equal(resolveHomepageAiRoute("fast", "free", env(values)).model, MODEL_HAIKU);
  equal(resolveHomepageAiRoute("standard", "pro", env(values)).model, MODEL_SONNET);
  equal(resolveHomepageAiRoute("deep", "unlimited", env(values)).model, MODEL_OPUS);
});
