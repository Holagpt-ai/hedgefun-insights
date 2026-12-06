# FINAL-07.5 — Natural market-session acceptance (pending)

**Fly baseline:** **v51** · `deployment-01M9652AQDPDSKT69HHYQWN4A7` · source **`db14c713`**  
**Rollback:** **v50** · `deployment-01M7QXBMQERTR1FCQZVCT4V00M`  
**When:** Next applicable **RTH** (or extended session per product policy) — **no forced activity on closed days**

Use one consolidated report; read-only / observational checks only unless owner authorizes rollback.

## Checklist

| # | Verify | Pass criteria |
| --- | --- | --- |
| 1 | Provider observations | `last_provider_event_at` advances; non-zero `active_symbol_count` during session |
| 2 | Radar lease | `lease_held: true`; `heartbeat_lease` bridge **200** without auth failures |
| 3 | Bridge connectivity | `bridge_request` **ok** / **200** for routine actions (`publish_candidates_v2`, volume history, etc.) |
| 4 | V2 persistence | No sustained `last_persist_failed_at` / error codes; candidates publish on natural cadence |
| 5 | Scanner / session transition | No unintended session-kind drift or publish refusal regressions (compare to ISS-034 guards) |
| 6 | Delayed-data policy | Feed mode and documented delay bounds respected under live tape |
| 7 | Penny evidence in worker | Where qualifying observations exist, evidence fields present in promotion payload paths — **without** handoff publication |
| 8 | Penny publication gate | **`PENNY_CONTINUATION_PUBLISH_ENABLED`** remains **off**; no bridge penny handoff publish actions |
| 9 | CPU / stability | No new platform CPU-limit exits or crash loops on v51 |
| 10 | Rollback readiness | If regression confirmed, restore **v50** image; do not roll back SQL |

## Evidence sources

- Fly logs (`fly logs -a stocksist-radar-v22-worker`)
- `/health` on `stocksist-radar-v22-worker.fly.dev`
- Optional: Supabase bridge / scanner diagnostics (read-only)
- Do **not** enable gates, secrets, or redeploy Edge for this acceptance pass

## Out of scope

Historical processing, SEC recovery, MCP, Lovable publish, SQL migrations, artificial market forcing.