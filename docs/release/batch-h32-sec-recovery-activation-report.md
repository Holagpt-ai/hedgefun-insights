# STOCKSIST — H.3.2 Final SEC Recovery Activation Report

**Executed:** December 4, 2026, 16:40–16:45 UTC (Lovable Cloud)
**Verdict: PARTIAL** — the three H.3.1 blockers are corrected and verified live; recovery stopped at **1 of 39** on a new, repeatable error in the duplicate check.

## 1. Editor SHA and deployed Edge version
- Editor HEAD `93720476` = integration `31219a61` + one platform-generated commit (`previewAuthStorage.ts` only). Canonical main `13b985f7` is an ancestor. `supabase/` differs from main only in one undeployed test file (`sync-screener-data/handler_test.ts`).
- Deployed ONLY `recover-sec-edgar-gap`: **v3 → v5**, submitted source SHA-256 `2426c8695428fc108e52a74607bdd559ca57dad3a53cca1ec6ebacb6dd0f1faf`.
- Not redeployed: `sync-sec-edgar-filings`. Main `13b985f7` also touches its `index.ts` (the column list moved into a shared constant with identical text), so its behaviour is unchanged.
- Platform side effect, as in H.3.1: `market-data` 811 → 812 and `radar-worker-bridge` 321 → 322 changed version number at the same moment. I did not deploy them and their source is unchanged.

## 2. Checkpoint validation — PASS
Read-only status: HTTP 200, `checkpoint_status: valid`, **revision 15, 82 anchors**. (H.3.1 defect 1 corrected.)

## 3. October 26 normalization — PASS
- Zero-write preview: 3,545 index entries, 1,110 relevant forms, **351 validated rows**, 224 new, **127 already stored**. Nothing persisted. (H.3.1 defect 2 corrected.)
- Write: **224 inserted**, 127 deduplicated, `anchors_missing: []`.
- Stored rows checked: 224 distinct keys, all `sec_edgar` / `provider_reported`, every row has a symbol and an sec.gov link. 223 carry filing date Oct 26; one (NAUT 424B5) carries Sep 18, which is the date the SEC index itself lists for it.
- Idempotency: a repeat preview reports 0 new, 351 existing.

## 4. Completed partitions — 1 of 39
| Date | Preview | Write |
| --- | --- | --- |
| 2026-10-26 | 200 validated | 200 completed, 224 inserted |
| 2026-10-27 | **500 `DATABASE_ERROR`** (twice) | not attempted |
| 2026-10-28 | **500 `DATABASE_ERROR`** (once, diagnostic) | not attempted |

Stopped per the stop rule. No write was attempted after October 26. Weekend and holiday dates were not reached, so the calendar-closure correction (H.3.1 defect 3) is deployed but not exercised in production.

## 5. Filings inserted and deduplicated
- Inserted: **224** (catalyst events 90,633 → 90,857).
- Deduplicated: **127**.

## 6. Checkpoint reconciliation — NOT ATTEMPTED
Requires all 39 partitions. Revision stays **15** with 82 anchors.

## 7. Ordinary ingestion dry_run — NOT ATTEMPTED
It depends on reconciliation, and running it against the unreconciled checkpoint would only repeat the known gap result. Resume RPC not called.

## 8. Genuine remaining blocker
**The duplicate check fails on any day with roughly 500 or more matched filings.**
- `recover-sec-edgar-gap/store.ts` → `findExistingDedupeKeys` looks up 500 keys per request. That makes a request address of about 16,600 characters (Oct 27) and 17,800 (Oct 28). October 26 had only 351 keys (about 12,500 characters) and passed.
- Backend request logs show each oversized lookup sent four times in a row with 1s/2s/4s spacing, then the function returns `DATABASE_ERROR`. The database itself answered each one normally and logged no error.
- Most likely cause (not directly confirmed, the function logs no detail): the reply to a lookup that long is rejected between the database and the function. Lookups sent from outside with the same length reach the database, so the request itself is not what is rejected.
- Fail-closed held: both failures happened before any write.
- **Needed from source:** reduce the lookup batch in `findExistingDedupeKeys` (for example 200 keys, comfortably below the October 26 size that works), then redeploy `recover-sec-edgar-gap` and continue from October 27. `accessionKeysInFilingDateRange` should be reviewed at the same time: it reads the whole window in one request and may be cut off at the default row limit during reconciliation.

## Preserved state (verified)
- SQL ledger 85 entries, max id 85. No SQL, no migration.
- Float observations: 42.
- SEC ingestion paused (`true`), consecutive failures 4, last success Oct 26 unchanged.
- Recovery state: `running`, `unreconciled`, next partition 2026-10-27, lease released, no last error.
- Job 52 (`*/30 * * * *`) and job 53 (`5 * * * *`) active with unchanged commands; 35 jobs total.
- No secrets changed, no frontend publish, no Fly action, no run #20, campaign untouched.
