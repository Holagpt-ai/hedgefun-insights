# ISS-067 final — public-write confirmation production deployment (Lovable Cloud)

**Date:** 2026-12-09 (00:04–00:16 UTC). **Verdict: PASS.** Three Edge Functions deployed; no gate set; no SQL, secret, provider, Fly, public-write or publish action. The assignment file as received ends at completion-report item 4; items after that were not visible.

## 1. Source parity

- Approved main `23ab00da789b7339645c6b0c3465665208fa7ee3` (PR #319) is an ancestor of the editor. Guarded forward sync already applied as `8651232e`; no sync run here.
- Editor HEAD before this report: `a343d0a7`, one platform commit on top touching only `src/integrations/supabase/previewAuthStorage.ts` (outside every Edge closure).
- Only `supabase/` difference vs main: `sync-screener-data/handler_test.ts` (test file, not deployed, outside these closures).
- Import closures: 83 files each, all under `supabase/functions/`, every file byte-identical to `23ab00da` (Git blob ids recomputed). Each closure contains `intel-distribution-public-write.ts`, `intel-distribution-post-collector.ts` and `distribution-bridge.ts`.

| Function | Closure fingerprint (SHA-256 over path + file SHA-256) |
| --- | --- |
| `sync-catalyst-news` | `693f70b074ab62f0c4c64df6b3e43acc57adb7e2d4f167be2cb46e20afc94bcb` |
| `sync-catalyst-ir` | `0a7b17b3af809f1b6ad1d8d1747571df7c4160379c3ff7e491b81c7b32968c31` |
| `sync-catalyst-company-events` | `2d229018dc1e5d52c0b12c02a9ce0a82aa6bb5ebe1fa3134a1c9634125cb92bb` |

The fingerprint recipe differs from the Batch 3.4 report (file SHA-256 instead of blob id), so the two tables are not comparable.

## 2–3. Deployment

One call, three functions, all reported successful (~00:05:40 UTC).

| Function | Submitted source SHA-256 | Batch 3.4 value (changed) |
| --- | --- | --- |
| `sync-catalyst-news` | `6063eaf8775b3ae00b98bff0b500101adb4ffed6fa09c9c6506f9972924a4f26` | `d91a3c2a…` |
| `sync-catalyst-ir` | `6906a5f03bcff67b3116a2a3b093d779fc03795681685ccf7cfedbe8925c15a7` | `e4c08e8a…` |
| `sync-catalyst-company-events` | `f3a9c257d213bc53d298f72368137975095b78d154c6a62e68328fa9b02ca849` | `1de96940…` |

`sync-catalyst-sec`, `sync-catalyst-reactions` and every other function: not deployed, not invoked.

## 4. Runtime version numbers

Not available from Lovable Cloud tooling (same limitation as Batches 3.2 and 3.4). The deployed bundle cannot be read back; "deployed source" below means the submitted source, proven identical to `23ab00da`.

## 5. Targeted verification (source read + existing regression tests; no production write)

| Requirement | Evidence in submitted source | Regression test |
| --- | --- | --- |
| Individual confirmation by dedupe key | `upsertIntelDistributionPublicRows` reads `dedupe_key` back per chunk after each upsert; the aggregate count is not used | "partial upsert confirmation does not use the aggregate count" |
| Explicit confirmed / failed / uncertain | `IntelPublicWriteRowStatus`; bridge maps to `upserted`, `write_failed`, `write_uncertain` | "complete upsert failure stays retryable" |
| Blocking on unresolved writes | upsert error, throw, unavailable or incomplete read-back return `blocking: true` and mark remaining rows `not_attempted_after_blocking_write`; post-collector returns `stop_reason` `write_failed` / `write_unconfirmed` | "write failure after an earlier batch keeps confirmed writes" |
| Cumulative confirmed-write accounting | `summary.upserted` increments only on `confirmed`; aggregated across batches before a stop is returned | "later dedupe failure does not drop earlier batch or its write count" |
| Safe retry candidate IDs | `resolvedWritePrefix` returns `completed_event_ids` (prefix) and `retry_event_ids` (first unresolved onward plus later batches) | "backlog retry stays on the unresolved candidate"; "repeated execution does not publish a confirmed row twice" |
| Backlog continuation protection | `runIntelDistributionBacklog` advances the cursor only over the completed prefix when a stop reason is present | "failed backlog page keeps the retry cursor" |

Tests run locally in the sandbox against in-memory fakes (no production access): `intel-distribution-iss067_test.ts` 15 passed, `batch176-distribution-bridge_test.ts` 17 passed, 0 failed.

**Not proven:** none of these paths has executed in production — writes are gated off and no failure was reproduced, by instruction. The 100-event backlog evaluation was not repeated.

## 6. Post-deploy natural run

`sync-catalyst-ir` scheduled run at 00:15:02 UTC booted the new deployment and completed: 1/1 source, 10 items seen, 10 duplicates, 0 errors, `intel_distribution_dry_run: null` (gates off). `sync-catalyst-news` and `sync-catalyst-company-events` have no scheduled job and were not invoked, so their new deployment has not executed.

## 7. Protected state (before 00:05:25 and after 00:15:52 UTC, identical)

- SQL ledger 92, last hash `a8698952…84f33318`.
- 35 scheduled jobs, fingerprint `15e19a7f4f542eac4dea335d2bddd042`.
- `catalyst_intel_events` 2,468 rows, 0 `ready`, fingerprint `ce293868ed560908a1941d3ca26da313`; public rows with an `intel:v1:` key: 0.
- 18 secrets, same names; none of the ten optional gates exists, including the four `CATALYST_INTEL_DISTRIBUTION_*` gates.
- Visitor INSERT on `newsletter_subscribers` still denied; 7 subscribers.
- Not re-queried: SEC recovery state (no SEC function deployed or invoked), historical derived counts (nothing here writes them). Fly (Radar v52 / rollback v51, historical v102) and the historical campaign cannot be inspected from Lovable Cloud and were not touched.

## 8. Remaining before public-write activation

1. Owner decision and gates: dry-run first, then readiness-persist, operator and writes — none set.
2. Write confirmation, missing-provenance rejection and duplicate handling remain unproven on production data.
3. `sync-catalyst-news` / `sync-catalyst-company-events` not yet executed on this deployment.
4. 2,368 backlog events after the Batch 3.4 cursor remain unevaluated.
