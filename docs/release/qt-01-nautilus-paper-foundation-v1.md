# QT-01 Nautilus paper foundation (Stage A)

**Branch:** `cursor/qt-01-nautilus-paper-foundation`  
**Status:** review-ready, unmerged  
**Base:** `main` @ VI-02 **`29793d06`**  
**Pinned runtime:** `nautilus_trader==1.231.0` (Docker/Python only)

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