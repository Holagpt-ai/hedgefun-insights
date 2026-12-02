# Final Closeout Batch C — continuity + behavior-profile activation (2026-12-02)

## Program controls

| Control | Value |
| --- | --- |
| Hard completion deadline | **2026-12-05** |
| Feature freeze | **Active** — closeout, activation runners, continuity only |
| GitHub `main` | **`a61dbf338572507e6d8ce3cd6c13c9c40b04e494`** (PR **#294** merged) |
| PR **#293** | Rebased to `a61dbf33`; **not** auto-merged |

## Historical campaign (preserved)

| Field | Value |
| --- | --- |
| Executions | **19/20** consumed (**18** reconciled) |
| Halt | **`incomplete_terminal_evidence`** |
| Run **#19** | Worker exit **1** (statement timeout); **no** terminal JSON; **`pendingRun`** |
| Run **#20** | **Not authorized** |
| Provider | **9071** measured / **10014** uncertain (**2500** pending write reserve) |
| Cursor | **`DTCX`** |
| Fly | **0** machines; preflight **on**; image **`deployment-01M8S6EMW7KBFCZNTERZ8DSTCA`** |
| External backup | **`batch-c-backup-20261202-091648`** (agent store) |

Claude Code retains **historical operational reliability V2** (campaign state, locking, failure terminals, operator recovery). Cursor does **not** mutate campaign JSON in `main`.

## Durable inventory (owner-reported 2026-12-01)

| Measure | Value |
| --- | --- |
| Securities with daily history | **1147** |
| `security_daily_history` rows | **1,284,595** |
| `market_behavior_episodes` | **109,332** |
| `security_behavior_profiles` | **187** |
| Missing profiles (estimate) | **~960** |
| Stale profiles (estimate) | **~55** |
| Recompute candidates (estimate) | **~1015** |

Runtime candidate selection: **`behavior_profile_list_candidates_v1`** only.

## Behavior-profile activation (git)

- Runner: `scripts/historical/behavior-profile-recompute-prod.ts`
- Runbook: `behavior-profile-activation-v1.md`
- Safeguards: `requireProductionDatabaseUrl()` → **`zcjptaolpumhtlwhlemq`**; canonical RPC upsert/list; bounded `PROFILE_*` limits; resume cursor; sanitized errors; **no** provider ingestion; **no** campaign changes.

**Production pilot:** owner authorization required (≤ **25** securities).

## Launch-critical status

| Track | Status |
| --- | --- |
| Calendar V4 + TRUNCATE + entitlement gate | **Complete** (Nov 29 activation) |
| Standard-tab **`rvol_5m`** | Column migration **applied** in production; **natural publication acceptance OPEN** (do not reapply migration) |
| Scanner / Radar | **Partial** acceptance (`batch2a` attestation) |
| Behavior profiles | **Activation source ready**; pilot pending |
| Historical catch-up writes | **Blocked** on run **#19** recovery |
| Local `daily_briefs` CI migration chain | **Fixed in PR #298** — local-only bootstrap; **not** production DDL |

## Deferred (explicit)

- Run **#20** historical write
- Billing, AI Trader, brokers, real-time feed upgrades
- Production Fly/Edge/SQL deploy from Cursor unless separately authorized