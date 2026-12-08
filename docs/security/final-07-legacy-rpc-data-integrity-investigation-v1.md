# FINAL-07.4 — Legacy RPC exposure: data-integrity investigation plan

**Status:** OPEN — containment complete (ledger **91**); historical abuse **uninvestigated**.  
**Recorded:** 2026-12-06

## Track B — legacy internal RPCs (ledger 91)

| Item | Detail |
| --- | --- |
| Containment | Ledger **91** (`20261206003500_final073_legacy_rpc_execute_containment_v1.sql`) applied in production |
| Functions | Twelve service-role-only RPCs (five write-capable) |
| Exposure window | Write RPCs reportedly visitor-executable since creation (**September 2026**) until ledger **91** |
| Unauthorized invocation | **UNVERIFIED** |
| Unauthorized mutation | **UNVERIFIED** |

Do **not** claim no corruption or no breach without retained evidence.

## Bounded investigation (read-only; owner/Lovable)

Use existing retained artifacts only. Do **not** execute the formerly exposed RPCs. Do **not** export PII.

1. **API / PostgREST logs** (if retained): anon/authenticated calls to the twelve function names (counts, timestamps, source IPs — no payload dumps with user content).
2. **Historical backfill journals** (`historical_backfill_jobs`, campaign halt records, run #20 authorization boundary).
3. **Behavior profile / forward outcome reconciliation** — compare last-known-good integrity metadata to post-Sept creation counts (anomaly detection only).
4. **Radar publication records** — unrelated to most of the twelve; include only if log lines reference screener finalize or copy helper paths.
5. **Backups / PITR** — determine whether a point-in-time schema+privilege audit exists; not required for this plan to be actionable.

## Limitations

- Newsletter incident window logs (**track A**) were **unavailable** through Lovable (FINAL-07.3 report).
- Long-window legacy RPC logs may also be **unavailable**; record unavailability distinctly from “no unauthorized access.”

## Remaining actions

- Owner decision whether to fund log/archive retrieval for Sept 2026 – Dec 2025 window.
- No production SQL, backfill, or RPC replay from Cursor.