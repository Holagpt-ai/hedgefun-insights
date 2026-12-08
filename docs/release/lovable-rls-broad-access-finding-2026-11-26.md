# Lovable RLS finding — broad access (Nov 26–28, 2026)

**Reported during:** Catalyst Calendar V4 production activation attempt (post PR **#278** merge `5d458699`).

**Evidence retrieval:** **2026-11-28** (read-only; no new production queries or mutations in this batch).

**Lovable summary:** Critical — “Some access rules let everyone through.”

## Confirmed inventory (from retained Nov 26 report)

| Metric | Count | Notes |
| --- | --- | --- |
| Affected **tables** | **28** | Shared / market / intake surfaces (see TRUNCATE migration for exact names) |
| Broad RLS policies (report total on those tables) | **30** | **27** `SELECT` + **3** `INSERT` (intake) |
| Excessive **TRUNCATE** combinations | **56** | `anon` + `authenticated` × 28 tables |
| Full CRUD grant matrix + `PUBLIC` / `service_role` provenance | **Missing** from export | **Do not fabricate** |

**Owner instruction:** Do **not** run Lovable **Fix All**. Do **not** deduplicate `ticker_search` policies or redesign unrelated security in calendar recovery.

## Classification

| Class | Intent | This recovery batch |
| --- | --- | --- |
| A — Intentional public market-data read | Guest/authenticated read of published screener, radar, catalyst, movers | **Preserve** — no policy changes |
| B — Service-role operational writes | Edge sync, cron, worker upserts | Calendar: narrow `economic_*` grants only |
| C — Private authenticated user data | Journal, watchlist, billing, profile | **Out of scope** |
| D — Unauthorized anon write to private rows | Not confirmed in export | **Separate** if evidenced later |
| E — Excessive table **TRUNCATE** | Not required for read or intake | **Source prepared** in `20261128180000…`; **launch-security OPEN** until production apply or owner disposition (separate from Calendar activation) |

## Intentional policies to preserve (non-exhaustive)

- Public market-data reads; public scanner projections.
- Authenticated market intelligence (including Catalyst authenticated read boundary — guest uses RPC only after calendar migrations).
- Game data access; anonymous affiliate / contact intake (newsletter intake **remediated** — see ISS-066 / `20261208163000_batch32c_newsletter_subscribers_insert_containment_v1.sql`).
- Private/admin-only submission reads.

**Not in scope:** `ticker_search` policy deduplication; leaderboard identity projection review.

## Batch 3.2C remediation (Dec 8, 2026 — ISS-066)

| Item | Disposition |
| --- | --- |
| `newsletter_subscribers` anon/authenticated **INSERT** | **Confirmed defect** — forged `consent_at` / `consent_version` via PostgREST; **fixed in git** (policy drop + `REVOKE INSERT`); production apply owner-only |
| Controlled signup (`newsletter-welcome` / `newsletter-manage`) | **Preserved** — service_role Edge only; UI requires `consent: true` before invoke |
| Mailbox ownership verification | **Distinct** from marketing consent — submitting an email is **not** verified mailbox proof |
| Game leaderboard / season winner identifiers | **Deferred** hardening (intentional-access review; not in 3.2C) |
| Affiliate applications intake | **Deferred** (intentional anonymous INSERT policy retained) |
| Contact form intake | **Deferred** (validation/abuse controls separate batch) |
| Other eight assessed tables (no change in 3.2C) | **Preserve** Nov 28 dispositions |

## Relationship to calendar activation

1. **Creation-file ordering:** `20261126180000` and `20261126230000` required **GRANT-before-RLS** + in-file `service_role` narrow grants — **corrected in git** (production still unapplied).
2. **Singleton seed:** embedded `INSERT` **rejected** by executor — use `supabase/sql/calendar/economic_sync_status_singleton_init_v1.sql` or Edge upsert.
3. **TRUNCATE remediation:** **separate** migration and activation path from the five-file calendar sequence.

**Preserved checkpoints:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C, historical worker suspension, billing disabled, Finnhub economic **disabled**.