# FINAL-07 — Temporary RPC EXECUTE exposure (incident record)

**Status:** Contained per Lovable ledger **89**; canonical source remediation in FINAL-07.1.  
**Recorded:** 2026-12-05

## Summary

During FINAL-07 SQL apply (ledgers **86–88**), Lovable Cloud granted **EXECUTE** on new functions directly to **`anon`** and **`authenticated`**. Artifact `REVOKE … FROM PUBLIC` did not remove those grants.

## Confirmed facts

| Item | Detail |
| --- | --- |
| Window | ~3 minutes (SQL B), ~2 minutes (SQL C), &lt;1 minute (SQL A) after each apply |
| Containment | Ledger **89** corrective revokes (production); see `final-07-lovable-cloud-deployment-report.md` |
| Affected RPCs | Seven FINAL-07 functions (stale profile list, newsletter claim/list, four Penny mutators/list) |
| Sensitive read path | `newsletter_list_dispatch_candidates_v1` could expose subscriber emails |
| Subscriber records potentially exposed | **7** (count only — **no emails in Git/logs**) |
| Data mutation observed | **None** reported post-containment |

## Unverified

- Whether any **unauthorized** caller invoked the RPCs during the window
- Whether subscriber email contents were **read or extracted** by a third party

Do **not** claim “no breach” from absence of data modification alone.

## Evidence required to investigate access

Owner/Lovable Cloud (read-only), time-bounded **2026-12-05 ~23:01–23:06 UTC**:

1. Supabase API / PostgREST request logs for the seven function names (anon key traffic).
2. Database `pg_stat_statements` or platform RPC audit (if enabled) for the same window.
3. Edge/newsletter/account function logs — should show **no** authorized FINAL-07 dispatch/delete traffic (flags off).

Do not export subscriber emails into tickets, chat, or repository artifacts.

## Source follow-up

- Canonical Supabase migration `20261205231500_final07_revoke_default_execute_new_rpcs_v1.sql` (ledger **89** mirror).
- Authoring safeguard: `docs/release/rpc-restricted-function-grant-authoring-v1.md`.