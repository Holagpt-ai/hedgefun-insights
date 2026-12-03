# Batch H.2 — Production activation handoff (owner / Lovable Cloud)

**Date:** 2026-12-03 (US ET)  
**GitHub `main` (H.2):** `9c15c25df7638b7e521e675a20319d120dafc317` (PR **#302** merge)  
**Lovable integration:** `1f8d7a65215c22abbc4d3ef23f2d9533f8694cb8` on `cursor/lovable-sync-from-main-20261024` (contains `9c15c25d`; alignment may advance tip)  
**Vercel production:** deployment SHA **`9c15c25d`**; live `https://stocksist.com/asset-manifest.json` → **`/assets/index-Bg3ft1nE.js`**, `index-DsX97Bj3.css`  
**Consolidated acceptance:** **deferred** until **H.3** deployed.

**Preserved:** H.1 Watchlist Edge **v362**; SQL ledger **76–78**; **Option B**; delayed-data; **1,147** profiles; campaign **halted**; run **#20** unauthorized; **ISS-051** OPEN; Finnhub economic **OFF**.

---

## Consolidated Lovable activation prompt (copy-paste)

**Project:** Stocksist — Supabase `zcjptaolpumhtlwhlemq` (Lovable Cloud).  
**Git:** Branch `cursor/lovable-sync-from-main-20261024` @ integration SHA containing **`9c15c25d`** (verify editor parity — **ISS-040**).

### Preconditions (all tracks)

- Confirm integration / editor commit **contains** GitHub `main` **`9c15c25d`**.
- **Do not** change secrets, Fly, DNS, or historical ingestion.
- **Do not** deploy functions outside the list below unless explicitly rolled back.
- Record **version id / submitted hash** for each Edge deploy before proceeding.

---

### A — AI Analyst (`chat`)

1. **Capture rollback:** Note current production `chat` **version id**, deployment timestamp, and submitted-source fingerprint (Lovable Edge UI). Prior git-oriented rollback reference: last approved deploy before H.2 (see **ISS-015** in `docs/DEPLOYMENT_STATUS.md`; version id **UNKNOWN** — must be recorded from Cloud before deploy).
2. **Deploy exactly one function:** `chat` from integration source at **`9c15c25d`** lineage (paths: `supabase/functions/chat/`, shared `ai-analyst`, request validation, stream terminal).
3. **Preserve:** auth middleware, entitlements, cost controls, historical handoff behavior, brave/search secrets as already configured.
4. **Do not** redeploy `analyze-watchlist-tickers-v2` (H.1 **v362** remains canonical unless regression).
5. **Smoke (owner):** malformed `messages` → **400**; incomplete stream → `incomplete_response` SSE + **no** persist of partial answer; catalyst movement question on MRVL — honest limitation when evidence thin.

**Rollback:** Redeploy saved prior `chat` version id only.

---

### B — SEC EDGAR ingestion (prepare only; ordered activation)

**Migration (isolated):** `supabase/migrations/20261204130000_resume_sec_edgar_reset_failures_v1.sql`  
**Do not** reapply ledger **76–78**, Calendar V4, or other SQL.

1. **Pre-resume evidence (required):** Export from `sec_edgar_sync_state` + last **20** `sec_edgar_sync_runs`: `ingestion_paused`, `ingestion_pause_reason`, `ingestion_paused_at`, `consecutive_failures`, last error classes.
2. **Apply SQL:** **only** `20261204130000` in Lovable SQL UI. Confirm function `resume_sec_edgar_ingestion_v1` — **SECURITY DEFINER**, `search_path = public`, **`service_role` execute only** (no `anon` / `authenticated`).
3. **Edge:** Redeploy `sync-sec-edgar-filings` from H.2 source when ready (no other Edge in this track).
4. **Write gate:** Set `SEC_EDGAR_WRITE_ENABLED=true` on **`sync-sec-edgar-filings`** only when owner authorizes write mode.
5. **Bounded sequence:**  
   - `POST` `{"mode":"dry_run"}` — confirm no `CHECKPOINT_GAP`, `ingestion_paused` false after controlled resume.  
   - Single `POST` `{"mode":"write"}` — verify `last_success_at` + accession rows.  
   - **Only after successful bounded write:** re-enable pg_cron **job 52** (`*/30 * * * *` UTC) with existing `sec_edgar_sync_cron_should_invoke_v1()` ET guard — **not** before bounded sync completes.
6. **Resume RPC (when justified):** `SELECT resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings');` via **service_role** after pause root cause fixed. Clears `consecutive_failures` per H.2 migration.

**Rollback:** `ingestion_paused=true`, `ingestion_pause_reason='manual'`; unset `SEC_EDGAR_WRITE_ENABLED`; unschedule cron if re-enabled.

---

### C — Economic calendar (prepare only)

1. **Edge:** Deploy `sync-economic-calendar` from H.2 source (gov BLS/Fed ingest already in git).
2. **Bounded run (once):** `POST /functions/v1/sync-economic-calendar` with service role / `SYNC_SECRET`; default window or Nov–Dec 2026 acceptance window. Confirm `economic_sync_status` + UI month **ready**. Idempotent repeat.
3. **Do not** reapply Calendar V4 migrations **0068–0072** (already on ledger).
4. **Recurring (after bounded success):** Schedule **09:05 America/New_York** via **DST-aware** pattern — hourly UTC (or 15m) trigger + Edge/SQL gate at NY minute **545** on weekdays (see `docs/release/batch-h2-economic-calendar-recurring-activation-v1.md`). **Not** `5 9 * * *` UTC.
5. **Finnhub:** Keep `FINNHUB_ECONOMIC_ENABLED` **not** `true`.

**Rollback:** Unschedule cron; prior rows preserved.

---

## Owner authorizations required

| # | Authorization |
| --- | --- |
| 1 | Lovable **pull** integration @ SHA containing `9c15c25d` |
| 2 | **`chat`** Edge deploy (ISS-015 unblock) |
| 3 | SQL apply **`20261204130000`** only |
| 4 | SEC `SEC_EDGAR_WRITE_ENABLED` + dry_run/write + optional resume RPC |
| 5 | SEC cron job **52** re-enable (post bounded write) |
| 6 | `sync-economic-calendar` deploy + one bounded POST |
| 7 | Economic recurring schedule (ET-gated) — post bounded ingest |

## Genuine blockers

- **ISS-015:** Production `chat` rollback **version id** not recorded in git — owner must capture from Lovable before deploy.
- **ISS-040:** Editor SHA vs integration Git — independent verify after pull.
- **ISS-051:** npm audit highs — security disposition unchanged; not a deploy blocker for H.2 owner prompt.
- **SEC / economic:** No production ingest until owner runs sequences above; pause reason + failure evidence mandatory before SEC resume.

## Workspace sync notes (Cursor)

- **Main:** `9c15c25d` (PR #302 merged).
- **Lovable forward-sync:** GitHub Actions run **`47204724721`** failed on `SESSION_HANDOFF` merge conflict; resolved via integration merge + doc alignment (integration tip **`1f8d7a65`**).
- **No** SQL, Edge, cron, or ingestion executed from Cursor.

## Next

**Batch H.3** — Market & Historical Intelligence (development). Consolidated production acceptance after H.3 deploy per owner policy.