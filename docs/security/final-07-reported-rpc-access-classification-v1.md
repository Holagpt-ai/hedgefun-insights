# FINAL-07 — Reported older RPC access (bounded classification)

**Source:** `docs/release/final-07-lovable-cloud-deployment-report.md` § SQL corrective follow-up.  
**Method:** Git migration grant/revoke contracts only — **no** production catalog query or live RPC probes from Cursor.

## Specifically named in Lovable report

| Function | Source contract | Classification | Action in FINAL-07.1 |
| --- | --- | --- | --- |
| `behavior_profile_list_candidates_v1(uuid, integer)` | `REVOKE FROM PUBLIC`; `GRANT service_role` only (`20260922180000`) | **Service-role-only bridge RPC**; visitor/anonymous EXECUTE in production is **unauthorized** if present | Additive migration `20261205231600_*` + apply when owner authorizes |
| “17 older SECURITY DEFINER visitor-executable functions” | Not enumerated by platform | **UNVERIFIED inventory** — likely mix of intentional public reads and legacy `PUBLIC`-only revokes | No bulk revoke in this batch |

## Intentionally public (examples in git)

| Function | Roles granted in source | Purpose |
| --- | --- | --- |
| `public_catalyst_calendar_range_v1` | `anon`, `authenticated` | Public catalyst calendar read |

## Authenticated-only reads (examples)

| Function | Roles | Purpose |
| --- | --- | --- |
| `late_session_handoff_list_active_v1(date)` | `authenticated`, `service_role` | AM Inbox handoffs |
| `get_ops_scanner_diagnostics_v1(integer)` | `authenticated` | Ops diagnostics |
| `penny_continuation_handoff_list_active_v1(date, jsonb)` | `authenticated`, `service_role` (after 89) | Penny inbox badges |

## Service-role-only pattern (representative)

Hundreds of staging, SEC, historical, and screener RPCs: explicit `GRANT … TO service_role` with `REVOKE FROM PUBLIC` **without** naming `anon`/`authenticated`. **Effective production ACL may still allow visitors** until explicitly revoked — same Lovable default-privilege class as FINAL-07.

## Deferred (not in FINAL-07.1 scope)

- Full inventory of the reported **17** functions (requires Lovable/pg_catalog export).
- Production `REVOKE` for each legacy RPC without per-function product review.
- Changes to intentionally public calendar RPCs.