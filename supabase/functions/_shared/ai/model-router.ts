// Server-only routing. The default preserves the existing Anthropic behavior.
import { MODEL_HAIKU, MODEL_SONNET, MODEL_OPUS } from "../ai-model-ids.ts";

export type RouterTier = "fast" | "standard" | "deep";
export type RouterProvider = "anthropic" | "deepseek" | "qwen";
export type RouterEnv = (name: string) => string | undefined;
export type ModelRoute = { provider: RouterProvider; model: string; endpoint: string; keyName: string };

const ENDPOINTS: Record<RouterProvider, string> = {
  anthropic: "https://api.anthropic.com/v1/messages",
  deepseek: "https://api.deepseek.com/anthropic/v1/messages",
  qwen: "https://dashscope-us.aliyuncs.com/apps/anthropic/v1/messages",
};
const KEYS: Record<RouterProvider, string> = {
  anthropic: "ANTHROPIC_API_KEY", deepseek: "DEEPSEEK_API_KEY", qwen: "DASHSCOPE_API_KEY",
};

function modelId(value: string | undefined, fallback: string): string {
  if (value === undefined || value === "") return fallback;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,127}$/.test(value)) throw new Error("INVALID_MODEL_CONFIG");
  return value;
}

/** Call only with a server-verified plan and a tier already checked for entitlement. */
export function resolveAiRoute(tier: RouterTier, plan: string, env: RouterEnv): ModelRoute {
  const enabled = env("AI_ROUTER_ENABLED") === "1";
  const paid = ["pro", "unlimited", "admin"].includes(plan);
  const effective = paid ? tier : "fast";
  let provider: RouterProvider = "anthropic";
  let model = effective === "deep" ? MODEL_OPUS : effective === "standard" ? MODEL_SONNET : MODEL_HAIKU;
  if (enabled) {
    if (!paid && effective === "fast") {
      const configured = env("AI_ROUTER_FREE_PROVIDER") || "anthropic";
      if (configured !== "anthropic" && configured !== "deepseek" && configured !== "qwen") throw new Error("INVALID_PROVIDER_CONFIG");
      provider = configured;
      model = provider === "deepseek" ? modelId(env("AI_ROUTER_DEEPSEEK_MODEL"), "deepseek-flash")
        : provider === "qwen" ? modelId(env("AI_ROUTER_QWEN_MODEL"), "qwen-flash")
        : modelId(env("AI_ROUTER_FAST_MODEL"), MODEL_HAIKU);
    } else {
      model = effective === "deep" ? modelId(env("AI_ROUTER_DEEP_MODEL"), MODEL_OPUS)
        : effective === "standard" ? modelId(env("AI_ROUTER_STANDARD_MODEL"), MODEL_SONNET)
        : modelId(env("AI_ROUTER_FAST_MODEL"), MODEL_HAIKU);
    }
  }
  return { provider, model, endpoint: ENDPOINTS[provider], keyName: KEYS[provider] };
}

/**
 * Homepage-only routing controls. This lets a private homepage pilot evaluate
 * candidate models without changing the existing chat function.
 */
export function resolveHomepageAiRoute(tier: RouterTier, plan: string, env: RouterEnv): ModelRoute {
  const scopedEnv: RouterEnv = (name) => {
    const scoped: Record<string, string> = {
      AI_ROUTER_ENABLED: "HOMEPAGE_AI_ROUTER_ENABLED",
      AI_ROUTER_FREE_PROVIDER: "HOMEPAGE_AI_FREE_PROVIDER",
      AI_ROUTER_FAST_MODEL: "HOMEPAGE_AI_FAST_MODEL",
      AI_ROUTER_STANDARD_MODEL: "HOMEPAGE_AI_STANDARD_MODEL",
      AI_ROUTER_DEEP_MODEL: "HOMEPAGE_AI_DEEP_MODEL",
      AI_ROUTER_DEEPSEEK_MODEL: "HOMEPAGE_AI_DEEPSEEK_MODEL",
      AI_ROUTER_QWEN_MODEL: "HOMEPAGE_AI_QWEN_MODEL",
    };
    return scoped[name] ? env(scoped[name]) : env(name);
  };
  return resolveAiRoute(tier, plan, scopedEnv);
}

export type MessagesFetch = (input: string, init?: RequestInit) => Promise<Response>;

/** Uses pinned provider hosts. Never forwards caller-supplied credentials or URLs. */
export function routedMessagesFetch(route: ModelRoute, env: RouterEnv, fetchImpl: MessagesFetch = fetch): MessagesFetch {
  return async (_input, init) => {
    const key = env(route.keyName);
    if (!key) throw new Error("PROVIDER_NOT_CONFIGURED");
    if (typeof init?.body !== "string") throw new Error("INVALID_MESSAGES_BODY");
    const body = JSON.parse(init.body);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("INVALID_MESSAGES_BODY");
    body.model = route.model;
    // Avoid hidden reasoning tokens and cross-turn reasoning requirements on the economical route.
    if (route.provider === "deepseek") body.thinking = { type: "disabled" };
    return await fetchImpl(route.endpoint, {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: init.signal ?? AbortSignal.timeout(45000),
      redirect: "error",
    });
  };
}

export type TokenUsage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};
type Rates = { input: number; output: number; cacheRead?: number; cacheWrite?: number };

/** Optional USD per million token rates keyed by provider:model. Unknown costs remain null. */
export function usageEvent(route: ModelRoute, usage: TokenUsage, ratesJson: string | undefined, surface: string) {
  let rates: Rates | undefined;
  try {
    const parsed = JSON.parse(ratesJson ?? "{}");
    rates = parsed?.[route.provider + ":" + route.model];
  } catch { /* unknown pricing */ }
  const valid = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
  const count = (n: unknown) => valid(n) ? n : 0;
  const input = usage.input_tokens, output = usage.output_tokens;
  const read = count(usage.cache_read_input_tokens), write = count(usage.cache_creation_input_tokens);
  const measured = valid(input) && valid(output);
  const priced = measured && rates && valid(rates.input) && valid(rates.output) &&
    (!read || valid(rates.cacheRead)) && (!write || valid(rates.cacheWrite));
  const cost = priced ? (count(input) * rates!.input + count(output) * rates!.output +
    read * (rates!.cacheRead ?? 0) + write * (rates!.cacheWrite ?? 0)) / 1_000_000 : null;
  return { event: "ai_router_usage", surface, provider: route.provider, model: route.model,
    input_tokens: measured ? input : null, output_tokens: measured ? output : null,
    cache_read_input_tokens: usage.cache_read_input_tokens ?? null,
    cache_creation_input_tokens: usage.cache_creation_input_tokens ?? null, estimated_usd: cost };
}
