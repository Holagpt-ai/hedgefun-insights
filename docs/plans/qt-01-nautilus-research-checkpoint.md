# QT-01 Nautilus research checkpoint

**Status:** Stage A foundation in review on `cursor/qt-01-nautilus-paper-foundation` (`services/nautilus-paper-worker`). Still no Fly deploy, production writes, broker path, or public paper UI.

## Pinned release

| Item | Value |
| --- | --- |
| Package | `nautilus_trader` |
| Pinned released version | **1.231.0** (PyPI stable, 2026-08-02) |
| Rejected for this checkpoint | nightly docs, `develop`, `2.0.0rc*` |
| License | LGPL-3.0-or-later |
| Runtime | Isolated Docker/Python worker later; never a Vercel/browser bundle |

Do not install Nautilus in this frontend repository. Pin 1.231.0 when Stage A replay is authorized in a separate worker repo or service tree.

## LGPL-3.0 assessment (research)

Obligations if a future worker ships NautilusTrader:

- Keep the library dynamically linked or otherwise allow replacement of the LGPL component.
- Provide copyright and license notices.
- Offer corresponding source for the LGPL library and any modifications.
- Application code that only uses the published API may remain under the Stocksist license, but combined-work notices must stay accurate.
- No proprietary live-execution adapter is in scope for V1.

This checkpoint records the obligation. It does not distribute Nautilus binaries.

## Schema mapping (Stocksist → Nautilus)

| Stocksist | Nautilus (planned) |
| --- | --- |
| `CanonicalBar.utcMs` + OHLCV | `Bar` / Parquet catalog bars, instrument id `EQUITY.{SYMBOL}.{VENUE}` |
| `ChartIntervalId` | Nautilus bar aggregation spec |
| `MarketSessionId` regular/extended | session calendar; extended is unavailable until the delayed feed proves it |
| `ScannerSignalEnvelope` | strategy trigger event, not an order |
| `SimulationEvent` | append-only execution ledger |
| Corporate actions from `getSplits` / `getDividends` | instrument adjustment catalog |

Frontend chart P&L is never authoritative. Nautilus projections will be, after Stage C restart reconciliation.

## Offline replay (not executed in VI-01)

Stage A replay, when separately authorized:

1. Export one bounded historical HOD/VWAP breakout window from stored Radar/scanner evidence.
2. Convert to Parquet using the mapping above.
3. Replay with pinned `1.231.0` and a versioned strategy config.
4. Compare fills/P&L against an independent spreadsheet or Python reference.
5. Write nothing to production Postgres.

VI-01 only records the contracts in `src/lib/nautilus/contracts.ts`.

## Hard exclusions

- No Fly/Docker worker deploy
- No production database writes
- No broker credentials or live execution client
- No TradeCanvas paper broker as system of record
- Label any future simulation **delayed paper simulation**
