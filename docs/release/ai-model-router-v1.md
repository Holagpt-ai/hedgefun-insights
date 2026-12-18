# AI model router v1

## Scope

The server-side router serves `homepage-intelligence` and the main `chat` answer
and tool-continuation requests. Auxiliary chat title and memory jobs, Daily Brief,
Watchlist and other functions retain their existing providers. No deployment or
provider activation is implied by this source change.

The default preserves existing Anthropic routes. Authenticated plan and tier
checks precede routing. The homepage retains its independent pilot/public gates
and atomic request quota. Chat retains its existing quotas and streaming/tool
contract. Anonymous chat stays on Anthropic. Chat's optional third-party route
is disabled separately because chat can contain private journal information.
Attachments remain on Anthropic.

## Server configuration

| Setting | Value or purpose |
| --- | --- |
| `AI_ROUTER_ENABLED` | `1` opts into routing. Unset preserves existing behavior. |
| `AI_ROUTER_FREE_PROVIDER` | `anthropic`, `deepseek` or `qwen`. Defaults to `anthropic`. |
| `AI_ROUTER_PRIVATE_CHAT_ENABLED` | `1` permits authenticated free chat to use the selected alternate provider. Review data handling and user consent first. |
| `AI_ROUTER_DEEPSEEK_MODEL` | Optional model ID, default `deepseek-flash`. |
| `AI_ROUTER_QWEN_MODEL` | Optional model ID, default `qwen-flash`. |
| `AI_ROUTER_FAST_MODEL`, `AI_ROUTER_STANDARD_MODEL`, `AI_ROUTER_DEEP_MODEL` | Optional Anthropic model IDs. Defaults preserve existing IDs. |
| `DEEPSEEK_API_KEY`, `DASHSCOPE_API_KEY`, `ANTHROPIC_API_KEY` | Server-only credentials. Set through managed secrets. Qwen uses the US Virginia DashScope endpoint. |
| `AI_ROUTER_PRICING_JSON` | Optional JSON mapping `provider:model` to USD per million tokens with numeric `input`, `output`, and optional `cacheRead` and `cacheWrite` rates. |

Premium standard and deep routes use Anthropic. Existing plan checks determine
which tiers are available. Fast can use the economical provider for free users.
No automatic cross-provider fallback occurs on errors. Missing keys and invalid
configuration fail closed. Check the selected model's regional availability and
tool compatibility before enabling it.

Usage events contain provider, model, token counts and an optional estimated
USD amount. They omit prompts, user IDs and credentials. Unknown prices or
missing usage produce a null estimate. Rates must be maintained by the operator.
These logs and request quotas do not enforce a monetary cap. Set independent
provider spending protection before enabling paid traffic.

## Private testing

1. Review and merge the source PR with authorization. Deploy only the intended
   Edge functions through the managed workflow with existing JWT settings.
2. Configure provider credentials and spend protection in the respective
   consoles. Set the router to the chosen free provider and enable it only
   after review. Keep homepage AI's separate master gate and pilot allowlist
   controls in their approved state. Leave public frontend activation off.
3. Test synthetic fixtures first. The benchmark defaults to a dry run and makes
   no requests. With approved spend and server-only credentials, run
   `deno run --allow-env --allow-net scripts/ai/model-router-benchmark.ts --execute`.
   This makes at most nine paid requests across the three providers. Review
   factual accuracy, citations, language, latency and reported token cost.
4. Test a genuine allowlisted session and a denied account. Verify free/paid
   entitlement enforcement, source links, missing evidence, quota rejection,
   streaming tool calls and one continuation. Provider compatibility requires
   live acceptance before rollout. Enable private chat only after privacy review.
5. For rollback unset `AI_ROUTER_ENABLED` and
   `AI_ROUTER_PRIVATE_CHAT_ENABLED`. The homepage master gate can independently
   be set to 0. Preserve existing budget records and leave public access off.

Provider APIs use Anthropic-compatible Messages endpoints. DeepSeek thinking
is disabled on this route. Provider behavior and pricing can change, so verify
with the provider documentation before testing.

## Claude financial research candidates

Proposed managed configuration after synthetic acceptance and separate rollout authorization:

| Setting | Candidate |
| --- | --- |
| AI_ROUTER_FREE_PROVIDER | anthropic |
| AI_ROUTER_FAST_MODEL | claude-haiku-5-5 |
| AI_ROUTER_STANDARD_MODEL | claude-sonnet-5-5 |
| AI_ROUTER_DEEP_MODEL | claude-opus-5-5 |

AI_ROUTER_ENABLED must be separately enabled for overrides to take effect. Existing defaults remain unchanged. Homepage deep access currently requires unlimited or admin, while Pro can use standard. Preserve the existing entitlements pending an explicit product decision. Keep private-chat provider switching and public homepage activation off.

Run `deno run --allow-env --allow-net scripts/ai/claude-tier-benchmark.ts` for a no-network dry run. Add `--execute` only with approved spend and a server-only Anthropic key. This sends up to nine synthetic requests, with max_tokens 500 each. Review numerical accuracy, citations, uncertainty, latency and usage. Estimated costs require configured rates. No private data is sent.

### Amazon Ergo assessment

[Amazon Ergo 1.0](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0.html) is open-weight, focused on coding and agentic work. AWS lists global on-demand input $1 and output $3 per million tokens, US geo $1.10 and $3.30. Its US inference profile is `us.amazon.ergo-1.0`. AWS supports Converse and OpenAI-style APIs. The model always reasons at fixed effort. Its coding benchmarks do not establish financial accuracy.

Consider a separately authorized Bedrock benchmark only after Claude acceptance. Bedrock requires AWS authentication, regional inference configuration, spend controls and a separate transport adapter. No AWS resources, credentials or requests are configured by this change. Self-hosting 1.1T total parameters would require substantial infrastructure.

### December 18 synthetic test

Lovable reported 9/9 HTTP 200 in the private workspace using the existing Anthropic key, three synthetic cases per model, max 500 output tokens, no tools or retries. All answers cited S1 and gave correct tested figures. Haiku case 1 and Opus case 3 reached the token limit.

| Model | Mean latency | Total input tokens | Total output tokens |
| --- | ---: | ---: | ---: |
| Haiku 5.5 | 2.36s | 305 | 1,106 |
| Sonnet 5.5 | 2.87s | 305 | 942 |
| Opus 5.5 | 4.32s | 305 | 1,178 |

Provider cost was not reported. The workspace test does not establish deployed Edge, streaming, tool-use or entitlement acceptance. No production settings or gates changed.

### Homepage pilot isolation

The homepage can use `HOMEPAGE_AI_ROUTER_ENABLED` and the corresponding `HOMEPAGE_AI_*_MODEL` settings independently. Global `AI_ROUTER_ENABLED` continues to control the existing `chat` function. During the private homepage pilot, leave the global switch and private-chat switch off.
