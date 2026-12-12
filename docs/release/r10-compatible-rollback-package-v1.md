# R10 compatible rollback package (post-migration)

**Context:** PR #328 merged on `main`. Production ledger **92**; migration `20261212153000` **unapplied** at Dec 12, 2026 preflight. **Do not** redeploy pre-R10 `evaluate-user-price-alerts` or pre-R10 `account-delete` after R10 activation.

## Approved production sources (GitHub `main`)

| Deployable | Path | Purpose |
| --- | --- | --- |
| Price-alert evaluator (normal) | `supabase/functions/evaluate-user-price-alerts/index.ts` | Atomic RPC, revision required, bounded quotes, deferred handling |
| Price-alert evaluator (fail-closed) | `supabase/functions/evaluate-user-price-alerts-failclosed/index.ts` | **No DB writes**; HTTP 503; use if RPC/Edge partially unavailable |
| Community enroll | `supabase/functions/community-waitlist-enroll/index.ts` | Auth + account email |
| Community withdraw | `supabase/functions/community-waitlist-withdraw/index.ts` | Acknowledged withdrawal |
| Account delete | `supabase/functions/account-delete/index.ts` | **Requires** `community_waitlist_withdraw_all_for_user_v1` before `auth.admin.deleteUser` |

Pin to the git SHA authorized for Lovable Edge deploy (e.g. post preflight-fix merge).

## Price-alert evaluator rollback

**After migration applied:**

1. **Preferred:** Keep `evaluate-user-price-alerts` at the R10 `main` implementation (RPC + revision + idempotency). No downgrade to pre-R10 evaluator.
2. **If evaluation cannot run safely** (RPC deploy mismatch, provider outage with risk of bad writes): route traffic to **`evaluate-user-price-alerts-failclosed`** (same function name slot in Lovable — replace bundle source only). UI shows failed/partial completion; **no** alert observation mutation.
3. **Do not** disable ACLs, re-grant anon/authenticated EXECUTE on `apply_user_price_alert_evaluation_v1`, or bypass revision checks as a rollback shortcut.

**Before migration applied:**

- Leave production evaluator unchanged until coordinated activation (see activation runbook).

## Account deletion rollback

- **Never** deploy an `account-delete` build that omits `community_waitlist_withdraw_all_for_user_v1`.
- Newsletter anonymization and deletion audit records remain mandatory (current `main` behavior).

## Community

- Keep `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED` **unset/false** until migration + Edge + `account-delete` deploy complete.
- Rollback = disable flag only; do not drop `community_waitlist_enrollments` or delete consent rows.

## Verification

- `npm run test:price-alert-r10-pg` (includes production-default EXECUTE regression)
- Deno: `evaluate_test.ts`; manual review of fail-closed handler (no Supabase client)