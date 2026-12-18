// Synthetic only. No network unless --execute is passed explicitly.
import { resolveAiRoute, routedMessagesFetch, usageEvent, type RouterTier } from "../../supabase/functions/_shared/ai/model-router.ts";

const cases = [
  { question: "What changed in revenue and margin?", evidence: "[S1] Synthetic ACME Q2 filing: revenue $120m vs $100m; gross profit $48m vs $45m." },
  { question: "Why did ACME fall today?", evidence: "[S1] Synthetic delayed quote: ACME fell 3%. No verified catalyst is available." },
  { question: "¿Qué cambió en el flujo de caja?", evidence: "[S1] Synthetic filing: operating cash flow $30m vs $25m." },
];
const tiers: RouterTier[] = ["fast", "standard", "deep"];
const candidates = { fast: "claude-haiku-5-5", standard: "claude-sonnet-5-5", deep: "claude-opus-5-5" };
if (Deno.args.some((arg) => arg !== "--execute")) throw new Error("Usage: claude-tier-benchmark.ts [--execute]");
const env = (name: string): string | undefined => {
  if (name === "AI_ROUTER_ENABLED") return "1";
  if (name === "AI_ROUTER_FREE_PROVIDER") return "anthropic";
  if (name === "AI_ROUTER_FAST_MODEL") return candidates.fast;
  if (name === "AI_ROUTER_STANDARD_MODEL") return candidates.standard;
  if (name === "AI_ROUTER_DEEP_MODEL") return candidates.deep;
  return Deno.env.get(name);
};
const routes = tiers.map((tier) => ({ tier, route: resolveAiRoute(tier, "pro", env) }));
if (!Deno.args.includes("--execute")) {
  console.log(JSON.stringify({ mode: "dry-run", models: routes.map(({ tier, route }) => ({ tier, model: route.model })), maximumRequests: cases.length * routes.length }));
} else {
  if (!env("ANTHROPIC_API_KEY")) throw new Error("Missing ANTHROPIC_API_KEY");
  for (const [index, test] of cases.entries()) {
    for (const { tier, route } of routes) {
      const started = Date.now();
      const response = await routedMessagesFetch(route, env)(route.endpoint, {
        body: JSON.stringify({
          model: route.model, max_tokens: 500,
          system: "Use only the synthetic evidence. Cite [S1] where supported. State uncertainty. Answer in the question's language.",
          messages: [{ role: "user", content: test.question + "\nEvidence: " + test.evidence }],
        }),
      });
      if (!response.ok) throw new Error("Provider HTTP " + response.status + " for " + route.model);
      const data = await response.json();
      const answer = Array.isArray(data.content) ? data.content.filter((part: { type: string }) => part.type === "text")
        .map((part: { text: string }) => part.text).join("\n") : "";
      console.log(JSON.stringify({ case: index + 1, tier, latency_ms: Date.now() - started, answer,
        citation_present: answer.includes("[S1]"),
        ...usageEvent(route, data.usage ?? {}, env("AI_ROUTER_PRICING_JSON"), "synthetic_benchmark") }));
    }
  }
}
