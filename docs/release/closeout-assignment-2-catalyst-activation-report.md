# Closeout Assignment 2 — Authorized Catalyst production activation (bounded campaign, Lovable Cloud)

**Date:** 2026-12-10 (22:28–22:36 UTC). **Verdict: PASS.** Ten pages, 250 evaluations, every page reconciled. **0 public writes and 0 readiness promotions**, because all 250 candidates rest on SEC evidence and SEC recovery remains frozen. No failed or uncertain write. No migration, deploy, publish, secret change, cron change or provider ingestion.

Owner authorization C1. Source `d976c7ca4c2921625f7655fadb509b65b2352246` (ancestor of editor HEAD `516c354c` on `cursor/lovable-sync-from-main-20261024`). Runner `scripts/catalyst/run-intel-distribution-backlog.ts`, unmodified.

## 1. Refreshed baseline (22:28 UTC)

| Item | Previous | Now | Explanation |
| --- | --- | --- | --- |
| Canonical intel events | 2,468 | 2,468 | unchanged; none created or touched since Closeout 1 |
| Ready events | 15 | 15 | unchanged |
| Public `intel:v1:` rows | 12 | 12 | same 12 keys |
| All public Catalyst rows | 94,680 | 94,972 | +292 from the existing scheduled public collectors (calendar/news); none carry the `catalyst_intelligence` provider |
| Unresolved writes | 0 | 0 | — |
| Cursor row `994f8c1c…` at `2026-10-02T22:25:07.483108+00:00` | — | exists, exact | 10 events at or before it, 2,458 after |
| Ledger / jobs / secrets | 92 / 35 / 19 | 92 / 35 (`15e19a7f…`) / 19 | unchanged |

## 2. Financial integrity safeguards

- `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb`: **absent** before and after (0 rows).
- `earnings:INTU:2026-08-25`: **present** (1 row, `earnings`, provider `earnings_calendar`, last updated 2026-09-01), unchanged.
- Targeted read-only eligibility check of the canonical INTU event against the corrected source (`intu-check.json`, `intu-pipeline.json`): title "Intuit to Announce Fourth-Quarter and Full-Year Fiscal 2026 Results on Aug. 25; Investor Day Set for Sep. 17", published 2026-07-30, scheduled 2026-08-25 → disposition **`schedule_announced`**. The projection no longer maps it to public `earnings`, and distribution eligibility rejects it (`schedule_only_calendar` / `earnings_schedule_announced`). Full pipeline with every write gate off and a client whose write method throws: eligible 0, projected 0, rejected 1, 0 write attempts. It does not qualify as reported earnings on July 30, 2026, and cannot be recreated in any public form by the deployed rules.
- Canonical intel event (`EARNINGS`, `ready`, updated 2026-12-09 17:58:13) and its 1 evidence row: unchanged.
- NAMM and MKZR public rows: untouched (updated 2026-12-09 17:58:27, as written by the first trial).

## 3. Campaign execution

Process-local gates only (`…DRY_RUN_ENABLED`, `…READINESS_PERSIST_ENABLED`, `…WRITES_ENABLED`, `…OPERATOR_AUTHORIZED` = `true`, limit 25, continuation passed on every invocation). Each page: candidate inventory read independently by SQL → runner → structured result saved → reconciliation → cursor recorded → next page.

| Page | Input cursor | UTC | Stop | Processed | Promoted | Writes | Rejections | Returned cursor |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `2026-10-02T22:25:07.483108+00:00` / `994f8c1c…` | 22:32:20–22:32:33 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T11:50:02.061461+00:00` / `50861fa7…` |
| 2 | `2026-10-05T11:50:02.061461+00:00` / `50861fa7…` | 22:32:44–22:32:58 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T12:40:06.647915+00:00` / `1b663673…` |
| 3 | `2026-10-05T12:40:06.647915+00:00` / `1b663673…` | 22:33:00–22:33:14 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T16:30:02.067397+00:00` / `2a687282…` |
| 4 | `2026-10-05T16:30:02.067397+00:00` / `2a687282…` | 22:33:16–22:33:30 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T20:20:08.155917+00:00` / `4b814e9b…` |
| 5 | `2026-10-05T20:20:08.155917+00:00` / `4b814e9b…` | 22:33:32–22:33:45 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T20:40:08.757207+00:00` / `fe98caad…` |
| 6 | `2026-10-05T20:40:08.757207+00:00` / `fe98caad…` | 22:33:47–22:34:00 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T21:05:04.403147+00:00` / `bf7a5d48…` |
| 7 | `2026-10-05T21:05:04.403147+00:00` / `bf7a5d48…` | 22:34:02–22:34:16 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-05T21:30:06.397643+00:00` / `e629a784…` |
| 8 | `2026-10-05T21:30:06.397643+00:00` / `e629a784…` | 22:34:18–22:34:32 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-06T12:05:02.474393+00:00` / `b3f7462b…` |
| 9 | `2026-10-06T12:05:02.474393+00:00` / `b3f7462b…` | 22:34:34–22:34:48 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-06T12:40:02.829723+00:00` / `4e62d53a…` |
| 10 | `2026-10-06T12:40:02.829723+00:00` / `4e62d53a…` | 22:34:50–22:35:03 | `limit_reached` | 25 | 0 | 0 | 25 `sec_frozen` | `2026-10-06T17:45:03.831217+00:00` / `d0a51705…` |

Per-page reconciliation checks (all passed on all ten pages): runner exit 0; stop reason in the continue set; processed = inventory size; write mode and both authorizations reported true; the set of rejected event ids equals the SQL inventory exactly (no missing candidate); every candidate matched the pre-campaign read-only projection as SEC-derived; 0 promotions; eligible/projected/upserted/duplicate/collision all 0; no retry inventory; returned cursor equals the last inventory row; intel-event fingerprint, the 12 public intel keys (with timestamps) and the provider row count identical before and after the page.

Page 1 note: my own "process still running" probe initially matched the operator shell's command text and flagged the page; no runner process existed and the runner exit code was 0. The probe was corrected before page 2. This was a check defect, not a runner or data condition.

### Totals

| Measure | Value |
| --- | --- |
| Pages executed | 10 |
| Total candidate evaluations | 250 |
| Unique canonical events evaluated | 250 (no re-evaluation; no promotion occurred, so update ordering did not shift) |
| Readiness promotions | 0 |
| Confirmed public writes | 0 |
| Existing duplicates | 0 |
| Earnings-calendar collisions | 0 (no earnings-typed candidate in range) |
| SEC/provenance exclusions | 250 `sec_frozen` (211 `SEC_FILING`, 22 `FINANCING`, 17 `M_AND_A` — all with SEC-source evidence); 0 missing-provenance |
| Other rejection reasons | none |
| Failed / uncertain writes | 0 / 0 |
| Retry inventory | empty |

**Final durable continuation cursor:** `afterUpdatedAt` `2026-10-06T17:45:03.831217+00:00`, `afterId` `d0a51705-c118-4824-968a-b8c383bdf669`.

All process-local gates expired with the processes; no runner process remains; secrets unchanged at 19 with no Catalyst gate.

## 4. Remaining backlog (measured read-only)

2,208 events remain after the final cursor. Of the 2,458 that followed the starting cursor, 2,432 rest on SEC evidence and stay excluded while SEC recovery is frozen. Only **26** do not:

- **11 still `observation`** — the only events that can still produce new public rows (upper bound 11; readiness, ticker and collision checks may reduce it). Positions counted from the new cursor: 787, 911, 1,409 and 2,186–2,193 (PRODUCT_LAUNCH ×2, M_AND_A, OTHER_MATERIAL_EVENT ×3, EARNINGS ×2, CONFERENCE ×3).
- **15 already `ready`** at the tail (the first trial's promotions): 12 are the existing public rows (will report as duplicates), 2 are the known calendar collisions (INTU 2026-08-25, AYI 2026-10-01), 1 is the INTU scheduling announcement (rejected, section 2).

Consequence: at 25 per page the first publishable event is 32 pages away, and reaching all 11 requires evaluating the full 2,208. A further bounded authorization of the same size would again publish nothing.

## 5. Unscheduled collector endpoint checks (non-mutating)

| Function | OPTIONS | POST, no credentials | POST, wrong bearer | GET |
| --- | --- | --- | --- | --- |
| `sync-catalyst-news` | 200 `ok`, allows `POST, OPTIONS` | 403 `AUTH_FAILED` | 403 `AUTH_FAILED` | 405 `METHOD_NOT_ALLOWED` |
| `sync-catalyst-company-events` | 200 `ok`, allows `POST, OPTIONS` | 403 `AUTH_FAILED` | 403 `AUTH_FAILED` | 405 `METHOD_NOT_ALLOWED` |

Both are reachable and enforce authentication before any gate or provider logic (source: the secret comparison precedes all collection code). No authorized request was sent, no provider request made, no gate set, no job created. This is not provider-ingestion acceptance. `sync-catalyst-ir` was not re-verified.

## 6. Protected state (22:35 UTC)

| Item | State |
| --- | --- |
| SQL ledger | 92, last hash `a8698952…84f33318` — unchanged |
| Scheduled jobs | 35, fingerprint `15e19a7f4f542eac4dea335d2bddd042` — unchanged |
| Secrets | 19, same names; `PENNY_CONTINUATION_PUBLISH_ENABLED` present (Penny publisher on; 14 handoff rows, last update 21:00 UTC); no Catalyst distribution, newsletter or historical gate |
| Newsletter | visitor/signed-in insert denied; 7 subscribers; 0 editions |
| SEC recovery | 1 partition, revision 15, last updated 2026-12-04 — unchanged |
| Intel events | 2,468 / 15 ready, fingerprint identical before and after |
| Public intel rows | same 12 keys |
| Natural collector runs during the window | `ir` and `sec` on their existing schedules; none started by this work |

Not inspectable from Lovable Cloud and therefore **not verified here**: Radar Fly v52 / rollback v51, historical worker v102 suspended, historical campaign halt at DTCX, run #20 status, the 15-minute market-data delay setting. Nothing in this assignment touched them.

## 7. Newly confirmed material findings

1. **The sequential backlog order makes bounded campaigns unproductive while SEC is frozen.** 2,432 of the remaining events are SEC-backed; the 11 publishable candidates sit behind them (section 4). Not a code defect; an owner decision is needed between a full-backlog authorization (2,208 evaluations, at most 11 writes), a targeted run restricted to the 11 non-SEC events (needs a small source change — the runner has no id filter), or leaving them until SEC recovery is released.
2. No new defect in the runner, the write path or earnings classification was observed. The public write path was not exercised in this campaign (0 eligible), so production write-failure behavior remains as proven by the first trial only.

## 8. Evidence

`docs/release/closeout-assignment-2-evidence/`: per-page `pN-inventory.txt`, `pN-result.json` (complete runner output), `pN-summary.json`; `campaign-summary.json`; `preview-250.json` (pre-campaign read-only projection); `baseline.txt`, `post.txt`; `backlog-shape.txt`; `intu-check.json`, `intu-pipeline.json`; `smoke.txt`; the read-only helper scripts and the page driver.
