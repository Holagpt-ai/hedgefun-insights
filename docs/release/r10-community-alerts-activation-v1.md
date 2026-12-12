# R10 Community waitlist & price-alert atomic evaluation — activation order

**Scope:** migration `20261212153000_r10_price_alert_atomic_evaluation_v1.sql`, Edge `evaluate-user-price-alerts`, `community-waitlist-enroll`, `community-waitlist-withdraw`, **`account-delete`** (community privacy cleanup). **No production apply from Cursor.**

## Preconditions (read-only)

1. Run standalone SQL [`r10-price-alert-triggers-preflight.sql`](./r10-price-alert-triggers-preflight.sql) in production via Lovable. `duplicate_groups` must be **0** before applying the migration that creates `user_price_alert_triggers_crossing_uidx`. (Do not call `check_user_price_alert_triggers_unique_index_v1()` until after the migration exists.)
2. Confirm SQL ledger remains at owner-approved count (**92**) until this migration is explicitly scheduled.

## Community waitlist (frontend flag)

Default SPA build keeps `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED` unset/false — dashboard shows an honest “not open yet” state and does not call Edge.

**Do not enable Community enrollment** until migration, privacy RPCs, and **`account-delete`** deploy are all scheduled together.

**Activate Community enrollment (Lovable + Vercel):**

1. Apply migration `20261212153000` (`community_waitlist_enrollments`, enroll/withdraw/`withdraw_all_for_user` RPCs).
2. Deploy Edge functions `community-waitlist-enroll`, `community-waitlist-withdraw`, and **`account-delete`** (uses `community_waitlist_withdraw_all_for_user_v1` — mandatory before auth user removal).
3. Set Vercel env `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED=true` and redeploy frontend (GitHub `main` → Vercel only; do not publish via Lovable frontend).
4. Smoke: authenticated dashboard enrolls **account email** only; malformed `200` without `ok:true` does not show success; account deletion withdraws all active Community enrollments for the user (including prior emails on `user_id`).

**Rollback:** Set `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED=false` and redeploy SPA. Migration rollback is not automatic; withdraw RPCs remain usable when Edge is deployed.

## Price alerts atomic evaluator

Production evaluator behavior changes only after migration **and** Edge deploy.

**Activate (Lovable):**

1. Apply migration `20261212153000` (RPC with required `p_expected_updated_at`, ACL hardening, partial JSON patch helpers, unique index if preflight passes).
2. Deploy Edge `evaluate-user-price-alerts` (batched quotes with fair symbol rotation, `PRICE_ALERT_MAX_SYMBOL_QUOTES` cap, deferred alerts not persisted as evaluated).
3. Smoke: manual evaluate passes each alert’s current `updated_at`; bad quotes do not wipe trusted fields; duplicate crossing returns `trigger_outcome=duplicate` without advancing observation state.

**Rollback:**

- Redeploy previous Edge `evaluate-user-price-alerts` **only if** compatible with post-migration ACLs. Do **not** revert ACL protections as a shortcut.
- Removing RPC without reverting migration is unsupported.

## Verification before merge (git / CI)

- `npm run test:price-alert-r10-pg`
- Affected Vitest (`evaluation-budget`, `usePriceAlerts`, community waitlist) + Deno `evaluate_test.ts`
- `npm run typecheck`, `npm run build`