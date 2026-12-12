# R10 Community waitlist & price-alert atomic evaluation — activation order

**Scope:** migration `20261212153000_r10_price_alert_atomic_evaluation_v1.sql`, Edge `evaluate-user-price-alerts`, `community-waitlist-enroll`, `community-waitlist-withdraw`, **`account-delete`**, optional fail-closed evaluator fallback. **No production apply from Cursor.**

**Rollback package:** [`r10-compatible-rollback-package-v1.md`](./r10-compatible-rollback-package-v1.md)

## Preflight blocker (Dec 12, 2026 — confirmed)

Lovable read-only preflight returned **BLOCKED** before first apply:

- Historical duplicate crossing groups: **0** (standalone SQL still valid as point-in-time evidence).
- Production **default function privileges** grant **EXECUTE directly to `anon` and `authenticated`** on new `public` functions.
- Original R10 migration revoked only **`PUBLIC`** on `apply_user_price_alert_evaluation_v1` and `check_user_price_alert_triggers_unique_index_v1`, leaving direct role EXECUTE grants.

**Correction (preflight-fix PR):** migration explicitly `REVOKE ALL` from `PUBLIC`, `anon`, and `authenticated` on privileged RPCs and internal patch helpers; `GRANT EXECUTE` to `service_role` only. Verified in `npm run test:price-alert-r10-pg` with `ALTER DEFAULT PRIVILEGES` simulation.

## Preconditions (read-only)

1. Re-run [`r10-price-alert-triggers-preflight.sql`](./r10-price-alert-triggers-preflight.sql) immediately before authorized apply (`duplicate_groups` = **0**).
2. Confirm SQL ledger remains **92** until this migration is explicitly scheduled.
3. Merge preflight ACL correction on `main` before Lovable apply.

## Post-migration privilege gate (mandatory)

Run [`r10-post-migration-privilege-check.sql`](./r10-post-migration-privilege-check.sql) in Lovable. **Stop** Edge rollout if:

- `anon_execute_apply` or `authenticated_execute_apply` is true, or
- `service_role_execute_apply` is false, or
- Community enroll EXECUTE is true for `authenticated` / `anon`.

## Community waitlist (frontend flag)

Default: `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED` unset/false.

**Do not enable** until migration + enroll/withdraw Edge + **`account-delete`** (withdraw-all RPC) deploy together.

**Activate (Lovable + Vercel):**

1. Apply migration `20261212153000`.
2. Post-migration privilege check (above) **PASS**.
3. Deploy Edge: `community-waitlist-enroll`, `community-waitlist-withdraw`, **`account-delete`**.
4. Optional: deploy normal `evaluate-user-price-alerts` (same release train or later).
5. Set `VITE_COMMUNITY_WAITLIST_BACKEND_ENABLED=true` on Vercel; redeploy SPA (GitHub → Vercel only).

**Stop conditions:** privilege check fails; `account-delete` deploy skipped; frontend flag enabled before Edge/RPC ready.

## Price alerts atomic evaluator

1. Post-migration privilege check **PASS**.
2. Deploy `evaluate-user-price-alerts` (R10 `main` source).
3. Smoke: revision required; bad quotes preserve trusted fields; duplicate → `trigger_outcome=duplicate`.

### If Edge deploy fails after migration

- **Do not** redeploy pre-R10 evaluator.
- Deploy **`evaluate-user-price-alerts-failclosed`** to the evaluator slot (503, no DB mutation) until normal evaluator is healthy.
- See rollback package.

## Deployment sequence (summary)

| Step | Action | Gate |
| --- | --- | --- |
| 1 | Duplicate preflight SQL | `duplicate_groups` = 0 |
| 2 | Apply migration `20261212153000` | Ledger → 93 |
| 3 | Post-migration privilege SQL | anon/auth EXECUTE false on privileged RPCs |
| 4 | Deploy `account-delete` + community Edge (if enabling Community) | withdraw-all RPC present |
| 5 | Deploy `evaluate-user-price-alerts` | RPC reachable |
| 6 | Vercel Community flag (optional) | Steps 3–4 complete |

## Verification (git / CI)

- `npm run test:price-alert-r10-pg`
- Vitest: `evaluation-budget`, `rollback-contract`, hooks/community
- Deno `evaluate_test.ts`
- `npm run typecheck`, `npm run build`