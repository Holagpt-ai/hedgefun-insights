# Batch 3.4 — Catalyst distribution production deployment (Lovable Cloud)

**Date:** 2026-12-08 (23:17–23:31 UTC). **Verdict: PASS.** Three Edge Functions deployed; no gate set; no SQL, secret, Fly, newsletter, account or publish action.

## 1. Source parity

- Approved main `0bf34fcc13d3f65c285fc3c28de0a05873294302` (PR #318) is an ancestor of the editor. Guarded forward sync already applied as `28b09b71`; no sync run in this batch.
- Editor HEAD `0182ac1a`: one platform commit on top touching only `src/integrations/supabase/previewAuthStorage.ts` (platform-managed overlay, outside every Edge closure). Worktree clean.
- Only `supabase/functions` difference vs main: `sync-screener-data/handler_test.ts` (test file, not deployed, outside these closures).
- Import closures (relative imports walked from each `index.ts`): 83 files each, all under `supabase/functions/`, none into `src/`, every file byte-identical to `0bf34fcc`.

| Function | Closure fingerprint (SHA-256 over path + Git blob id) |
| --- | --- |
| `sync-catalyst-news` | `5cc7fffb8032082eeb55b4251b6e700bdb62c925ad07b106193e32cbb304ef9b` |
| `sync-catalyst-ir` | `249e50f836393b1f504a1eaeba8b2593d046d78be3a183218cd8ed2724dae13a` |
| `sync-catalyst-company-events` | `528a1e17f26597b79d597109e28ddd99f50b486ccff002052c1099eff00d2d9a` |

## 2–3. Deployment

One call, three functions, all reported successful (~23:19 UTC).

| Function | Submitted source SHA-256 |
| --- | --- |
| `sync-catalyst-news` | `d91a3c2aa0b1421aeeeb1297cb150e71ce3b6fe6965e2c3935e54c9950dc1d76` |
| `sync-catalyst-ir` | `e4c08e8aa57a0aa9e1332b4ca5b1767b53f9f4779d75f03df1a46be5a1ed4c58` |
| `sync-catalyst-company-events` | `1de96940d5c4fa849747d4edda704eb5b3990436320a6ce17bde23a593e25ba7` |

- Runtime version numbers: not available from Lovable Cloud tooling (same limitation as Batch 3.2); not re-queried.
- `sync-catalyst-sec`, `recover-sec-edgar-gap` and every other function: not deployed, not invoked.
- Post-deploy natural run: `ir` at 23:30:05 UTC completed with `intel_distribution_dry_run: null` (gates off). `sync-catalyst-news` and `sync-catalyst-company-events` have no scheduled job and were not invoked, so their new deployment has not executed yet.

## 4. Bounded read-only backlog acceptance

Runner: `scripts/catalyst/run-intel-distribution-backlog.ts`, as committed, Deno 2.8.3 in the Lovable sandbox with the managed service credentials. One page, `INTEL_DISTRIBUTION_BACKLOG_LIMIT=100`, no cursor. Process-local only: `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED=0`, `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED=0`, `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED=0`. No provider request. Run once; no second page.

| Result | Count |
| --- | --- |
| Processed | 100 (`limit_reached`) |
| Rejected: SEC-derived evidence (`sec_frozen`) | 79 |
| Rejected: invalidated verification | 4 |
| Rejected: missing primary ticker | 2 |
| Pass readiness (in memory) | 15 |
| Skipped: earnings-calendar collision | 2 |
| Skipped: existing public dedupe key | 0 |
| **Projected (dry run)** | **13** |
| Upserted | 0 |

`readiness_persist_authorized: false`, `public_writes_authorized: false`, mode `dry_run`, `readiness_persisted: false`. 79 + 4 + 2 + 2 + 13 = 100.

Continuation cursor returned: `afterUpdatedAt 2026-10-05T16:30:02.067397+00:00`, `afterId 2a687282-f9f3-4ff6-a19a-72ed0fb26c32`. Independent SQL: this is exactly row 100 in `(updated_at, id)` order, no other row shares its timestamp, and 2,368 of 2,468 events sort after it.

## 5. SEC exclusion verification

Independent SQL classification of the same 100 events by evidence source type: 79 have at least one `SEC_FILINGS` evidence source, 21 have none, 0 have missing or unmapped evidence. The runner's 79 `sec_frozen` rejections are exactly those 79; all 15 promoted and the 6 other rejections are in the 21. The 79 include 68 typed `SEC_FILING`, **6 `FINANCING` and 5 `M_AND_A`** — the type-labelled cases that the previous rule let through (ISS-067 item 1) are now frozen by evidence.

Limits of this acceptance:
- **Missing-provenance rejection was not exercised on live data** — no event on this page lacks evidence or a registered source. Covered only by the repository test `intel-distribution-iss067_test.ts` (9 passed, run locally).
- **Existing public dedupe**: the lookup ran, but there are 0 intel-distributed public rows, so 0 duplicates could occur.
- **Earnings collision**: 2 events skipped; the matching calendar rows were not traced individually.

## 6. No persistent change

`catalyst_intel_events` before and after the run: 2,468 rows, 0 `ready`, identical fingerprint `ce293868ed560908a1941d3ca26da313`. Public rows with an `intel:v1:` key: 0 before, 0 after (also after the 23:30 natural run).

## 7. Activation gates

18 secrets before and after, same names. None of the ten optional gates exists, including the four `CATALYST_INTEL_DISTRIBUTION_*` gates.

## 8. Protected state

Ledger 92 / last hash `a8698952…84f33318`; 35 scheduled jobs, fingerprint `15e19a7f4f542eac4dea335d2bddd042`; 437,328 forward outcomes; 1,147 profiles; 109,332 episodes; 894 links; SEC recovery `running` revision 15, last updated 2026-12-04; visitor INSERT on `newsletter_subscribers` still denied; 0 editions. Fly (Radar v52, historical v102) cannot be inspected from Lovable Cloud and was not touched.

## 9. Remaining activation blockers

1. **ISS-067 residual:** actual public upsert failures may still advance backlog completion accounting. Not reproduced (no production write). Public-write activation not authorized until corrected.
2. Missing-provenance rejection and duplicate handling unproven on production data (see section 5).
3. `sync-catalyst-news` / `sync-catalyst-company-events` have not executed since deploy.
4. Backlog remaining: 2,368 events after the returned cursor, not evaluated.
5. Owner decision and secrets for any activation: dry-run gate first, then readiness-persist, operator and writes gates — none set.

Evidence: `/mnt/documents/batch3.4-evidence/backlog-runner-page1-limit100.json`.
