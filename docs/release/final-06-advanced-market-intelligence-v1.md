# FINAL-06 — Advanced Scanner, Momentum Radar & Catalyst Intelligence

**Branch:** `cursor/final-06-advanced-market-intelligence`  
**Base `main`:** `73498b03d1c027a13eee323bf0e65f8ebc7a01d1` (PR **#310** FINAL-05 merged)  
**PR:** https://github.com/Holagpt-ai/hedgefun-insights/pull/311

## Completed in source

### Advanced momentum & volume (Workstreams A–C)

Reuses existing Fly `scanner-stream-worker` engine (`scanner-events.ts`, `scanner-event-book.ts`, `momentum-metrics.ts`, `lifecycle.ts`, late-session capture). No second scanner engine. UI: `BreakoutMomentumEvidence`, `scanner-events-display.ts`, Radar metrics columns.

### Penny Continuation (Workstream D)

| Piece | Path |
| --- | --- |
| Gated publisher | `capture-penny-continuation-from-v22.ts` + `PENNY_CONTINUATION_PUBLISH_ENABLED` |
| Delivery policy | `penny-continuation-radar-delivery-policy.ts` — maps bridge `p_market_data_feed_mode` / latency / stale telemetry → Penny `documented_delayed` or `near_real_time`; unknown/stale → fail closed |
| Verified evidence (consumer) | `penny-continuation-publisher-evidence.ts` — reads `promotion_reason.penny_publisher_verified_evidence` when present |
| Verified evidence (producer) | `src/lib/radar/penny-publisher-verified-evidence.ts` + `persist_v2.ts#resolvePromotionReasonPayload` — completed 5m/10m **minute-bar** windows only (no `volume_velocity_5m` / `participation_state`) |
| Persist parse | `penny-continuation-handoff-persist-parse.ts` — classifies `upsert_v1` `applied`/`reason` (inserted, updated, already_current, stale_generation, revoked, invalid_body) |
| Invalidation | `penny-continuation-handoff-invalidation.ts` + bridge `penny-continuation-handoff-lifecycle.ts` — revoke only on invalidation reason codes; `expire_stale_v1` after publish |
| Bridge defer hook | `radar-worker-bridge/handler.ts` after Radar publish |
| AM Inbox consumer | `useAmInboxPennyContinuationHandoffs`, `enrich-late-session-penny-badges.ts`, `LateSessionHandoffsList` badge |

**Default:** publisher **off**; SQL `20261112103000_penny_continuation_workflow_handoffs_v1.sql` still **not applied** in prod from Cursor.

**Data limitation:** When minute-bar history cannot satisfy CS1 + 10m windows, producer sets `promotion_reason.penny_publisher_evidence_limitation` (deferred_*). Publisher capture stays non-qualifying (`missing_row_evidence`) — deferred data capability, not synthetic qualification.

### Catalyst distribution (Workstream E)

| Piece | Path |
| --- | --- |
| Post-collector integration | `intel-distribution-post-collector.ts#runPostCollectorIntelDistribution` — batches of **25** across all eligible event IDs per run (no silent truncation) |
| Executable write path | `serve-bot.ts` → `http.ts#handleCatalystIntelRequest` → `runCollectorBot({ publicDistributionWriteClient })` → `distribution-bridge.ts#runIntelDistributionBatch` + `intel-distribution-public-write.ts` (**news / ir / events only**; SEC frozen) |
| Dry-run telemetry | `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` (default off) |
| Consumers | Existing `useCatalyst*` / platform context hooks unchanged |

## Production activation manifest (owner / Lovable — not executed from Cursor)

Preserve FINAL-03 → FINAL-05 activation backlog.

### SQL (ledger ID — owner confirms; do not guess)

| Migration | Purpose |
| --- | --- |
| `20261112103000_penny_continuation_workflow_handoffs_v1.sql` | Penny handoff table + RPCs (prerequisite for publisher/read) |
| Prior FINAL-05 `20261205160000_final05_account_newsletter_platform_v1.sql` | Unchanged backlog |

No new FINAL-06 SQL in this PR.

### Edge Functions (redeploy when bundle changes)

| Function | Notes |
| --- | --- |
| `radar-worker-bridge` | Penny capture defer + existing late-session path |
| `sync-catalyst-news` / `ir` / `sync-catalyst-company-events` | Intel bundle + service-role distribution write client wiring (write gate still off by default) |
| `sync-catalyst-sec` | Unchanged — **no** distribution write client |
| `sync-catalyst-events` | Backbone ingest unchanged |
| `get-pre-market-workspace` | AM Inbox reads penny RPC when migration applied |
| `sync-earnings-finnhub` | Earnings ranking already implemented — deploy only if fingerprint stale |

### Fly worker

Redeploy `services/scanner-stream-worker` when activating Penny producer (`penny_publisher_verified_evidence` on `promotion_reason` for sub-$1 regular-session symbols with sufficient minute-bar history).

### Configuration flags (default off)

| Variable | Effect |
| --- | --- |
| `PENNY_CONTINUATION_PUBLISH_ENABLED` | `1` / `true` enables post-publish Penny handoff upserts |
| `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` | Attaches distribution batch telemetry to intel collector runs |
| `CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED` | Explicit ops intent required **with** write gate for public upserts |
| `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED` | ISS-006 env write gate (unchanged) |
| Per-bot `CATALYST_INTEL_*_ENABLED` | Unchanged source activation |

### Vercel

AM Inbox Penny badge rendering (reads empty until RPC + publisher + migration live).

## Verification

```sh
npm run typecheck
npm run build
npm run integrity
npx vitest run src/lib/radar/__tests__/final-06-advanced-signals.test.ts src/lib/am-inbox
deno test supabase/functions/_shared/am-inbox/capture-penny-continuation-from-v22_test.ts supabase/functions/_shared/am-inbox/penny-continuation-radar-delivery-policy_test.ts supabase/functions/_shared/am-inbox/penny-continuation-handoff-persist-parse_test.ts supabase/functions/_shared/catalyst-intelligence/intel-distribution-post-collector_test.ts --allow-env
```