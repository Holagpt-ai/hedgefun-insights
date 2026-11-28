# Lovable RLS finding — broad access (Nov 26–28, 2026)

**Reported during:** Catalyst Calendar V4 production activation attempt (post PR **#278** merge `5d458699`).

**Evidence retrieval:** **2026-11-28** (read-only; no new production queries or mutations in this batch).

**Lovable summary:** Critical — “Some access rules let everyone through.”

## Confirmed inventory (from retained Nov 26 report)

| Metric | Count | Notes |
| --- | --- | --- |
| Affected **tables** | **28** | Shared / market / intake surfaces (see TRUNCATE migration for exact names) |
| Broad **SELECT** RLS policies | **30** | Mostly **intentional** public market-data and scanner projections |
| Excessive **TRUNCATE** on `anon` + `authenticated` | **56** | **2 per table** across the 28 tables |
| Full CRUD grant matrix + `PUBLIC` / `service_role` provenance | **Missing** from export | **Do not fabricate** |

**Owner instruction:** Do **not** run Lovable **Fix All**. Do **not** deduplicate `ticker_search` policies or redesign unrelated security in calendar recovery.

## Classification

| Class | Intent | This recovery batch |
| --- | --- | --- |
| A — Intentional public market-data read | Guest/authenticated read of published screener, radar, catalyst, movers | **Preserve** — no policy changes |
| B — Service-role operational writes | Edge sync, cron, worker upserts | Calendar: narrow `economic_*` grants only |
| C — Private authenticated user data | Journal, watchlist, billing, profile | **Out of scope** |
| D — Unauthorized anon write to private rows | Not confirmed in export | **Separate** if evidenced later |
| E — Excessive table **TRUNCATE** | Not required for read or intake | **Remediated in git** via `20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql` (independent production authorization) |

## Intentional policies to preserve (non-exhaustive)

- Public market-data reads; public scanner projections.
- Authenticated market intelligence (including Catalyst authenticated read boundary — guest uses RPC only after calendar migrations).
- Game data access; anonymous affiliate / newsletter / contact intake.
- Private/admin-only submission reads.

**Not in scope:** `ticker_search` policy deduplication; leaderboard identity projection review.

## Relationship to calendar activation

1. **Creation-file ordering:** `20261126180000` and `20261126230000` required **GRANT-before-RLS** + in-file `service_role` narrow grants — **corrected in git** (production still unapplied).
2. **Singleton seed:** embedded `INSERT` **rejected** by executor — use `supabase/sql/calendar/economic_sync_status_singleton_init_v1.sql` or Edge upsert.
3. **TRUNCATE remediation:** **separate** migration and activation path from the five-file calendar sequence.

**Preserved checkpoints:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C, historical worker suspension, billing disabled, Finnhub economic **disabled**.