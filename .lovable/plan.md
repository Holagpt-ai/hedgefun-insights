# Stocksist homepage AI private pilot — controlled activation plan

Planning pass only. Nothing was deployed, edited, set, migrated, published or sent to a provider. All state below was read on 2026-12-18 between 20:37 and 20:40 UTC.

## Inspected state

| Item | Finding |
| --- | --- |
| Synced source | HEAD `73ab003c21dacd3ad6240b39f6aa7fbbc58c7b7d`, clean tree; contains GitHub main `60714c27f28fc40aef67a546254e63dc8bf3fdb6` (PR #352) |
| Saved settings (names only) | 24. Present: `ANTHROPIC_API_KEY`, `HOMEPAGE_AI_ROLLOUT_MODE`, `HOMEPAGE_AI_PILOT_USER_IDS`, `DEEPSEEK_API_KEY` |
| `HOMEPAGE_AI_PILOT_USER_IDS` | Present and nonempty (value not read out) |
| `HOMEPAGE_AI_ROLLOUT_MODE` | Present and nonempty (set to `pilot` on Dec 17; value not re-read) |
| Not set | `HOMEPAGE_AI_ENABLED`, `AI_ROUTER_ENABLED`, `AI_ROUTER_PRIVATE_CHAT_ENABLED`, `AI_ROUTER_FREE_PROVIDER`, `AI_ROUTER_FAST_MODEL`, `AI_ROUTER_STANDARD_MODEL`, `AI_ROUTER_DEEP_MODEL`, `AI_ROUTER_PRICING_JSON` |
| Function config | `homepage-intelligence` `verify_jwt = true`; `chat` `verify_jwt = false` (unchanged) |
| Last deployment | Both functions deployed 2026-12-18 00:25 UTC from main `a8eea2f8`. Since then, the only changes under the functions folder are two test files, neither part of either function |
| Budget | Drizzle ledger 99, last hash `9e05e561…d335f`; table and reservation function exist; 0 budget rows |
| Pilot account | Plan `pro`, role `admin` |
| Public client flag | `HOMEPAGE_AI_ENABLED` constant in `AiAnswerPanel.tsx` is `false` |
| Scheduled jobs | 36 |

Not verifiable from here: the live function bundle cannot be read back, platform version IDs are not exposed, and no gateway request was sent in this pass.

## Three findings that change the action list

1. **`AI_ROUTER_ENABLED=1` is not homepage-only.** The `chat` function reads the same switch. Once it is on, every chat request, anonymous and signed-in, moves from the current models (`claude-haiku-4-5-20251001`, `claude-sonnet-4-6`, `claude-opus-4-8`) to the three `5-5` models. That is a public change to the existing chat, not a private pilot change. Current main has no homepage-only model setting.
2. **Opus is not reachable in this pilot.** The homepage function decides the tier from the account plan, not the role. The pilot account is `pro`, so a "deep" request is answered with the standard model. Testing `claude-opus-5-5` on the homepage would need an `unlimited` or `admin` plan, which is a data change outside this scope.
3. **Spending protection is still unconfirmed.** The runbook requires an independent Anthropic spending alert or limit before the main switch. Funding the account is not that. The request caps (100 per day overall, 20 per day and 3 per minute for this account) are not a money limit.

## Decision needed before execution

- **Option A, as proposed:** set the five router settings and accept that public chat moves to the `5-5` models at the same moment.
- **Option B, narrowest:** set only `HOMEPAGE_AI_ENABLED=1`. The homepage pilot runs on the current models, and chat is untouched. The `5-5` models wait for a later, separately approved step.

The steps below follow Option A. For Option B, skip steps 3, 4 and 5 and expect the current model names in step 8.

## Redeployment

Neither function needs redeploying. The deployed source for both matches current main in every file they use, and new settings are read at request time. Step 5 and step 7 confirm this in practice; if a setting is not picked up, stop and report rather than redeploy without approval.

## Exact action list

1. Owner confirms in the Anthropic Console that a spending limit or alert is active, and states it in the authorization. Without it, stop before step 6.
2. Re-read the baseline: HEAD and main, 24 setting names, ledger 99 and hash, 0 budget rows, 36 jobs, config. Stop on any difference.
3. Set `AI_ROUTER_FREE_PROVIDER=anthropic`, `AI_ROUTER_FAST_MODEL=claude-haiku-5-5`, `AI_ROUTER_STANDARD_MODEL=claude-sonnet-5-5`, `AI_ROUTER_DEEP_MODEL=claude-opus-5-5`. These have no effect while the router switch is off.
4. Set `AI_ROUTER_ENABLED=1`. Leave `AI_ROUTER_PRIVATE_CHAT_ENABLED` unset. From here public chat uses the `5-5` models.
5. Watch `chat` logs for the next real request and confirm a usage record naming a `5-5` model with no rise in errors. No test chat request is sent unless separately approved.
6. Set `HOMEPAGE_AI_ENABLED=1`, last.
7. Gate checks with no provider call: no Authorization → 401; invalid bearer → 401; public key as bearer → 401 `SIGNUP_PROMPT`. Budget rows still 0.
8. Run the acceptance sequence below.
9. Record evidence in `docs/release/`, the handoff and the changelog, including the Dec 17 pilot configuration and Dec 18 deployments that are not yet recorded, and commit.

Unchanged throughout: `HOMEPAGE_AI_ROLLOUT_MODE`, `HOMEPAGE_AI_PILOT_USER_IDS`, the client flag, both function deployments, migrations, scheduled jobs, SEC state, billing.

## Bounded authenticated acceptance sequence

Requests come only from the owner's own signed-in session on stocksist.com; no token is generated, copied into chat or impersonated. Because the client flag stays off, the owner pastes a short console snippet, supplied at execution, and reports back only status, tier, source count and whether `[S#]` citations appear.

Maximum 5 provider requests, at least 30 seconds apart, stop on the first unexpected result.

| # | Request | Expected | Provider call |
| --- | --- | --- | --- |
| 1 | Malformed body (unknown model value) | 400 `INVALID_REQUEST` | No |
| 2 | Fast, general market question, English | 200, tier `fast`, sources listed, citations present | Yes |
| 3 | Standard, one ticker as context | 200, tier `standard`, no links in the answer text | Yes |
| 4 | Deep requested | 200, tier returned as `standard` (plan check holds) | Yes |
| 5 | Spanish follow-up with the earlier exchange as history | 200, Spanish answer, follow-up suggestions | Yes |
| 6 | Ticker with no stored evidence | 200, answer states evidence is missing | Yes |
| 7 | Optional: a second genuine account not on the list | 403 `GATED` | No |

Afterwards, read-only: the budget table shows exactly the accepted request count for the pilot account and 0 deep; function logs show one usage record per answer naming `claude-haiku-5-5` or `claude-sonnet-5-5`, with no question text, token or key logged.

Not covered: free and unlimited plan behaviour, the daily-limit and per-minute refusals, and Opus, since each needs another account or more requests than this bound.

## Rollback

1. Remove `HOMEPAGE_AI_ENABLED` (or set `0`). The homepage function returns 503 `GATED` again; confirm with the public-key request.
2. Remove `AI_ROUTER_ENABLED` (or set `0`). Chat and homepage return to the current models at once; the four model settings become inert and can be removed afterwards.
3. No redeploy, no migration rollback. Leave the budget table, its rows, the pilot mode and the pilot list in place for review.
4. Either switch can be removed alone: step 1 stops homepage spending, step 2 only reverts models.

## Technical details

- Gate order in `homepage-intelligence/index.ts`: main switch and rollout mode → bearer present → body parse → Supabase Auth user → pilot list → profile plan → budget reservation → evidence → provider. Every refusal before the reservation is free of provider calls and budget writes.
- `resolveAiRoute` uses the configured model IDs only when `AI_ROUTER_ENABLED` is `1`; otherwise it uses the constants in `_shared/ai-model-ids.ts`.
- In `chat`, anonymous requests are routed as a paid fast tier, so they take `AI_ROUTER_FAST_MODEL`. With `AI_ROUTER_PRIVATE_CHAT_ENABLED` unset, the free-provider setting is forced to `anthropic`, so `AI_ROUTER_FREE_PROVIDER=anthropic` is redundant but harmless.
- The Pro daily Opus count in chat is keyed on the model name, so it restarts from zero on the day the model name changes.
- All three `5-5` model IDs returned HTTP 200 with the saved key in the Dec 18 15:47 UTC synthetic benchmark.
- `AI_ROUTER_PRICING_JSON` is unset, so usage records carry token counts but no cost estimate.
