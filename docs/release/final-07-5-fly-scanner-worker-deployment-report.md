# FINAL-07.5 — Fly scanner worker deployment (executed)

**Executed:** 2026-12-06 ~17:05–17:07 UTC  
**Source SHA:** `db14c713871304698c042814b14bf287e863f7ad` (GitHub `main`, PR #313 merged)  
**Worktree:** `C:\Projects\Hedgefun-fly-deploy-07-5` (detached at source SHA)  
**App:** `stocksist-radar-v22-worker`

## Pre-deployment

| Item | Value |
| --- | --- |
| Fly release | **v50** |
| Image | `deployment-01M7QXBMQERTR1FCQZVCT4V00M` |
| Machine | `8e4192a73d09e8` (iad) **started** |
| Rollback reference (verified) | **v50** / `deployment-01M7QXBMQERTR1FCQZVCT4V00M` |

## Deployment

```bash
fly deploy . -a stocksist-radar-v22-worker --config fly.radar.toml --dockerfile services/scanner-stream-worker/Dockerfile
```

**Result:** **SUCCESS** (rolling update; smoke checks passed)

| Item | Value |
| --- | --- |
| New release | **v51** |
| New image | `deployment-01M9652AQDPDSKT69HHYQWN4A7` |
| Manifest digest | `sha256:5ee8f961e27de43f205e038eebb425fbc9cec2dda19329121b5142e241f09f17` |
| Machine | `8e4192a73d09e8` **started** (version **51**) |

## Post-deploy acceptance (closed market — Sunday)

- **Startup:** `listening` port 8080; `radar_lease_acquired`; WebSocket `realtime` auth sent.
- **Bridge:** `bridge_request` outcomes **ok**, `http_status` **200** — `get_52w_state`, `acquire_lease`, `heartbeat_lease`, `get_calendar`, `publish_candidates_v2`, `append_daily_volume_history` (pre-restart tail).
- **Health (`/health`):** `status: degraded` (closed-session / no provider events — `active_symbol_count: 0`, `last_provider_event_at: null`); `last_error_code: null`; `lease_held: true`; `market_feed.connection_state: subscribed`; no persist failure codes.
- **Crash loop:** none after v51 start (expected SIGTERM during rolling replace).
- **Penny publication:** no log evidence of handoff publish activation; gates unchanged (no Fly secret/env edits).

## Immediate rollback (if regression)

Redeploy previous image:

- **v50** — `deployment-01M7QXBMQERTR1FCQZVCT4V00M`  
- Secondary: **v49** — `deployment-01M7JK8SMFV0RP648PH6VBDN4G`

## Protected scope

No SQL, Edge, Lovable publish, MCP, cron, secrets, historical workers, or feature-gate enables from this assignment.

## Pending

Natural market-session acceptance (live tape, persistence under load, delayed-data policy under RTH) — **not claimed** on 2026-12-06 (Sunday).