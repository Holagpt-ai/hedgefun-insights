# Batch G.1 — launch defect corrections (interim acceptance)

**Base:** GitHub `main` `d2d84dd330fdbb8a548d1a6556072a4186cfcdc7` (PR **#299** merged + activated)  
**Deadline:** 2026-12-05  
**Scope:** P0/P1 defects from Lovable 2026-12-03 interim acceptance — **no** production SQL/Edge from Cursor.

## Production activation baseline (preserved)

| Item | Value |
| --- | --- |
| GitHub `main` | `d2d84dd330fdbb8a548d1a6556072a4186cfcdc7` |
| Lovable integration | `69b963ab7ee2df642ccf1274f379ff8b19815598` |
| Lovable editor (reported) | `1557b3f9` (owner verify) |
| SQL ledger | **76**, **77** (`20261203153000` radar/AH safe-delete) |
| Edge fingerprints (reported) | `sync-screener-data` `05fd9acc…c0d0`; `analyze-watchlist-tickers-v2` `d090607e…2a97` |
| Scanner post-activation | **6** successful publications (owner-reported) |
| After-Hours | transcription deviation noted in acceptance — **no new AH engine** in G.1 |
| Behavior profiles | **1,147** preserved |
| Historical campaign | halted; run **#20** unauthorized |

**Natural-session acceptance** (ISS-034 / ISS-044 / ISS-049 / authenticated UI) **still outstanding** after this PR.

## Defect disposition

| ID | Fix |
| --- | --- |
| P0 Calendar crash | `snapshot-observation-time.ts` + `CalendarPinnedIntelligence` — validate Polygon `updated` via `polygonSnapshotFieldToMs`; no invented timestamps |
| P0 Newsletter fiction | Removed fabricated index/news mock; honest format-preview copy only |
| P0 TRUNCATE ×43 | `20261204120000_revoke_anon_authenticated_truncate_private_tables_v2.sql` — 43-table manifest (disjoint from v1 ×28) |
| P1 Public screener dashes | Anonymous rows use existing `market-data` snapshot overlay (`getTickerSnapshot`) |
| P1 Mobile stock overflow | `min-w-0` / `max-w-full` on stock detail + chart width cap (no site-wide `overflow-x: hidden`) |
| Float / turnover | **Disclosed limitation** — `formatScreenerVerifiedFreeFloat` already returns honest Unavailable; no fake values or new ingestion |

## Owner deploy after merge

1. **Vercel** — frontend only (calendar, newsletter, screener, stock layout).
2. **Lovable SQL** — `20261204120000_revoke_anon_authenticated_truncate_private_tables_v2.sql` forward-only (do **not** re-run v1 or v1 bundle indiscriminately).
3. **No** Edge redeploy required for G.1 unless owner chooses bundle deploy.

## Dependency security (reconciled)

Cursor `npm audit`: **8 high, 10 moderate** (toolchain + SPA transitives). Lovable **0** reflects production dependency scan scope, not contradiction.

Launch disposition unchanged from Batch G: no `--force`, no React Router 7.x without owner approval. MCP SDK highs = dev-only; `react-router-dom` 6.x highs = SPA runtime with major-only fix path.