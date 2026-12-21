# QT-01 Nautilus paper foundation (Stage A)

**Branch:** `cursor/qt-01-nautilus-paper-foundation`  
**PR:** [#358](https://github.com/Holagpt-ai/hedgefun-insights/pull/358)  
**Status:** release gate passed (CI), unmerged  
**Base:** `main` @ VI-02 **`29793d06`**  
**Head (PR):** `2de934ab908f6b0d60bb8f132e27ea67715637ae`  
**Pinned runtime:** `nautilus_trader==1.231.0` on **Python 3.12** (`services/nautilus-paper-worker/Dockerfile`; `requires-python >=3.12,<3.15`)

## Architecture

```text
Stocksist canonical bars + ScannerSignalEnvelope (fixtures / future exports)
  -> services/nautilus-paper-worker (isolated)
       nautilus_trader pin + instrument/bar type mapping
       deterministic delayed-data paper replay kernel
       StrategyLabResult JSON (events, trades, equity, reconciliation)
  -> future Strategy Lab UI + delayed paper dashboard (not in this PR)
```

The Vercel SPA **must not** import Nautilus. Paper P&amp;L authority for simulation lives in the worker boundary.

## Stage A deliverables (this PR)

| Item | Location |
| --- | --- |
| Worker package + CLI | `services/nautilus-paper-worker/stocksist_nautilus/` |
| Breakout replay fixture | `tests/fixtures/breakout_replay_v1.json` |
| Golden P&amp;L | `expected_closed_pnl_v1.json` → **243.1914** |
| API contracts | `src/lib/nautilus/contracts.ts`, `contracts/nautilus/strategy-lab-result.schema.json` |
| LGPL notice | `docs/legal/nautilus-lgpl-notice.md` |
| Docker build runs pytest | `services/nautilus-paper-worker/Dockerfile` |
| Path-scoped CI gate | `.github/workflows/qt-01-nautilus-paper-worker.yml` |

## Merge

QT-01 merged via PR #358 at `03dac6af1c180ba54e6869c72e79ed93e8c87b71`. [Actions run 50702208061](https://github.com/Holagpt-ai/hedgefun-insights/actions/runs/50702208061) passed at PR head `966f9fd4`. The worker is a delayed paper replay foundation. Fly deployment remains deferred.

## Release gate (QT-01 CI)

Workflow: **QT-01 Nautilus paper worker gate** (no registry push, no Fly, no secrets).

| Field | Result |
| --- | --- |
| **Run** | [Actions run 50701997675](https://github.com/Holagpt-ai/hedgefun-insights/actions/runs/50701997675) @ `2de934ab` |
| **Job** | `Docker build, pytest, replay golden` — **success** (~1m32s) |
| **Docker build** | `docker build -f services/nautilus-paper-worker/Dockerfile -t stocksist-nautilus-paper-worker:qt01-ci .` — **success** (`#12 naming to docker.io/library/stocksist-nautilus-paper-worker:qt01-ci done`) |
| **Installed Nautilus** | `1.231.0` (`assert_pinned_nautilus()` in image) |
| **Pytest (Dockerfile layer)** | **5 passed** in 0.73s |
| **Pytest (CI re-run in image)** | **5 passed** in 0.70s — `test_pinned_release`, `test_bar_type_mapping`, `test_replay_is_deterministic`, `test_replay_matches_golden_pnl`, `test_rejected_below_vwap` (0 skipped) |
| **Breakout replay CLI** | `stocksist-paper-replay --fixture tests/fixtures/breakout_replay_v1.json` |
| **Golden verifier** | `{"closed_positions_pnl": 243.1914, "reconciliation_ok": true}` |

Path filters limit runs to `services/nautilus-paper-worker/**`, Nautilus contracts/schemas, LGPL notice, this release doc, and the workflow file.

## Simulation model (v1)

- Long-only Radar HOD/VWAP breakout qualification on **delayed** session data.
- Entry at first bar at/after signal + latency; slippage (bps) + per-share fees.
- Stop (LOD / buffer), R-multiple target, participation cap, end-of-session liquidation.
- Rejected signals with explicit reasons; append-only-style `SimulationEvent` sequence.

## Exclusions (unchanged)

- No Fly deploy, broker credentials, production migrations, billing, or real-time claims.
- No Chart Copilot / TradeCanvas changes.

## Rollback

Do not deploy the worker. Frontend and scanners are unaffected if the service tree is reverted.