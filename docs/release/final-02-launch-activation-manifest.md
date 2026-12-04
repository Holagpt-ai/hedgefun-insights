# FINAL-02 — consolidated launch activation manifest (intent)

**Prepared by:** FINAL-01 engineering batch (`cursor/final-01-launch-completion`)  
**GitHub main baseline:** `a019ffdc7c0bfad68dd040a96e82e10484c97fd1` (includes PR **#306**; SEC recovery source only — **deploy deferred post-launch**).  
**Activation owner:** Lovable Cloud + Vercel (no Cursor production apply/deploy).

## Deployment order

1. **GitHub → Lovable** forward-sync integration to FINAL-01 merge SHA (when merged).
2. **Supabase Edge** (Lovable Cloud) — deploy only functions with changed closure hashes vs production (see table).
3. **Vercel** — production deploy from merged `main` SHA.
4. **Bounded historical** — run `scripts/historical/final-01-bounded-launch-freshness.ps1` (preflight + `PROFILE_*` caps; optional `PROFILE_AFTER_SECURITY_ID` resume); expand only after JSON verification. **Do not** run from Cursor against production without owner authorization.
5. **Acceptance** — scanner natural session matrix (ISS-034), authenticated UI checklist (ISS-025/047/048), delayed-copy visual (ISS-038).

## SQL migrations

| Migration | Apply in FINAL-02? | Notes |
| --- | --- | --- |
| Ledger **76–85** | **No** | Already applied; do not replay. |
| New FINAL-01 migrations | **None in FINAL-01** | No schema change authorized in engineering batch. |

## Edge functions (deploy when source hash changes)

| Function | FINAL-01 change | FINAL-02 deploy |
| --- | --- | --- |
| `sync-screener-data` | ISS-034 session-kind publish guard | **Yes** |
| `recover-sec-edgar-gap` | **No new changes** (PR #306 merged; post-launch) | **No** — SEC frozen |
| All other edges | Unchanged in FINAL-01 | **No** unless hash drift |

## Fly

| Worker | FINAL-02 |
| --- | --- |
| `stocksist-radar-v22-worker` | **No** redeploy (preserve v50 unless ISS-049 evidence mandates) |
| Historical backfill job | **No** campaign run **#20** |

## Vercel

- Deploy SPA from FINAL-01 merge SHA (**React Router 7.18.7**, **Vite 6.4.6** build; Catalyst SEC coverage notice; continuity elsewhere).

## Environment / secrets

- No new secrets in FINAL-01.
- Preserve `SCREENER_ALLOW_DEGRADED_GAPPERS_PUBLISH` (Option B), delayed-data flags, Finnhub economic OFF.

## Rollback references

- **Git:** prior `main` `a019ffdc` parent or tagged pre-FINAL-01 merge SHA.
- **Edge:** redeploy prior `sync-screener-data` revision from Lovable version history.
- **Vercel:** instant rollback to prior production deployment.

## Production acceptance criteria

- Opening-bell / regular-session scanner publishes do not return `session_kind_drift` without retaining prior generation.
- Six-tab publication with Option B; verified float overlay unchanged.
- Catalyst page shows SEC pause disclosure.
- SEC ingestion remains paused; resume RPC uncalled.
- Historical bounded script completes without campaign mutation.

## SEC recovery (post-launch track)

- Redeploy `recover-sec-edgar-gap` from PR **#306** only after core launch acceptance.
- Resume partitions from **2026-10-27**; preserve **1/39** and Oct 26 writes (**ISS-052**).