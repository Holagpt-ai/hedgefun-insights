# STOCKSIST — Batch H.2 production activation

**Verdict: PARTIAL.** Track A (AI Analyst) and Track C (Economic Calendar) activated. Track B (SEC filing ingestion) is **blocked by a checkpoint gap** and was left paused, as instructed.

Executed 2026-12-03, 21:30–21:36 UTC.

## 1. Editor SHA and source parity

| Item | Result |
|---|---|
| Editor HEAD at execution | `1d3628b432e0cc6dd785730936f66507ff69d05f` |
| Relationship to integration | Integration `27a103f6` plus one platform-generated commit touching only `src/integrations/supabase/previewAuthStorage.ts` |
| Ancestors confirmed | application `9c15c25d`, main `330d81b5`, integration `27a103f6` |
| `chat` (50 local source files, entrypoint + transitive imports) | byte-identical to main `330d81b5` |
| `sync-economic-calendar` (7 files) | byte-identical to main |
| `sync-sec-edgar-filings` (10 files) | byte-identical to main |
| Migration `20261204130000` | byte-identical to main; SHA-256 `269dbe42…dea00f7` |

Local closure fingerprints (my own per-file hash scheme, not the platform's): chat `d3be1ef1…4861`, economic `6cf39352…090a`, SEC `95688b64…b2e9`.

## 2. Chat deployment

| | Before | After |
|---|---|---|
| Platform version | 736 (read 21:32:25 UTC) | **739** (read 21:34:23 UTC) |
| Submitted source SHA-256 | not recorded by the platform for the prior deploy | `9e034929eedba1dca1063bc0cf65c27916f21aea6e7f1fbf764790f8380db060` |

- Rollback reference: version 736 identifies the prior deployment, but the platform offers no restore-by-version. The redeploy source is the last pre-H.2 commit touching the chat source set, `e4c17f26` (PR #283). That is a code fallback, not an exact restoration.
- Minimal verification: preflight 200; an empty `messages` request returns **400** `messages must be a non-empty array`.
- **Not exercised:** issuer-source verification, catalyst attribution, bounded retrieval, streaming terminal events, anything behind sign-in. Deferred to H.3 as instructed.
- The version number advanced by three for one deployment call; I made exactly one `chat` deployment.

## 3. SEC migration ledger entry

- Applied once through the single-migration path at **21:32:01 UTC**; **ledger id 79** (file `0077_resume_sec_edgar_reset_failures_v1`). Ledger went 78 → 79; entries 76–78 untouched. No replay or repair.
- SQL is the approved file verbatim. The tool appended a trailing newline, so the recorded hash (`e0ee050e…a754c`) differs from the approved file's hash (`269dbe42…`); a line diff shows no other difference.
- Verified live: SECURITY DEFINER, `search_path=public`; execute granted to the backend service only; visitor and signed-in roles have no execute permission (effective-privilege check), no PUBLIC grant; function body now resets `consecutive_failures`.
- Checkpoint preserved by the migration: revision 15, 82 anchor accessions, last success 2026-10-26 14:30:06 UTC — unchanged.
- The resume function was **not called**, so its reset behaviour is confirmed from the definition, not from a live run.

## 4. SEC original pause reason and restoration result

**Original cause:** automatic pause at 2026-10-26 16:00:04 UTC after three consecutive `PROVIDER_RATE_LIMITED` (HTTP 429 from the SEC) write runs at 15:00, 15:30 and 16:00 UTC. Reason stored: `consecutive_failures`, threshold 3. Since then 1,015 scheduled runs recorded `INGESTION_PAUSED` and wrote nothing. History: 14 successful writes, 3 successful dry runs, 6 rate-limited errors (Oct 24–26).

**Restoration: NOT performed — blocker.**

- One approved dry run (allowed while paused) at 21:32:45 UTC returned **HTTP 409 `CHECKPOINT_GAP`**: 22 SEC requests, 20 pages, 2,000 entries scanned in 67.8 s, none of the 82 stored anchors found.
- The rate limit did not recur in that run (single observation). But five weeks of filings now sit between the stored checkpoint and the feed's 20-page reach, so the sync cannot rejoin its checkpoint.
- Per "stop if checkpoint gaps remain" and "no blind checkpoint resets", I stopped. No resume, no write, no filings ingested.
- Closing the gap needs an owner decision: an approved checkpoint re-anchor (accepting Oct 26 → today as un-ingested by this stream) or an approved bounded backfill method. Neither exists in the H.2 runbook.

## 5. SEC bounded ingestion and recurring job

- Bounded write: **not run.**
- `sync-sec-edgar-filings`: **not redeployed** — H.2 changed no file in its source set (last change `ed3a3728`, Oct 24). Still version 256.
- **Job 52 was found already active** (`*/30 * * * *`, ET guard, write mode) — it was never disabled. I did not change it. It keeps recording a harmless "paused" run every 30 minutes and writes nothing while the pause holds.
- Side effect of the dry run: the failure counter went 3 → 4. Ingestion remains paused with the original reason and timestamp.

## 6. Economic calendar

- `sync-economic-calendar` deployed: version 9 → **12**; submitted source SHA-256 `4b860e51b69a210085b5eb8c61238a26f146c5034f7b121ea802fb18cba47e23`. Source set is unchanged since the Nov 29 correction (`4f2daf8a`), so this is a like-for-like redeploy made because it was instructed.
- One bounded run at 21:34:23 UTC, default window 2026-11-19 → 2027-01-17: **HTTP 200**, both sources succeeded (BLS schedule, Federal Reserve FOMC), `partial_coverage: false`, Finnhub ingest `disabled`.
- Events: 13 → **19**. All 13 existing events preserved with the same identities; six January 2027 BLS releases added; 19 rows, 19 distinct dedupe keys.
- Timestamps: BLS releases 08:30 (JOLTS 10:00), FOMC statement Dec 9 at 14:00. These match the standard published release times; I did not open each source page to compare.
- `economic_sync_status`: success time 21:34:24 UTC, window and row count (13) are accurate. **Note:** its error field is not empty after this successful run — it lists two non-fatal fetch notes (November BLS page returned no tracked releases inside the Nov 19+ window; the Fed's January 2027 page returns 404, not yet published). Anything that alerts on that field being non-empty would fire.
- Dedup was confirmed by key uniqueness and preserved identities, not by a second run (one run was authorized).

**Recurring schedule — created:** job **53** `sync-economic-calendar-0905-et`, `5 * * * *` (24 wake-ups a day), with an inline gate that calls the function only on weekdays when New York local time is 09:05–09:09. It therefore fires once per weekday at 09:05 ET in both standard and daylight time. Exactly one job references the function. No new database function or migration was needed.
- Weekday-only follows the runbook; say so if weekends should be included.
- **First scheduled run (Dec 4, 09:05 ET) is unobserved.**

## 7. Preserved production configuration

| Item | State |
|---|---|
| Watchlist function | version 362 |
| Scanner function | version 541 |
| SEC sync function | version 256 |
| Ledger 76–78 | untouched (ledger now 79 entries) |
| Behavior profiles | 1,147 |
| Historical backfill jobs | 18; campaign halted; run #20 not started |
| Scheduled jobs | 35 total / 33 active (was 34 / 32; only job 53 added) |
| Secrets | 18 names, none added, changed or removed (Option B, SEC write gate and Finnhub settings not touched) |
| Not done | frontend publish, Fly, provider changes, other deployments, TRUNCATE-remediation changes, historical ingestion |

## 8. Blockers and deviations

1. **Blocker — SEC checkpoint gap** (section 4). SEC ingestion stays paused.
2. Dry run was run *before* any resume (runbook lists resume first), so that nothing was un-paused ahead of evidence. It raised the failure counter to 4.
3. Job 52 was already active, contrary to the runbook's assumption; left as found.
4. Ledger entry 79's recorded hash differs from the approved file by a trailing newline only.
5. Platform drift, not reverted: the migration tool again rewrote the env-lookup syntax line in `drizzle.config.ts`.
6. Chat version advanced 736 → 739 for a single deployment.
7. `economic_sync_status` error field non-empty after a successful run.

## 9. Verdict

| Track | Result |
|---|---|
| A — AI Analyst (`chat`) | **PASS** (deployed; deep behaviour unverified until H.3) |
| B — SEC filing ingestion | **BLOCKED** (migration applied and verified; restoration stopped at checkpoint gap) |
| C — Economic calendar | **PASS** (first scheduled run unobserved) |
| **H.2 overall** | **PARTIAL** |

Rollback evidence: `batch-h2-rollback/` (pre-migration function definition and pre-run calendar events).
