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

## DeepSeek-only synthetic benchmark

Run `deno run --allow-env --allow-net scripts/ai/model-router-benchmark.ts --provider=deepseek` for a dry run. Add `--execute` only after approving provider spend and setting the server-only `DEEPSEEK_API_KEY`. This makes three synthetic requests and does not require Anthropic or Qwen credentials. Qwen may remain unset. The benchmark does not change router gates or send user data. Confirm model availability and pricing with the provider before execution.
