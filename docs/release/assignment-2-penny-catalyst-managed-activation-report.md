# Assignment 2 — Penny Continuation activation + bounded Catalyst distribution write trial (Lovable Cloud)

**Date:** 2026-12-09 (17:53–18:00 UTC, regular session). **Verdict: PASS.** Penny publisher enabled and retained. One 25-candidate Catalyst page executed: 13 confirmed public writes, 0 failed, 0 uncertain. No migration, Edge/Fly deploy, publish, cron change, provider request or Catalyst gate persisted.

## 1. Source identity

- Canonical main `3c9b99d0f866c55a762e41a923de96bcc6380ec5` (PR #320) is an ancestor of the editor. Forward sync `0e78d35e`; editor HEAD at execution `4d7fb92addc798f52ad5ce27855d38e84dd163a3` on `cursor/lovable-sync-from-main-20261024`.
- Nothing deployed. Runtime version numbers remain unreadable from Lovable Cloud tooling.

## 2. Penny Continuation — preconditions

| Check | Result |
| --- | --- |
| `penny_continuation_workflow_handoffs` | exists, RLS on, no policies, 0 rows before |
| RPCs `…_upsert_v1`, `…_revoke_v1`, `…_expire_stale_v1`, `…_list_active_v1` | all four exist, security definer |
| Visitor | no table privilege, no execute on any of the four |
| Signed-in | execute on `…_list_active_v1` only; no table privilege |
| Service | table DML and all four RPCs |
| Session contract | publisher accepts `market` only (source); production feed `session_kind = market` |
| Evidence (17:54 UTC) | 176 candidates, 15 under $1, 14 with verified evidence, 1 limited; 15/15 at 17:59 |
| Acceptance prerequisite | documented as "after one RTH session with completed evidence" (Batch 3.1 manifest) and "check during market hours" (Batch 3.3). No document requires a full completed session. Met by today's regular-session evidence. |
| Gate scope | project-wide configuration value, visible to every function. Sole reader: `_shared/am-inbox/capture-penny-continuation-from-v22.ts`, called only by `radar-worker-bridge` after `publish_candidates_v2`. No Fly or frontend reader. |

Migration `20261112103000` not replayed. No object missing.

Pre-activation preview (local, read-only replay of the publisher on the stored generation, saving stubbed): 15 penny candidates, 1 qualifying row (JEM), limitation `none`, delivery `documented_delayed`.

## 3. Penny Continuation — activation and natural execution

- `PENNY_CONTINUATION_PUBLISH_ENABLED=true` set at ~17:55:05 UTC. Backend configuration count 18 → 19.
- First natural publication after activation persisted a handoff within about 15 seconds.

Stored handoffs (authorized database read, 17:59 UTC):

| Symbol | Session | Inserted | Last update | Qualified | Suppressed | Revoked |
| --- | --- | --- | --- | --- | --- | --- |
| JEM | 2026-12-09 | 17:55:20 | 17:56:29 (newer generation) | yes | no | no |
| RKTO | 2026-12-09 | 17:58:00 | 17:58:00 | yes | no | no |

Bridge logs: `penny_continuation_handoff_upsert_v1` and `…_expire_stale_v1` started and completed (26–52 ms). No `penny_continuation_capture_failed`, `publish_followup_failed` or `radar_bridge_rpc_error`.

Publisher summary fields:

| Field | Value | Basis |
| --- | --- | --- |
| `enabled` | true | configuration present; writes observed |
| `attempted` | true | upsert RPC calls logged |
| `penny_candidates` | 15 | stored generation |
| `upsert_rows` | 1 per observed publication (JEM, JEM, RKTO) | replay + stored rows |
| `persist_applied` | 3 observed (2 inserts, 1 update) | stored rows |
| `persist_already_current` | not observable | — |
| `persist_rejected` | 0 observed | no error logged |
| `persist_transport_failures` | 0 observed | no error logged |
| `publisher_evidence_limitation` | `none` | replay; 15/15 evidence at 17:59 |
| `stop_reason` | `persisted` | inferred from stored rows |

**Limitation:** the deployed bridge discards the publisher's summary; it is neither logged nor stored. The values above are reconstructed from stored rows, RPC log lines and the local replay, not read from a production summary.

**Result: activation retained.** Protected-state change: Penny gate is now ON.

Not checked: AM Inbox display in a browser. Stored handoffs carry `valid_from = valid_through = 2026-12-09`, and `…_list_active_v1` returns a row only when the requested AM session date lies inside that window. Whether the next-morning read uses the source date or the following date was not verified.

## 4. Catalyst — bounded projection (dry, 17:55:44–17:56:05 UTC)

Isolated operator process in the Lovable sandbox; gates passed as variables on that single command only. Scheduled collectors run in the Edge runtime and never see them. Fresh cursor (none); limit 25. Dry run changed nothing (fingerprint identical before/after).

| Measure | Count |
| --- | --- |
| Candidates evaluated | 25 |
| SEC-derived exclusions (`sec_frozen`) | 4 (rows 1, 23, 24, 25) |
| Missing-provenance exclusions | 0 (every evidence row maps to a registered source) |
| Invalidated | 4 |
| Missing primary ticker | 2 |
| Readiness promotions | 15 |
| Existing `intel:v1:` keys | 0 |
| Earnings-calendar collisions | 2 (`earnings:INTU:2026-08-25`, `earnings:AYI:2026-10-01`) |
| Eligible projections | 13 |

Independent SQL and a read-only per-candidate listing matched the runner on all 25. Sources of the 13: Intuit IR (9), GlobeNewswire (4). Page fingerprint `22efd6e3…` identical at projection and immediately before the write.

## 5. Catalyst — controlled write trial (17:58:09–17:58:27 UTC)

Same command, same page, four gates `true` process-locally. Runner result: `mode write`, `eligible 13`, `projected 13`, `upserted 13`, `duplicate 0`, `skipped_collision 2`, `rejected 10`, `stop_reason limit_reached`, no retry list.

- **Confirmed public writes: 13. Failed: 0. Uncertain: 0.** Each key read back individually from the public table; stored keys equal the expected set exactly.
- Public events 93,839 → 93,852. No other public row created or updated. Both collision rows untouched. No SEC-backed event among the written rows.
- Intel events: 15 promoted to `ready` (13 written + 2 collisions); 2,453 remain `observation`. No SEC-backed event is `ready`.

Confirmed dedupe keys:

| Key | Symbol | Type | Date |
| --- | --- | --- | --- |
| `intel:v1:09d3a5f4-ff95-42bf-b3f3-5ee71ddb5002` | INTU | company_news | 2026-09-03 |
| `intel:v1:11f49e0e-d8c2-4601-9206-f3041174b3e4` | SYK | company_news | 2026-10-01 |
| `intel:v1:37e1cf20-065e-4b06-a5bc-1bc3d86d235e` | INTU | company_news | 2026-07-30 |
| `intel:v1:398502a3-be2a-4b21-913f-66671c0ff644` | INTU | company_news | 2026-08-12 |
| `intel:v1:5e051b55-5a30-443f-9f8e-607a850c13ca` | INTU | company_news | 2026-09-17 |
| `intel:v1:6eadc62b-2216-4cca-8179-b29016b77a6a` | INTU | company_news | 2026-09-29 |
| `intel:v1:701edd3e-fb61-45f9-ab15-b00fbf1852eb` | INTU | earnings | 2026-07-30 |
| `intel:v1:75f80e9c-5f47-433d-b2f3-db8e0b0bba15` | INTU | product_contract | 2026-07-22 |
| `intel:v1:7fbc9a44-a14b-4f5f-83f0-a89fae873146` | NAMM | earnings | 2026-10-01 |
| `intel:v1:8326a0d9-a834-41b7-8198-96e5eb58a4f9` | MKZR | earnings | 2026-09-30 |
| `intel:v1:899e3996-549a-4f5c-875d-1ad5ea1a804b` | INTU | product_contract | 2026-09-30 |
| `intel:v1:dde716cd-bfaa-43b5-9fa9-de9ce0a2a719` | INTU | company_news | 2026-09-03 |
| `intel:v1:fa9df60b-05c5-49cf-ab63-e9e9a0b10a04` | NBTX | company_news | 2026-10-01 |

**Limitation:** on a clean page the runner reports totals only, not a per-row outcome list. Per-row confirmation here is the independent read-back.

## 6. Retry and continuation state

- Continuation cursor: `2026-10-02T22:25:07.483108+00:00` / `994f8c1c-67cf-40ce-93cb-bdb9d4761de7`. Retry candidates: none. Unresolved writes: none.
- No further page run. 2,443 events lie after the cursor.
- Promotion updated the timestamp of the 15 promoted events, moving them to the end of the backlog order; a later campaign will meet them again there (13 as duplicates, 2 as collisions).

## 7. Activation-gate inventory (persistent configuration, 19 entries)

| Gate | State |
| --- | --- |
| `PENNY_CONTINUATION_PUBLISH_ENABLED` | **ON** (this assignment) |
| `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` | absent |
| `CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED` | absent |
| `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED` | absent |
| `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED` | absent |
| Newsletter delivery and historical gates | absent |

Operator process terminated (no matching process after the run).

## 8. Protected state

| Item | Result |
| --- | --- |
| SQL ledger | 92, last hash `a8698952…84f33318` — unchanged |
| Scheduled jobs | 35, fingerprint `15e19a7f…` — unchanged |
| SEC recovery | 1 partition completed, revision 15, last update 2026-12-04 — unchanged |
| Newsletter containment | visitor and signed-in INSERT denied; 7 subscribers; 0 editions |
| Deploys, migrations, publish, provider ingestion, account deletion | none |
| Radar Fly v52 / rollback v51, historical worker v102, campaign halt at DTCX, run #20 | not inspectable from Lovable Cloud; not touched |

## 9. Observations and remaining blockers

1. **Penny summary not emitted** by the bridge (section 3). A source change is needed to log it.
2. **Penny validity window** is same-day; next-morning AM Inbox visibility unverified (section 3).
3. **Earnings-typed row dated by announcement:** `intel:v1:701edd3e…` ("Intuit to Announce … Results on Aug. 25") is stored as `earnings` on 2026-07-30, its press-release date. The actual date already exists as `earnings:INTU:2026-08-25`. The collision rule compares same symbol and date only, so this passed as designed. Owner decision whether announcement-of-date items should be typed `earnings`. Row left as written.
4. The 13 written rows are historical (Jul–Oct 2026); 9 of 13 are one issuer.
5. Permanent automatic Catalyst distribution is not authorized and not enabled.
6. Carried forward unchanged: newsletter key and operator blockers, account test identity, SEC recovery freeze.

Evidence: `/mnt/documents/assignment2-evidence/` (dry and write runner outputs, per-candidate listing, page verification, confirmed keys, before/after state).
