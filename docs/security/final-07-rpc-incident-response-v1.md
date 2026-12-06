# FINAL-07 — RPC EXECUTE exposure (incident record)

**Status:** Contained in production; investigations **OPEN**.  
**Updated:** 2026-12-06 (FINAL-07.4)

## Track A — newsletter / FINAL-07 seven RPCs (ledger 89)

During FINAL-07 SQL apply (ledgers **86–88**), Lovable Cloud granted **EXECUTE** on new functions directly to **`anon`** and **`authenticated`**. `REVOKE … FROM PUBLIC` did not remove those grants.

| Item | Detail |
| --- | --- |
| Window | ~1–3 minutes per apply (Dec 5, 2026 ~23:01–23:06 UTC) |
| Containment | Ledger **89** |
| Sensitive read | `newsletter_list_dispatch_candidates_v1` |
| Subscriber records potentially exposed | **7** (count only — no emails in Git) |
| Incident-window logs | **Unavailable** through Lovable (FINAL-07.3) |
| Unauthorized access / extraction | **UNVERIFIED** |

## Track B — legacy internal RPCs (ledger 91)

| Item | Detail |
| --- | --- |
| Functions | Twelve internal RPCs (five write-capable) |
| Containment | Ledger **91** (Dec 6, 2026) |
| Prior exposure | Visitor/signed-in EXECUTE reportedly since **Sept 2026** creation |
| Unauthorized invocation / mutation | **UNINVESTIGATED** |

See `docs/security/final-07-legacy-rpc-data-integrity-investigation-v1.md`.

## Do not claim

- “No breach” from absent data modification alone.
- “No unauthorized access” when logs are unavailable.

## Source containment (canonical on `main`)

| Ledger | Migration |
| --- | --- |
| 89 | `20261205231500_final07_revoke_default_execute_new_rpcs_v1.sql` |
| 90 | `20261205231600_behavior_profile_list_candidates_execute_hardening_v1.sql` |
| 91 | `20261206003500_final073_legacy_rpc_execute_containment_v1.sql` |

**Production already applied** — do not replay for effect.

## Authoring safeguard

`docs/release/rpc-restricted-function-grant-authoring-v1.md`