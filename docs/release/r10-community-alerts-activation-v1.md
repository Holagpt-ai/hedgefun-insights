# R10 Community waitlist & price-alert atomic evaluation — activation order

**Scope:** migration `20261212153000_r10_price_alert_atomic_evaluation_v1.sql`, Edge `evaluate-user-price-alerts`, `community-waitlist-enroll`, `community-waitlist-withdraw`. **No production apply from Cursor.**

## Preconditions (read-only)

1. Run `SELECT public.check_user_price_alert_triggers_unique_index_v1();` in production via Lovable. If `ok` is false, resolve duplicate crossing groups before creating `user_price_alert_triggers_crossing_uidx`.
2. Confirm SQL ledger remains at owner-approved count (92) until this migration is explicitly scheduled.

## Community waitlist (frontend flag)

Default SPA build keeps `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED` unset/false — dashboard shows an honest “not open yet” state and does not call Edge.

**Activate Community enrollment (Lovable + Vercel):**

1. Apply migration `20261212153000` (creates `community_waitlist_enrollments`, enroll/withdraw RPCs).
2. Deploy Edge functions `community-waitlist-enroll` and `community-waitlist-withdraw`.
3. Set Vercel env `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED=true` and redeploy frontend (GitHub `main` → Vercel only; do not publish via Lovable frontend).
4. Smoke: authenticated dashboard Community page enrolls account email only; malformed `200` without `ok:true` does not show success.

**Rollback:** Set `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED=false` and redeploy SPA. Migration rollback is not automatic; enrollments remain in `community_waitlist_enrollments` (withdraw RPC still usable when Edge deployed).

## Price alerts atomic evaluator

Production evaluator behavior changes only after migration **and** Edge deploy.

**Activate (Lovable):**

1. Apply migration `20261212153000` (RPC, ACL hardening, partial JSON patch helpers, trigger unique index if preflight passes).
2. Deploy Edge `evaluate-user-price-alerts` (uses RPC, batched quote fetch, `newly_triggered` counter).
3. Smoke: manual evaluate updates `last_evaluated_at` without wiping trusted fields on bad quotes; duplicate crossing returns `trigger_outcome=duplicate` without incrementing triggered count.

**Rollback:**

- Redeploy previous Edge `evaluate-user-price-alerts` **only if** it remains compatible with post-migration ACLs (authenticated trigger INSERT remains revoked; protected columns still guarded). Do **not** revert ACL protections as a shortcut.
- Removing RPC without reverting migration is unsupported.

## Verification before merge (git / CI)

- `npm run test:price-alert-r10-pg`
- Affected Vitest + Deno tests, `npm run typecheck`, `npm run build`