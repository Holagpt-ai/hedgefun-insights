# Homepage AI controlled rollout

## Scope and current state

PR #342 integrated the homepage UI and prepared source on main. The frontend
constant `HOMEPAGE_AI_ENABLED` in `src/components/home/v21/AiAnswerPanel.tsx`
is false. The Edge handler requires the independent server environment variable
`HOMEPAGE_AI_ENABLED=1` and an explicit `HOMEPAGE_AI_ROLLOUT_MODE`. Neither gate is approved for activation by this
document. The migration and Edge deployment require separate managed operations.

Scope is the homepage only. Leave SEC ingestion, real-time feeds, AI Trader,
broker and billing operations unchanged. SEC coverage remains paused and may
be incomplete.

## Release order

1. Obtain owner authorization for the migration and Edge deployment. Confirm
   the target project is `zcjptaolpumhtlwhlemq`, record the exact approved main
   SHA, current managed migration ledger and existing function deployment state.
   Check for intervening migrations. Stop if ledger or source differs from the
   approved release. Confirm provider spend limits and available credits
   without exposing any secret values.
2. In Lovable Cloud apply only
   `20261216230000_homepage_ai_budget_v1.sql` using the managed migration
   workflow. Record the resulting ledger entry. Run
   `docs/release/homepage-ai-budget-postflight-v1.sql` read-only. All nine
   checks must pass. Stop on any failure.
3. Deploy `homepage-intelligence` from the approved SHA through the managed
   Edge workflow with the server gate off. Keep default JWT verification on
   and verify the handler also rejects invalid users via Supabase Auth.
   Confirm `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` and `ANTHROPIC_API_KEY` are available in the
   function environment. Never put service or provider keys in the browser.
   Confirm a gated POST returns GATED or the platform's auth rejection and
   no provider call occurs.
4. Obtain separate owner approval for a bounded authenticated pilot. Set
   `HOMEPAGE_AI_ROLLOUT_MODE=pilot` and populate
   `HOMEPAGE_AI_PILOT_USER_IDS` with approved comma-separated user UUIDs before
   setting `HOMEPAGE_AI_ENABLED=1`. The handler checks the verified identity
   against the list. Use approved test accounts to check free/Pro/Unlimited
   enforcement, citation links, missing evidence, follow-ups and quota failure.
   The public client flag stays off. Exercise the endpoint through a secure
   authenticated test harness or a protected preview. Provider calls can incur
   cost.
5. After the pilot passes and the owner approves public activation, set the server rollout mode to `public`, then change
   the client constant in a reviewed PR and deploy through Vercel. Check
   signed-out and signed-in flows on desktop/mobile and EN/ES. Observe
   errors and provider spend before expanding access.

## Limits and acceptance

The prepared RPC reserves at most 100 requests per UTC day globally, 10 deep
requests globally, 3 requests per user per minute and 5/20/30 per user per day
for free/Pro/Unlimited or admin respectively. Deep is capped at 5 per user
per day. Reservations precede provider calls and failed calls can consume
quota. These are request caps, not a monetary spending limit. Set an
independent provider spending alert or limit before activation.

Verify unauthorized requests never call the provider; failed quota
reservations fail closed. Verify source links and timestamps, delayed data
disclosures, and the no-evidence response. Check that a forged model or plan
cannot elevate access. Track 401/429/503 responses and cost without logging
questions, tokens or secrets. Record exact deployed SHA, function version,
ledger and acceptance evidence in the handoff.

## Rollback

Set the server gate to 0 first to stop new provider requests. Revert the
client flag through GitHub/Vercel if it was enabled. Confirm gated responses
and no new provider calls. Leave the additive budget table and RPC in place
until a separately reviewed cleanup is approved. Preserve quota records for
incident review. Never roll back unrelated migrations or change SEC schedules.

## Homepage-only model pilot controls

The homepage now has independent model-routing controls so a private homepage pilot does not alter the existing `chat` function:

| Setting | Pilot value |
| --- | --- |
| `HOMEPAGE_AI_ROUTER_ENABLED` | `1` |
| `HOMEPAGE_AI_FREE_PROVIDER` | `anthropic` |
| `HOMEPAGE_AI_FAST_MODEL` | `claude-haiku-5-5` |
| `HOMEPAGE_AI_STANDARD_MODEL` | `claude-sonnet-5-5` |
| `HOMEPAGE_AI_DEEP_MODEL` | `claude-opus-5-5` |

These settings affect only `homepage-intelligence`. Leave global `AI_ROUTER_ENABLED` and `AI_ROUTER_PRIVATE_CHAT_ENABLED` unset during the homepage pilot. The master homepage gate, pilot rollout mode and allowlist still apply independently. Set the scoped model values first, enable the scoped router second, and set `HOMEPAGE_AI_ENABLED=1` last. For rollback, set `HOMEPAGE_AI_ENABLED=0` first, then unset `HOMEPAGE_AI_ROUTER_ENABLED`. Public client activation remains a separate reviewed Vercel change.
