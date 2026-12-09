# Assignment 3 — Penny Continuation AM Inbox date contract

## Intended behavior (Batch 225–226)

| Evidence kind | Valid window | AM Inbox `p_am_session_date` |
| --- | --- | --- |
| `live_market`, same-session capture | `valid_from = valid_through = source_session_date` | Matches **source session date** only |
| `live_market` + `next_session_carry` | Next trading session after source | Next trading morning |
| `prior_session_capture` | Next trading session after source | Next trading morning |

Client matcher (`penny-continuation-badge-match.ts`) mirrors the RPC `penny_continuation_handoff_list_active_v1` window.

## Production observation (Assignment 2)

JEM and RKTO on `2026-12-09` had `valid_from = valid_through = 2026-12-09` with `live_market` evidence — correct for **same-day** AM reads, not for **next-morning** continuation unless `next_session_carry` is set.

## Assignment 3 correction

Radar **market**-session publisher now sets `lateDayContinuation` + `next_session_carry` on qualified results so end-of-RTH handoffs target the **next AM session** (`firstAmSessionDateAfterSource`), matching late-session continuation semantics without extending stale validity.

## Existing production rows

2026-12-09 JEM/RKTO rows remain same-day until owner re-publishes or upserts with a newer generation after deploy.