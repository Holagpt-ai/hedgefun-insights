// Synthetic, source-grounded benchmark. No network or credentials without --execute.
import { resolveAiRoute, routedMessagesFetch, usageEvent } from "../../supabase/functions/_shared/ai/model-router.ts";

const cases = [
  { question: "What changed in ACME revenue?", evidence: "[S1] Synthetic quarterly report: revenue rose from $100M to $110M. Published 2026-12-01." },
  { question: "Why did ACME fall today?", evidence: "[S1] Synthetic delayed quote: ACME fell 3%. No verified company catalyst was supplied." },
  { question: "¿Qué sabemos de los resultados de ACME?", evidence: "[S1] Synthetic report: operating income was $12M, versus $10M last year. Published 2026-12-01." },
];
const availableProviders = ["anthropic", "deepseek", "qwen"] as const;
const selections = Deno.args.filter((arg) => arg.startsWith("--provider="));
if (selections.length > 1 || Deno.args.some((arg) => arg !== "--execute" && !arg.startsWith("--provider="))) {
  throw new Error("Usage: model-router-benchmark.ts [--provider=anthropic|deepseek|qwen] [--execute]");
}
const selected = selections[0]?.slice("--provider=".length);
if (selected !== undefined && !availableProviders.some((provider) => provider === selected)) {
  throw new Error("Unknown benchmark provider");
}
const providers = selected === undefined ? [...availableProviders] : availableProviders.filter((provider) => provider === selected);
if (!Deno.args.includes("--execute")) {
  console.log(JSON.stringify({ mode: "dry-run", cases: cases.length, providers, maximumRequests: cases.length * providers.length }));
} else {
  // All selected credentials must exist before the first paid request. No live user data is sent.
  const routes = providers.map((provider) => {
    const env = (name: string) => name === "AI_ROUTER_ENABLED" ? "1"
      : name === "AI_ROUTER_FREE_PROVIDER" ? provider : Deno.env.get(name);
    const route = resolveAiRoute("fast", "free", env);
    if (!env(route.keyName)) throw new Error("Missing required provider credential: " + route.keyName);
    return { route, env };
  });
  for (const [caseIndex, test] of cases.entries()) {
    for (const { route, env } of routes) {
      const started = Date.now();
      const response = await routedMessagesFetch(route, env)(route.endpoint, {
        body: JSON.stringify({
          model: route.model, max_tokens: 300,
          system: "Use only the synthetic evidence. Cite [S1] where supported. State uncertainty. Answer in the question's language.",
          messages: [{ role: "user", content: test.question + "\nEvidence: " + test.evidence }],
        }),
      });
      if (!response.ok) throw new Error("Provider returned HTTP " + response.status + " for " + route.provider);
      const data = await response.json();
      const answer = Array.isArray(data.content) ? data.content.filter((c: { type: string }) => c.type === "text")
        .map((c: { text: string }) => c.text).join("\n") : "";
      console.log(JSON.stringify({
        case: caseIndex + 1, latency_ms: Date.now() - started, answer,
        citation_present: answer.includes("[S1]"),
        ...usageEvent(route, data.usage ?? {}, env("AI_ROUTER_PRICING_JSON"), "synthetic_benchmark"),
      }));
    }
  }
}
