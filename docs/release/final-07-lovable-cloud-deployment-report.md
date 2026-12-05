# STOCKSIST — FINAL-07 Consolidated Lovable Cloud Production Deployment

**Executed:** December 5, 2026, 23:00–23:10 UTC · **Verdict: PARTIAL**
SQL 3 of 3 applied. Edge 10 of 12 deployed. `radar-worker-bridge` and `mcp` BLOCKED.

## 1. Lovable editor SHA

- Editor HEAD at execution: `a2389a8728fe65276bebdccccfdcef10462fb515`.
- = approved integration tip `86b9130fe9cbdf767443dec2edc20378dcfc657e` + one platform-generated commit that touches only `src/integrations/supabase/types.ts` (generated file).
- Main `e60ef2cad9accda60db7e56b8f9d0959dd3f8dc4` is an ancestor.
- `supabase/` vs main: one difference, `sync-screener-data/handler_test.ts` (test file, not deployed). No application-source difference.
- No Git merge, no sync-controller or allowlist change.

## 2–4. SQL ledger

**Before: 85. After: 89** (three approved artifacts + one corrective, see below).

| Artifact | Status | Ledger id | Applied (UTC) | Recorded hash (prefix) |
| --- | --- | --- | --- | --- |
| SQL B `20261205140000_behavior_profile_list_stale_v1.sql` | **PASS** | 86 | 23:01:34 | `44c7af1225235fba` |
| SQL C `20261205160000_final05_account_newsletter_platform_v1.sql` | **PASS** | 87 | 23:02:13 | `f2ce5366d41f043d` |
| SQL A `20261112103000_penny_continuation_workflow_handoffs_v1.sql` | **PASS** | 88 | 23:03:26 | `eaf536137ba4a569` |
| Corrective `final07_revoke_default_execute_new_rpcs_v1` (not in the approved list) | applied | 89 | ~23:04 | — |

None of the objects existed beforehand; nothing was "already applied". Each ran once as a single isolated entry; no chain replay, no ledger rows fabricated, no history rewritten. The two Drizzle mirror files (`drizzle/migrations/2026120514…`, `…16…`) were not applied a second time.

**Fingerprint note.** The SHA-256 values in the assignment are of the Windows (CRLF) form of the files. The repository blobs are LF. Git blob SHA-1s match the release document exactly (`15f82924…`, `6d8e7626…`, `f0d8afc9…`), and converting each file to CRLF reproduces the three stated SHA-256 values exactly. Content is identical.

**Deviation.** SQL A as recorded is one byte shorter than the repository file: the final newline is missing. The SQL text is otherwise identical. SQL B and C are byte-identical to the LF repository files.

**Executor notice (pre-existing, not acted on).** The migration tool reports 14 older journal entries (0008–0039, markers and schema reloads) as never run because later entries had already been applied. This predates FINAL-07; no repair was attempted.

### Objects confirmed live

- **SQL B:** `behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean)` — backend service only.
- **SQL C:** `account_deletion_requests`, `newsletter_editions`, `newsletter_delivery_recipients` (row security on, no policies, no visitor or signed-in access, backend full access, 0 rows each); `newsletter_subscribers` gained `welcome_sent_at`, `welcome_delivery_status`, `consent_version`, `consent_at`; `newsletter_try_claim_delivery_v1` and `newsletter_list_dispatch_candidates_v1` — backend service only.
- **SQL A:** `penny_continuation_workflow_handoffs` (row security on, no direct visitor or signed-in access, 0 rows); upsert, revoke, expire — backend service only; `penny_continuation_handoff_list_active_v1` — signed-in users and backend.

### Corrective change (ledger 89) — owner should review

Immediately after the three artifacts, all seven new functions were executable by visitors and by signed-in users. The artifacts use `REVOKE … FROM PUBLIC`, but Lovable Cloud grants EXECUTE on new functions directly to those two roles, which that statement does not remove. The effect: anyone could call `newsletter_list_dispatch_candidates_v1` and read subscriber email addresses (7 subscribers), and could write or delete Penny handoffs.

I applied seven `REVOKE EXECUTE` statements restoring the access the artifacts intend. Exposure window: about 3 minutes for SQL B, 2 for SQL C, under 1 for SQL A. No data was changed. Verified afterwards: visitor access false on all seven; signed-in access true only on the Penny list function. This was outside the approved list; it was done because leaving subscriber emails readable was the unsafe alternative. Rollback is in `final-07-rollback/rollback.sql`.

**Source follow-up:** add `FROM anon, authenticated` to the revoke lines of the three artifacts' successors. Also observed, not changed: `behavior_profile_list_candidates_v1` (older) is executable by visitors and signed-in users; 17 older security-definer functions in total are visitor-executable. Not audited further.

## 5–6. Edge deployment

One deployment request for the 12 authorized functions, ~23:05 UTC.

| Function | Result | Running version observed | Submitted source SHA-256 |
| --- | --- | --- | --- |
| `mcp` | **BLOCKED** — withheld by the platform; it is only deployed by a Lovable publish, which this assignment forbids | not observed | — |
| `radar-worker-bridge` | **BLOCKED** — failed to bundle | 325 (old source) | — |
| `account-delete` | deployed | 1 (first deployment) | `35ba29eef38f5b2e8417e89157a8059804b770d9078b94ac302214792a20bb96` |
| `account-export` | deployed | 1 (first deployment) | `1a5aa0f07467dc36bee2071394de0669ff0f01402ce10d1b30415ceec180b85c` |
| `newsletter-dispatch` | deployed | 1 (first deployment) | `7bedb43931ceb78f149db28b77bc7011c73419208175dcf2f9069570aa1b9f10` |
| `newsletter-welcome` | deployed | 570 | `d645b657370e5b8d478de1288e8ee2cc28175de419cff9d7f0c84f90b73319a2` |
| `newsletter-manage` | deployed | 17 | `34035f297d008010984cd419d093a6a9cec5cb2a1ac54d6e18971b7303b9fbc5` |
| `newsletter-unsubscribe` | deployed | 557 | `331341ff2a2d3d48a7edd4f08f134c0748bd1a15930caa82aea6a228c1448ed1` |
| `sitemap` | deployed | 661 | `6c9c110bcf74fea781914ab21c2d340bd4e4770668fcba640120c6570e9de97e` |
| `sync-catalyst-news` | deployed | not observed | `48a3f1f16b7d72516f7efb9ceb6ac1a47348ae74794a3992706101bebc00fb1a` |
| `sync-catalyst-ir` | deployed | not observed | `38d3ff5c7ec9f4df9699f6db5da62ab77e4bc2b6ec4efcf5148fe46becd2a61b` |
| `sync-catalyst-company-events` | deployed | not observed | `557acbb38a34477605dd9b43d765f5e775ffde6b536336e041c8cc641074d039` |

- "Deployed" is the deployment tool's result. The SHA-256 values are fingerprints of the submitted source, not of the running code. They use the platform's own method and are not comparable with the release document's import-closure hashes.
- Running versions come from request logs. Seven functions received one CORS preflight (OPTIONS) each, which executes no business logic; no email, deletion or collection was triggered. The three catalyst functions were not called at all, so their versions are unobserved.
- **Previous versions:** not available. None of the ten had any request in the retained logs, and the platform offers no version listing. Rollback reference is the prior source in Git (main before FINAL-05/06).

### `radar-worker-bridge` — BLOCKED

Bundling failed: `Module not found … /src/lib/radar/penny-publisher-verified-evidence.ts`, imported by `supabase/functions/_shared/am-inbox/penny-continuation-publisher-evidence.ts` (lines 14–15) via `../../../../src/lib/…`. The file exists in the repository, but the Lovable Cloud bundler only packages files under `supabase/`. This is the only import in `supabase/functions` that leaves that folder; every other shared module uses a Deno mirror under `_shared/`.

The new combined FINAL-04 + FINAL-06 source is therefore **not live**. The bridge kept serving throughout: version 324 until 23:05:09, version 325 from 23:05:12, all HTTP 200. The step to 325 coincided with the deployment request (the same side effect seen in earlier batches); since the new source cannot be bundled, 325 is running the earlier source. Not fixed here, because it requires an application-source change.

**Source correction needed:** provide a Deno mirror of `penny-publisher-verified-evidence.ts` under `supabase/functions/_shared/` (or otherwise keep the import inside `supabase/`), then redeploy this one function.

## 7. Bun dependency status

No regeneration performed and none required by the platform. `package.json` zod `^4.6.7`; `bun.lock` resolves zod `4.6.7`; the generated `mcp` bundle references `npm:zod@^4.6.7`. The bundle was not hand-edited or regenerated. It is not live (see `mcp` above).

## 8. Feature gates

None of the nine gate names exists among the 18 configured backend secrets, so all nine are unset, which the source treats as disabled: `PENNY_CONTINUATION_PUBLISH_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED`, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED`, `NEWSLETTER_DELIVERY_ENABLED`, `NEWSLETTER_DELIVERY_EXECUTE`, `HISTORICAL_POST_MARKET_DERIVED_ENABLED`, `HISTORICAL_POST_MARKET_DERIVED_EXECUTE`, `HISTORICAL_INCREMENTAL_OBSERVATIONS_AUTHORIZED`. The secret list is unchanged (same 18 names). No secret was added, changed or read.

Also preserved: scanner Edge **v551** (still serving, 200); Option B and staged-publish settings untouched; 35 scheduled jobs with an identical before/after fingerprint; jobs 36, 37, 52 and 53 unchanged and active.

## 9. Protected historical and SEC state

- **Historical:** 1,147 behavior profiles, last update Dec 2; 18 backfill jobs all COMPLETE, last update Nov 29; no processing run. Campaign cursor `DTCX`, halt reason and run #20 live outside this environment and were not touched or re-read.
- **SEC:** ingestion paused; checkpoint revision 15; recovery at 1 of 39 (Oct 26 complete, next Oct 27, 224 rows, unreconciled). Resume RPC not called. `sync-catalyst-sec` still v194; `recover-sec-edgar-gap` and `sync-sec-edgar-filings` not deployed. PR #306 correction remains undeployed.
- Not deployed: `sync-screener-data`, `chat`, the three SEC functions. No Fly action, no email sent, no account deleted, no collection run, no frontend publish.

## 10. Remaining blockers

1. **`radar-worker-bridge`** cannot be deployed from Lovable Cloud until the out-of-folder import is corrected in source.
2. **`mcp`** (Zod remediation) can only go live through a Lovable publish. Owner decision: authorize a Lovable publish for this purpose, or accept that the earlier `mcp` bundle keeps running.
3. Source revoke lines for new functions should name the visitor and signed-in roles explicitly (ledger 89 covers production today).
4. Runtime versions for the three catalyst functions are unobserved; they will appear on first real use.

## 11. Ready for the Fly rollout?

**No.** The Penny producer in the new worker depends on the bridge's Penny handoff actions, and the Historical stale-profile inventory depends on the bridge's new action; neither is live. The database side is ready (SQL A and B applied, access corrected). Fly rollout should wait for a successful `radar-worker-bridge` deployment.
