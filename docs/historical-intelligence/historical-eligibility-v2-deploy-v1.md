# Historical eligibility V2 — deployment sequence

**Migration:** `supabase/migrations/20261201210000_historical_target_session_eligibility_v2.sql`  
**Bridge:** deploy `radar-worker-bridge` with action `historical_rollout_symbols_completed_at_target`.  
**Worker/Fly:** deploy historical backfill image built from merged git SHA (uses `loadSymbolsCompletedAtTarget` via persistence).

## Operational posture (preserve until separate owner authorization)

- Fly historical app: **0** machines.
- Campaign **halted** (`incomplete_terminal_evidence`); **pending run #19** unreconciled.
- Preflight **on**; recurring scheduler **off**.
- **No** catch-up write campaign as part of this activation.

## Order

1. Apply migration on production (**Lovable Cloud** / service-role path only).
2. Deploy Edge **`radar-worker-bridge`** (new RPC action + filtered list ordering fix).
3. Deploy Fly **`stocksist-historical-backfill-job`** worker image from same git SHA (no SQL in image required beyond migration).

## Production activation — function privileges (read-only)

After migration apply, run as **service_role** or Lovable SQL inspector:

```sql
SELECT has_function_privilege(
  'anon',
  'public.historical_rollout_symbols_completed_at_target(date, integer, integer)',
  'EXECUTE'
) AS anon_exec;

SELECT has_function_privilege(
  'authenticated',
  'public.historical_rollout_symbols_completed_at_target(date, integer, integer)',
  'EXECUTE'
) AS authenticated_exec;

SELECT has_function_privilege(
  'service_role',
  'public.historical_rollout_symbols_completed_at_target(date, integer, integer)',
  'EXECUTE'
) AS service_role_exec;
```

**PASS:** `anon_exec = false`, `authenticated_exec = false`, `service_role_exec = true`.

Optional regression (pgtap): `supabase/tests/database/historical_target_session_eligibility_acl_v1.test.sql`.

## Acceptance — bounded read-only RPC comparison (no write campaign)

**Do not** start a historical write execution to validate eligibility.

1. Set `p_target_session = '2026-11-25'` (campaign target session).
2. Page through **`historical_rollout_symbols_completed_at_target`** with `p_limit = 5000` until `p_offset` exhausts rows (or bridge action with `page_limit` / `page_offset`).
3. Record **`count(*)`** of distinct `symbol` values returned.
4. Compare against the **production baseline completed-symbol count: 986** for **2026-11-25**, allowing **exact match** or documented delta from **intervening durable writes** since the baseline snapshot.
5. Optional sanity: spot-check a sample of symbols appear in both the new RPC and (if feasible within timeout) legacy `historical_rollout_symbols_current_through(date_from, '2026-11-25')` filtered to `latest_session >= '2026-11-25'` — **do not** require full legacy aggregate in acceptance (8s statement timeout risk).

**FAIL closed** if pagination is incomplete, row shape is malformed, or `latest_session` ≠ target on any row.

## Rollback

- Worker/bridge can remain on prior revision; legacy RPC `historical_rollout_symbols_current_through` is unchanged.
- Removing the new RPC is safe only when no worker revision calls `loadSymbolsCompletedAtTarget`.