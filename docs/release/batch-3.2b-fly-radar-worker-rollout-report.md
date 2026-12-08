# Batch 3.2B — Fly radar worker production rollout (executed)

**Executed:** 2026-12-08 ~21:50–21:53 UTC  
**Approved source SHA:** `f4d3c4e1ab4b33b657f16d096237c8a0f05db6be` (GitHub `main`, PR **#316** — ISS-060 `barRetentionMs` **18m**)  
**App:** `stocksist-radar-v22-worker`  
**Worktree:** `C:\Projects\Hedgefun-batch218` (detached at source SHA)

## Pre-flight (correction not already live)

| Check | Result |
| --- | --- |
| Prior Fly release | **v51** (2026-12-06) — image `deployment-01M9652AQDPDSKT69HHYQWN4A7` |
| Prior attributed git source | **`db14c713`** (`barRetentionMs`: **12m**) |
| Target correction | **`f4d3c4e1`** (`barRetentionMs`: **18m** in `services/scanner-stream-worker/src/radar/config.ts`) |
| **Redeploy required** | **Yes** — v51 did not include Batch 3.1 Penny retention fix |

## Deployment

```bash
fly deploy --config fly.radar.toml -a stocksist-radar-v22-worker --yes
```

| Item | Value |
| --- | --- |
| Result | **SUCCESS** (rolling replace; Fly smoke checks passed) |
| New release | **v52** |
| New image | `deployment-01M9BT6RYNTHGG83QNRR859TT5` |
| Manifest digest | `sha256:dd098e89da1d3a1246102cea1b5939ea20aba582e94a226c67971a1cd668ba9c` |
| Machine | `8e4192a73d09e8` (iad) **started**, version **52** |

## Post-deploy verification

### Startup (v52, after Firecracker restart ~`2026-12-08T21:52:32Z`)

- `listening` on port **8080**; `market_data_feed_mode`: **auto**; provider **polygon**.
- `radar_lease_acquired` after `acquire_lease` **200**.
- `radar_ws_auth_sent` (endpoint **realtime**).
- `radar_universe_refreshed` size **13275**; sentinel enabled.

### Bridge connectivity (v52, fresh `request_id` values post-restart)

`get_52w_state`, `acquire_lease`, `heartbeat_lease`, `get_calendar` — **ok** / **200**. Pre-restart **v51** tail showed continuing `publish_candidates_v2` **200** until SIGTERM (expected during replace).

### Health (`GET /health`)

- Post-restart (~82s uptime): `radar.status`: **running**; `connection_state`: **subscribed**; `feed_mode`: **delayed** (auto policy); `lease_held`: true; `publish_candidates_v2` **200** in logs; RSS **~326 MB** (vs **~646 MB** on long-running v51 pre-replace). Top-level `last_error_code` briefly reported `persist_failed` while `radar.last_persist_error_code` remained **null** on warmup probe — monitor next bridge persist cycle; no crash loop.
- `radar_memory` at universe load: RSS **~212 MB**, heap **~66 MB** (stable cold start; no OOM / crash loop after v52 start).

### Memory / stability

- Single machine **1GB** shared CPU — unchanged.
- Expected **SIGTERM** + brief "Virtual machine exited abruptly" during rolling replace only; **no** post-v52 restart loop observed in sampled logs.

## Rollback readiness

| Release | Image |
| --- | --- |
| **Immediate rollback** | **v51** — `deployment-01M9652AQDPDSKT69HHYQWN4A7` (`db14c713` / 12m retention) |
| Secondary | **v50** — `deployment-01M7QXBMQERTR1FCQZVCT4V00M` |

Redeploy prior image via Fly releases UI or `fly deploy -a stocksist-radar-v22-worker --image registry.fly.io/stocksist-radar-v22-worker:deployment-01M9652AQDPDSKT69HHYQWN4A7`.

## Protected scope (unchanged)

| Item | Status |
| --- | --- |
| SQL ledger | **92** — not touched (no migrations from this rollout) |
| Supabase Edge | Not redeployed |
| Fly secrets | **Unchanged** (same digest names: `POLYGON_API_KEY`, `RADAR_BRIDGE_URL`, `RADAR_WORKER_SECRET`) |
| Fly `[env]` | **Unchanged** — `MARKET_DATA_PROVIDER=polygon`, `MARKET_DATA_FEED_MODE=auto`, `RADAR_*` flags as before |
| Delayed-data policy | **Preserved** (`auto` feed mode; no near-real-time force) |
| Activation gates (10) | **Off** — no `PENNY_CONTINUATION_PUBLISH_ENABLED`, catalyst distribution write/dry-run, newsletter delivery execute/enable, or related production enables |
| Historical campaign / SEC recovery / bridge SQL | Not touched |

## Pending (not claimed here)

Natural **RTH** session acceptance for Penny **18m** evidence windows (ISS-060) and full delayed-feed persistence under load — same class as FINAL-07.5 checklist.