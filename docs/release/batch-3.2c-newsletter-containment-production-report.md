# Batch 3.2C — production newsletter security containment (ISS-066)

**Date:** 2026-12-08 · **Executed by:** Lovable Cloud · **Verdict:** PASS

## 1. Source and parity
- Approved main `07244f4d810c4b174d0d8a5a54b8f4b7862d2b02` (PR #317) is an ancestor of editor HEAD `64a625c7`; forward-sync commit `fe28f9d4` was already present (no sync run in this batch).
- Editor differs from main only in platform-managed `src/integrations/supabase/previewAuthStorage.ts` / `types.ts`, Lovable execution records, and `sync-screener-data/handler_test.ts`. `supabase/migrations/` is identical.
- Migration `supabase/migrations/20261208163000_batch32c_newsletter_subscribers_insert_containment_v1.sql`: Git blob `401c1fe3686fb725daa1f893564797e6ae86845e` at both HEAD and main (matches approval); 583 bytes; SHA-256 `a86989528a773270c7e60a1e07c41705dc67d22663e94d74e8dfb80e84f33318`.

## 2. Execution
- Applied once, unedited, as a single isolated migration (`drizzle/migrations/0090_…`, byte-identical to the canonical file). No chain replay; the tool reported its standing list of earlier skipped journal entries and ran none of them.
- Ledger **91 → 92**; entry 92 hash `a86989528a77…84f33318` (equals file SHA-256); entry 91 unchanged (`2a9519dd…d0d488`).

## 3. Verification (read-only catalog; no test rows, no emails)
| Check | Result |
|---|---|
| `Allow anonymous insert` on `newsletter_subscribers` | removed |
| anon INSERT / authenticated INSERT (table) | denied / denied |
| Column-level INSERT for anon / authenticated | 0 columns / 0 columns |
| PUBLIC entry in table ACL | none |
| service_role INSERT, UPDATE, SELECT, DELETE | all permitted |
| `Admins can read newsletter subscribers` (SELECT, authenticated, `has_role(auth.uid(),'admin')`) | preserved; RLS on |
| Visitor read | no visitor SELECT rule; unchanged |
| TRUNCATE for anon / authenticated | denied / denied |
| `affiliate_applications`, `contact_submissions` rules | unchanged (insert `true` + admin read each) |
| Other seven assessed rules | unchanged |
| `newsletter_list_dispatch_candidates_v1`, `newsletter_try_claim_delivery_v1` | anon denied, authenticated denied, service_role allowed |
| Subscribers | 7 rows, 0 consent_at, 0 consent_version, 3 unsubscribed; row fingerprint `2d281375…` identical before/after |
| Editions / delivery recipients | 0 / 0 |
| Scheduled jobs | 35, fingerprint `15e19a7f…` identical |
| Secrets | same 18 names; none of the ten activation gates present |

Note: anon and authenticated still hold table-level SELECT/UPDATE/DELETE grants (out of approved scope). With RLS on and no matching rule they affect zero rows; this was established from rules and grants, not by attempting writes.

## 4. Signup support
`newsletter-welcome` and `newsletter-manage` build their database client from the service key (source read); service_role retains full DML. Not exercised live — no test subscription was created, per instruction.

## 5. Not done
No Edge deploy, publish, secret change, consent backfill, delivery activation, Fix All, or other migration.

## 6. ISS-066 disposition
**Contained in production** at ledger 92.
