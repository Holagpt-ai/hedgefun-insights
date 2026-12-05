# FINAL-06 — Advanced Scanner, Momentum Radar & Catalyst Intelligence

**Branch:** `cursor/final-06-advanced-market-intelligence`  
**Base `main`:** `73498b03d1c027a13eee323bf0e65f8ebc7a01d1` (PR **#310** FINAL-05 merged)  
**PR:** *(open at push)*

## Completed in source

### Advanced momentum & volume (Workstreams A–C)

Reuses existing Fly `scanner-stream-worker` engine (`scanner-events.ts`, `scanner-event-book.ts`, `momentum-metrics.ts`, `lifecycle.ts`, late-session capture). No second scanner engine. UI: `BreakoutMomentumEvidence`, `scanner-events-display.ts`, Radar metrics columns.

### Penny Continuation (Workstream D)

| Piece | Path |
| --- | --- |
| Gated publisher | `capture-penny-continuation-from-v22.ts` + `PENNY_CONTINUATION_PUBLISH_ENABLED` |
| Bridge defer hook | `radar-worker-bridge/handler.ts` after Radar publish |
| AM Inbox consumer | `useAmInboxPennyContinuationHandoffs`, `enrich-late-session-penny-badges.ts`, `LateSessionHandoffsList` badge |

**Default:** publisher **off**; SQL `20261112103000_penny_continuation_workflow_handoffs_v1.sql` still **not applied** in prod from Cursor.

### Catalyst distribution (Workstream E)

| Piece | Path |
| --- | --- |
| Post-collector dry-run | `intel-distribution-post-collector.ts` + `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` |
| Existing bridge | `distribution-bridge.ts` (writes still need `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED`) |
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
| `sync-catalyst-news` / `sec` / `ir` / `events` / `company-events` | Intel bot bundle includes distribution dry-run telemetry |
| `sync-catalyst-events` | Backbone ingest unchanged |
| `get-pre-market-workspace` | AM Inbox reads penny RPC when migration applied |
| `sync-earnings-finnhub` | Earnings ranking already implemented — deploy only if fingerprint stale |

### Fly worker

`services/scanner-stream-worker` — redeploy when owner authorizes; advanced event detection already in engine source.

### Configuration flags (default off)

| Variable | Effect |
| --- | --- |
| `PENNY_CONTINUATION_PUBLISH_ENABLED` | `1` / `true` enables post-publish Penny handoff upserts |
| `CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED` | Attaches dry-run distribution summary to intel bot runs |
| `CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED` | Existing ISS-006 write gate (unchanged) |
| Per-bot `CATALYST_INTEL_*_ENABLED` | Unchanged source activation |

### Vercel

AM Inbox Penny badge rendering (reads empty until RPC + publisher + migration live).

## Verification

```sh
npm run typecheck
npm run build
npm run integrity
npx vitest run src/lib/radar/__tests__/final-06-advanced-signals.test.ts src/lib/am-inbox
deno test supabase/functions/_shared/am-inbox/capture-penny-continuation-from-v22_test.ts --allow-env
```