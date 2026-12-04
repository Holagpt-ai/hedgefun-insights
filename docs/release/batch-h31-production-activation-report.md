# STOCKSIST — H.3.1 Production Activation Report

**Executed:** December 4, 2026, 14:20–14:46 UTC (Lovable Cloud)
**Verdict: PARTIAL** — float correction live and verified; SEC recovery BLOCKED at 0 of 39 by three source defects.

## 1. Editor SHA and source parity
- Editor HEAD at start: `02828a02` = integration `2eb16a5c` + one platform-generated commit (`previewAuthStorage.ts` only).
- Canonical main `d9f75d2d` is an ancestor. `supabase/` differs from main only in one undeployed test file (`sync-screener-data/handler_test.ts`).
- Activation record `54e507e3` preserved in history.

## 2. SQL ledger entry
- Applied only `20261204210000_screener_float_shares_insert_fix_v1.sql`, once, at 14:22:03 UTC. **Ledger 84 → 85** (entry id 85). Ledger 76–84 not replayed.
- Live body MD5 `c43003d10043495216279080b2f2007c` equals the approved file's function body (pre-migration: `ddb54d6c…9aaa`). The only change is the float line in the INSERT (`NULL` → validated `float_shares`).
- SECURITY DEFINER, empty search path. Execute: service role yes; visitor no; signed-in no; PUBLIC no.
- Deviation: recorded ledger file differs from the approved file in the first comment line only (non-UTF-8 dash sent as a normal dash, as with ledger 81) and has no trailing newline; recorded hash `4b3ea641…e1aa` vs approved file `a7169f51…94c7`. Executable SQL identical.
- Rollback evidence: `/mnt/documents/batch-h31-rollback/pre-h31-replace_screener_results_generation_v1-definition.txt`.

## 3. SEC recovery Edge version
- Deployed only `recover-sec-edgar-gap`, ~14:22:35 UTC. Version **1 → 3**. Submitted source SHA-256 `4be8adfe9566662cf34f6154b30371218558190b98e91e3339f2fe61a4e2d6ce`.
- Uses the existing `SEC_USER_AGENT`: status request now returns HTTP 200 (was 500). No secret created or changed (18 secrets).
- **Version numbers of other functions moved at the same moment without a deploy request from me:** market-data 810→811, radar-worker-bridge 320→321, sync-screener-data 545→546, warm-symbol-free-float 1→2, analyze-watchlist-tickers-v2 365→366 (it was already 365, not 362, before this activation began). H.3.1 changed no source for any of these (main `a4f4d513`→`d9f75d2d` touches only SEC recovery files and tests), so their running code is unchanged; the protected version numbers themselves cannot be held by the available tooling.

## 4. Float cache coverage
- Three bounded requests with explicit symbol lists (20, 20, 10): the 50 current scanner securities with nothing stored, each requested once.
- **Stored: 42 verified observations** (10 preserved + 32 new). Provider had no float for 18. Provider errors: 0.
- Unavailable results are not stored by the function, so which of the 18 were also asked last night cannot be determined.

## 5. Scanner float persistence
- First ordinary publication after the correction (publish recorded 14:40:04 UTC): **73 of 100 rows carry a positive float, covering 31 of 50 securities.** All 73 equal the stored verified observation exactly; no row holds a float without a matching observation. Before: 0 of 100.
- No scanner publication was forced.
- Observed, not investigated: the 14:25 UTC run was stopped by the platform ("CPU Time exceeded") before reaching the publish step; the 14:30 and 14:35 runs were refused (409) while its lease was held; the 14:25 pre-market snapshot was published at 14:40 UTC and the 14:45 run ended `prior_generation_retained`. This is the ISS-034 opening-bell pattern. The stop happened before the corrected database function was called; whether the version change at 14:22 contributed is not established.

## 6. SEC partitions completed: 0 of 39
Requests made: 1 status, 5 zero-write previews (Oct 26, Oct 31, Nov 11, Nov 26, Dec 3). No write was attempted. Nothing persisted: no recovery record, checkpoint revision 15, failure counter 4, ingestion paused, 454 SEC rows unchanged.

Blockers found (all need source correction; none exercised by a write):
1. **Checkpoint cannot be read.** Status returns `checkpoint_revision: null` and no anchors although the database holds revision 15 with 82 anchors. From the code: the function loads the checkpoint without `stream_key` and `pages_fetched`, which its own validator requires. A write would stop with `DATABASE_ERROR` before creating the recovery record.
2. **Previews build zero filings.** Oct 26: 3,545 index entries, 1,110 relevant forms, 0 rows validated, 0 would insert, 0 existing matched — although 130 Oct 26 SEC filings are already stored. Dec 3: 5,011 entries, 948 relevant, 0 validated. Likely cause from reading the code, not confirmed: the daily index gives dates as `YYYYMMDD` and the parser accepts only `YYYY-MM-DD`, so every row is rejected for a missing date. A write in this state would mark dates complete with no filings, so I did not run one.
3. **Non-publication dates return 403, not 404.** Oct 31 (Saturday), Nov 11 and Nov 26 each returned `PROVIDER_FORBIDDEN` (HTTP 403); Dec 3 returned 200 seconds later, so this is the provider's answer for an absent index, not a block. The function recognises a non-publication day only on 404, and your rule forbids treating 403 as empty coverage. Affected: 10 weekend days + 2 holidays = 12 of 39 dates. **Owner decision needed** on what evidence may confirm these dates.

Remaining partitions: all 39 (Oct 26 – Dec 3).

Job 52: unchanged (active, `*/30`). It did not overlap: no recovery write ran, and ingestion stayed paused.

## 7. Filings inserted and deduplicated
Inserted 0. Deduplicated 0.

## 8. Checkpoint reconciliation
Not attempted (coverage incomplete). Revision 15 unchanged.

## 9. Ordinary SEC dry run
Not run (no reconciled checkpoint to run against). `resume_sec_edgar_ingestion_v1` not called.

## 10. Remaining genuine blockers
- SEC recovery: the three defects in section 6.
- Opening-bell scanner stall (ISS-034) recurred today, as described in section 5.

## Protected state
Ledger 76–84 intact; Chat, Economic and SEC ingestion not redeployed; jobs 52 and 53 unchanged (35 jobs); Finnhub economic off; Option B and all 18 secrets untouched; delayed data; 1,147 profiles; campaign halted; run #20 not started. No frontend publish, Fly change, recomputation or historical ingestion.

Platform drift: the migration tool again rewrote one line of `drizzle.config.ts`; saved as its own commit, not reverted.
