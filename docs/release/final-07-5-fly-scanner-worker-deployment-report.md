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

**Scope:** Closed-session health and post-**v51** startup only. **Not** full production persistence acceptance.

### Pre-restart tail (still **v50** process — do not attribute to v51)

Before machine replace (~`2026-12-06T17:06:07Z`–`17:06:10Z` UTC), **v50** logs showed `bridge_request` **ok** / **200** for high-volume actions such as `append_daily_volume_history` and `heartbeat_lease`. This confirms bridge connectivity for the **prior** release only.

### Confirmed post-**v51** startup (after Firecracker restart ~`17:06:31Z` UTC)

- **Startup:** `listening` port 8080; WebSocket `realtime` auth sent.
- **`radar_lease_acquired`** after `acquire_lease` **200**.
- **Bridge (v51):** `get_52w_state`, `acquire_lease`, `heartbeat_lease`, `get_calendar`, `publish_candidates_v2` — all **ok** / **200** with fresh `request_id` values after restart.
- **Health (`/health`):** `status: degraded` (closed session — `active_symbol_count: 0`, `last_provider_event_at: null`); `last_error_code: null`; `lease_held: true`; `connection_state: subscribed`; no persist failure codes.
- **Crash loop:** none after v51 start (expected SIGTERM during rolling replace).
- **Penny publication:** no handoff publish activation; gates unchanged (no Fly secret/env edits).

## Immediate rollback (if regression)

Redeploy previous image:

- **v50** — `deployment-01M7QXBMQERTR1FCQZVCT4V00M`  
- Secondary: **v49** — `deployment-01M7JK8SMFV0RP648PH6VBDN4G`

## Protected scope

No SQL, Edge, Lovable publish, MCP, cron, secrets, historical workers, or feature-gate enables from this assignment.

## Pending

Natural market-session acceptance (live tape, persistence under load, delayed-data policy under RTH) — **not claimed** on 2026-12-06 (Sunday).