# Catalyst Calendar V4 — production activation (Lovable Cloud only)

**GitHub `main`:** PR **#278** merged @ **`5d45869905cdf77c5abe9d85f7ab660214797417`**; recovery PR **#279**; database-security recovery corrects creation-file ordering on **`main`** after PR **#285** @ **`547da36923e4e7b4b05f2678351e427da11e8b4c`**.

**Activation status:** Lovable **Nov 26** stopped before SQL (ledger ambiguity + **two creation migrations** using RLS-before-GRANT ordering + missing in-file `service_role` grants + rejected embedded singleton `INSERT`). **No** calendar migrations applied; **no** Edge deploy. **Source corrected** (GRANT-before-RLS, narrow grants, separate singleton init). **Isolated calendar-only apply remains owner/Lovable authorized** — correcting git does not prove executor acceptance.

**Lovable DDL safeguard contract (creation files):** `CREATE TABLE` → **`GRANTS`** → **`ENABLE ROW LEVEL SECURITY`** → **`POLICIES`**. Steps **1** and **3** embed `service_role` `SELECT, INSERT, UPDATE` and explicit `REVOKE DELETE, TRUNCATE` — **not** `GRANT ALL`.

**Do not** from Cursor or CI: `supabase db push`, apply-all-pending, ledger repair, blind replay, database reset, or production Edge deploy.

**Do not** let unrelated historical ledger gaps (Layer C direct SQL, AM Inbox ACL direct SQL, etc.) **automatically block** calendar apply when each calendar object is **independently verified** absent or matching git definitions below.

---

## 1. Migration execution sequence (exact order)

| Step | File | Purpose |
| --- | --- | --- |
| 1 | `20261126180000_economic_events_calendar.sql` | `economic_events` + RLS public read |
| 2 | `20261126220000_catalyst_events_public_calendar_read_v1.sql` | Revoke anon `catalyst_events` SELECT; baseline RPC |
| 3 | `20261126230000_economic_sync_status_v1.sql` | Sync coverage singleton |
| 4 | `20261126240000_public_catalyst_calendar_pagination_v1.sql` | Paginated JSON RPC + `ce.id` tie-breaker |
| 5 | `20261126250000_economic_calendar_service_role_grants_v1.sql` | **Idempotent** privilege reassertion (environments that applied pre-recovery DDL only) |

**Five** files only for **Calendar V4**. **No** unrelated pending migration replay. **Do not** include `20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql` in the same bounded transaction unless owner separately authorizes TRUNCATE remediation.

### Migration compatibility (checksum / multi-environment)

| Environment state | Action |
| --- | --- |
| **Production (Nov 26 evidence):** calendar versions **absent** from ledger; catalog objects **absent** | Apply **L2** files **1→5** in order after §2 state machine |
| **Never applied anywhere** | Use current git contents; no ledger fabrication |
| **Applied old checksum** of `20261126180000` / `20261126230000` (RLS-before-GRANT, incomplete revokes) | **Do not** re-run edited creation files automatically. Apply **only** step **5** (`20261126250000`) as **forward-only** privilege correction (`REVOKE ALL` → narrow `GRANT` + `REFERENCES`/`TRIGGER`/`MAINTAIN` on PG17+). Re-verify with pgTAP. |
| **Partial apply** (table exists, grants wrong) | Step **5** + §2.2 grant queries; **no** blanket replay |

If `has_table_privilege` still shows excess rights after step **5**, record **role inheritance** or **`PUBLIC`** dependency — **do not** broaden to `GRANT ALL` or schema-wide revoke.

**Never** mark ledger rows applied without Lovable recording execution. **Never** delete or edit historical ledger entries from git.

### Singleton `economic_sync_status` (id = 1)

| Path | When |
| --- | --- |
| **A — Runtime (preferred)** | First authorized `POST` `sync-economic-calendar` upserts `id = 1` (`sync-economic-calendar/index.ts`) |
| **B — Owner SQL (optional pre-seed)** | `supabase/sql/calendar/economic_sync_status_singleton_init_v1.sql` in a **separate** owner-approved session **after** migration **3** |

Embedded `INSERT` was **removed** from migration **3** because Lovable rejected DML in the creation migration. **Do not** disguise DML inside DDL. `GET` tolerates missing row (`maybeSingle`).

### Required privileges after step 5

| Table | `anon` | `authenticated` | `service_role` |
| --- | --- | --- | --- |
| `economic_events` | SELECT | SELECT | SELECT, INSERT, UPDATE |
| `economic_sync_status` | SELECT | SELECT | SELECT, INSERT, UPDATE |
| `catalyst_events` | **no** SELECT | per existing Catalyst Intelligence RLS | per existing ops grants |

RLS **stays enabled** on `economic_*` tables. **No** DELETE/TRUNCATE for `service_role` on economic tables (not required for upsert sync).

---

## 2. Per-migration state machine (before apply)

For **each** file above, classify production **before** executing:

| State | Meaning | Action |
| --- | --- | --- |
| **L0** | Ledger row exists **and** catalog matches git | **Skip** re-apply; run post-checks only |
| **L1** | Ledger row exists **but** catalog differs | **Stop** — document drift; owner decides repair (do not auto-replay) |
| **L2** | Ledger row **missing**, object **missing** | **Apply** file in bounded transaction |
| **L3** | Ledger row **missing**, object **exists** and matches git | **Do not** re-run DDL; **do not** fabricate ledger entry; record **executed outside ledger** in ops notes |
| **L4** | Ledger row **missing**, object **exists** and **differs** | **Stop** — manual reconcile; calendar-only forward fix if owner approves |

Historical discrepancies elsewhere (e.g. Layer C `20261116153000` applied direct SQL **outside** ledger) **do not** change L0–L4 for calendar files unless the **same** object is involved.

### 2.1 Ledger read (read-only)

```sql
SELECT version, name
FROM supabase_migrations.schema_migrations
WHERE version LIKE '20261126%'
ORDER BY version;
```

### 2.2 Object fingerprint queries (read-only)

**Tables**

```sql
SELECT 'economic_events' AS obj, to_regclass('public.economic_events') IS NOT NULL AS exists;
SELECT 'economic_sync_status' AS obj, to_regclass('public.economic_sync_status') IS NOT NULL AS exists;
```

**Columns (economic_events — must match git, not name-only)**

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'economic_events'
ORDER BY ordinal_position;
```

Expect **17** columns including `dedupe_key`, `event_date`, `fetched_at` (not null).

**Singleton table (economic_sync_status)**

```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'economic_sync_status'
ORDER BY ordinal_position;
```

Expect `id smallint` with check `id = 1` via `pg_constraint`.

**Constraints (economic_events)**

```sql
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.economic_events'::regclass
  AND conname = 'economic_events_importance_check';
```

**RLS enabled**

```sql
SELECT c.relname, c.relrowsecurity
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('economic_events', 'economic_sync_status');
```

Expect **`relrowsecurity = true`** on both.

**RLS policies (definition, not name-only)**

```sql
SELECT tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('economic_events', 'economic_sync_status')
ORDER BY tablename, policyname;
```

Expect: `economic_events_public_read`, `economic_sync_status_public_read` — `cmd = SELECT`, roles include `anon` and `authenticated`, `qual` is `true` / `(true)`, **no** `WITH CHECK` write policies on economic tables.

**Catalyst guest read**

```sql
SELECT has_table_privilege('anon', 'public.catalyst_events', 'SELECT') AS anon_catalyst_select;
```

Expect: **`f`** after migration 2+4.

**RPC (after migration 4)**

```sql
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'public_catalyst_calendar_range_v1';
```

Expect identity args: `p_from date, p_to date, p_limit integer, p_offset integer` and return type `jsonb`.

**Effective table privileges (after step 5 — catalog + inheritance)**

```sql
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('economic_events', 'economic_sync_status')
  AND grantee IN ('anon', 'authenticated', 'service_role')
ORDER BY table_name, grantee, privilege_type;
```

Approved matrix per table:

| Grantee | Allowed `privilege_type` values only |
| --- | --- |
| `anon` | `SELECT` |
| `authenticated` | `SELECT` |
| `service_role` | `SELECT`, `INSERT`, `UPDATE` |

```sql
-- Effective checks (preferred for inheritance)
SELECT has_table_privilege('anon', 'public.economic_events', 'TRUNCATE') AS anon_econ_trunc;
SELECT has_table_privilege('service_role', 'public.economic_events', 'DELETE') AS sr_econ_del;
SELECT has_table_privilege('authenticated', 'public.catalyst_events', 'SELECT') AS auth_catalyst_sel;
SELECT has_table_privilege('anon', 'public.catalyst_events', 'SELECT') AS anon_catalyst_sel;
```

Post-apply pgTAP: `supabase/tests/database/economic_calendar_privileges_v1.test.sql`.

### 2.3 Match criteria (L0 / L2 / L3)

- **Migration 1:** column list + indexes + `economic_events_importance_check` + **RLS on** + policy **definition** `economic_events_public_read` + privilege matrix above.
- **Migration 2:** `anon` lacks **effective** `SELECT` on `catalyst_events`; `authenticated` **retains** direct `SELECT`.
- **Migration 3:** `economic_sync_status` columns + **RLS on** + policy definition + privileges; row `id = 1` via path **A** or **`supabase/sql/calendar/economic_sync_status_singleton_init_v1.sql`** (**B**).
- **Migration 4:** RPC identity args **four** + return `jsonb`; `GRANT EXECUTE` to `anon, authenticated`; paginated `ORDER BY` includes `ce.id`.
- **Migration 5:** forward-only `REVOKE ALL` / narrow `GRANT` if ledger already has older checksum of steps **1** or **3**.

---

## 3. Bounded apply procedure (Lovable)

**Preconditions**

- Owner approval for **calendar-only** SQL.
- Read-only pass: document L0–L4 for all **five** files.
- `statement_timeout = '120s'` per transaction.
- **One transaction per file** when applying L2 states.

**Order**

1. Apply steps **1 → 4** only for files in **L2** (skip L0/L3 with evidence).
2. Apply step **5** when steps **1 and 3** are L0 or L3-verified (tables must exist).
3. **Never** apply full pending migration queue.

**Post-execution verification (same session)**

- Re-run §2.2 fingerprint queries.
- Run pgTAP `economic_calendar_privileges_v1.test.sql` (economic matrix) when isolated PostgreSQL is available — **distinct from** Vitest static contract tests.
- Deploy **only** `sync-economic-calendar` Edge (§5) after SQL succeeds.

**Compatibility:** Do **not** re-grant anon `SELECT` on `catalyst_events`. Authenticated Catalyst Intelligence keeps direct table reads under existing RLS.

---

## 4. Access verification (roles)

**Anonymous**

- `SELECT public.public_catalyst_calendar_range_v1('2026-11-01', '2026-11-30', 500, 0)` → JSON with `rows`, `total_count`, `coverage_incomplete`.
- Direct `SELECT` on `catalyst_events` → **permission denied**.
- `SELECT` on `economic_events` / `economic_sync_status` → **allowed** (read-only).
- `INSERT` / `UPDATE` on economic tables → **denied**.

**Authenticated**

- Catalyst Intelligence / `useCatalystEvents`: direct `catalyst_events` (**unchanged**).
- Homepage + `/calendar`: RPC only.
- `INSERT` / `UPDATE` on economic tables without service role → **denied**.

**Service role (Edge sync)**

- Upsert to `economic_events` and `economic_sync_status` → **succeeds** after migration 5.

---

## 5. Economic provider entitlement

1. Deploy `sync-economic-calendar` **after** SQL steps succeed.
2. **GET** (public): cached `economic_sync_status` + US catalog — **does not call Finnhub**.
3. **POST** with `{"verify_only":true}` and `Authorization: Bearer <SYNC_SECRET or service role>` — **Finnhub entitlement probe only** (not GET).
4. Keep `FINNHUB_ECONOMIC_ENABLED` **false** until commercial redistribution is confirmed.
5. With Finnhub disabled, **POST** sync ingests US government schedules into `economic_events`. Response may include `partial_coverage`; **502 + `ok: false`** when all sources fail.
6. Enable Finnhub only after successful `verify_only` and owner sign-off.

---

## 6. Edge deploy

- **Only** `sync-economic-calendar`.
- Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional `SYNC_SECRET`, optional `FINNHUB_API_KEY`, optional `FINNHUB_ECONOMIC_ENABLED`.

---

## 7. Initial bounded sync

```http
POST /functions/v1/sync-economic-calendar
Authorization: Bearer <SYNC_SECRET or service role>
Content-Type: application/json

{"from":"2026-11-01","to":"2026-11-30"}
```

- Success: `ok: true`, `sync_status_persisted: true` on response; GET shows updated `sync_status`.
- `sync_status_persist_failed` in logs → treat as **failed** ingest even if rows partially upserted (usually missing `service_role` grants from steps **1/3/5**).

---

## 8. Lovable security finding (retrieved 2026-11-28; read-only evidence)

| Metric | Value |
| --- | --- |
| Named tables in report | **28** |
| Broad RLS policies on those tables (report total) | **30** |
| Of which **SELECT** policies | **27** |
| Of which **INSERT** policies (anonymous intake) | **3** |
| Excessive **TRUNCATE** combinations (`anon` + `authenticated` × 28 tables) | **56** |
| Complete CRUD privilege matrix in export | **Not retained** — do not fabricate |

**Do not** run Lovable **Fix All**.

**Launch-security requirement:** excessive **TRUNCATE** on `anon` / `authenticated` remains **OPEN** until `20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql` is applied **or** owner explicitly dispositions the finding. Calendar five-file activation is **separately authorizable** and does **not** close TRUNCATE remediation.

**Separate migration:** `20261128180000_revoke_anon_authenticated_truncate_shared_data_v1.sql` — `REVOKE TRUNCATE` only for `anon` and `authenticated` on the **28** named tables.

**Post-apply verification:** `supabase/tests/database/truncate_remediation_privileges_v1.test.sql` (all **56** effective denials via catalog). If inheritance leaves TRUNCATE effective, **stop** and record dependency.

**Executor note:** corrected git source does **not** prove Lovable accepts GRANT-before-RLS or rejects `GRANT ALL` demands — record any platform blocker without broadening privileges.

Detail: `docs/release/lovable-rls-broad-access-finding-2026-11-26.md`.

---

## 9. Recovery

| Symptom | Action |
| --- | --- |
| Lovable stops on ledger ambiguity | Use §2 state machine; apply **five** calendar files individually |
| Guest calendar empty | Verify migrations 2 + 4; RPC EXECUTE |
| `sync_status_persist_failed` | Verify grants on steps **1/3/5**; run singleton path **B** if pre-seed required |
| Lovable rejects migration DDL order | Confirm git recovery SHA; must be GRANT-before-RLS |
| Executor still requires `GRANT ALL` | **Stop** — record platform blocker; do **not** broaden to ALL |
| Finnhub 403 | Keep `FINNHUB_ECONOMIC_ENABLED` false; US government POST |
| Summary counts work, guest calendar empty | Expected until RPC applied |

---

## 10. Out of scope

- Fly, scanner Edge, Layer C replay, historical worker, DNS, Vercel prod merge, cron, secrets.
- **Preserved:** scanner **v530**, Radar **v50**, Option B **ON**, Layer C activated state, historical worker suspension.