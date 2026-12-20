# Stocksist Visual Intelligence & Nautilus Execution Plan

**Date:** December 19, 2026  
**Repository:** `Holagpt-ai/hedgefun-insights`  
**Status:** Execution blueprint; no implementation or production change authorized by this document alone. VI-01 implementation lands in a separate reviewed PR.

## Executive decision

Proceed as one coordinated program with three substantial implementation releases:

1. **VI-01 — Unified Chart and AI Context Platform**
2. **VI-02 — Site-Wide Visual Intelligence Integration**
3. **QT-01 — Isolated Nautilus Quant/Paper Engine**

Do not combine NautilusTrader and the frontend chart replacement into one deployable. They have different runtimes, licenses, failure modes and rollback requirements. They will share versioned contracts, not process memory or direct database ownership.

## Corrections to the earlier discussion

- The current Stocksist component is named `TradingViewChart`, but GitHub main shows that it uses `lightweight-charts@^5.1.0`. Stocksist is not currently dependent on TradingView's commercial widget. The current limitation is the thin implementation and fragmented chart UX.
- TradeCanvas is promising but still a comparatively young project. It must pass a bounded compatibility and performance gate before becoming the default renderer.
- TradeCanvas provides visualization and an optional paper broker. Stocksist will not use its paper broker as the system of record. NautilusTrader will be authoritative for future simulated orders, fills, positions and P&L.
- With the retained 15-minute delayed equity feed, any forward simulation must be labeled **delayed paper simulation**, not real-time paper trading.
- AI must analyze structured bars, indicators, signals, filings and catalysts. It should not infer production analysis from chart screenshots.

## Target architecture

### Browser/UI

- `StocksistChart` facade: one stable component API used everywhere.
- Renderer adapters:
  - `TradeCanvasRenderer` candidate default.
  - `LightweightChartsRenderer` production fallback.
- `StocksistMarketDataFeed`: converts existing market-data responses into one canonical OHLCV contract.
- `TickerQuickView`: desktop hover/focus card; mobile bottom sheet.
- `ChartWorkspace`: full chart, indicators, drawings, compare, replay and contextual actions.
- `VisualIntelligenceAction`: common Explain/Ask AI entry point for charts, heatmaps, movers, news, filings, watchlists and journal entries.

### AI layer

Every action creates a bounded, versioned `IntelligenceContextEnvelope` containing only relevant data:

- symbol/instrument identity;
- selected timeframe and visible bar window;
- market-session and delay metadata;
- deterministic indicators and detected levels;
- Trade Radar signal and detection time when applicable;
- catalyst/news/filing references with source timestamps;
- historical-match identifiers when available;
- journal entry/exit context only when authorized;
- user plan, locale and requested analysis tier.

The server validates identity, entitlement, quotas, symbols, timestamps and source links. The model returns a structured answer containing summary, evidence, risks, levels, uncertainty, citations, follow-ups and optional chart annotations. An annotation is advisory UI metadata, never an order.

### Nautilus boundary

- Separate Docker/Python worker; no code embedded in Vercel browser bundles.
- Inputs: immutable `ScannerSignalEnvelope` plus normalized market events.
- Deterministic `StrategyQualification` and `RiskDecision` run before any simulated order.
- Nautilus sandbox is authoritative for simulated order lifecycle.
- Outputs: append-only simulated signals, orders, fills, positions, equity and strategy metrics.
- Stocksist frontend reads projections; it never calculates authoritative paper P&L independently.
- No broker credentials, live execution client, or real-money path in V1.

## VI-01 — Unified Chart and AI Context Platform

### Scope

1. Install TradeCanvas packages behind an internal adapter and feature flag.
2. Retain the existing lightweight-charts renderer as the rollback path.
3. Build canonical types for bars, sessions, intervals, corrections, corporate-action adjustments and source freshness.
4. Wrap the existing `market-data` Edge response in a shared feed/cache layer.
5. Build the full Chart Workspace with:
   - candles/line/area/Heikin-Ashi;
   - 1m, 5m, 15m, 30m, 1h and daily controls only where source data supports them;
   - volume, VWAP, SMA/EMA, RSI and MACD;
   - crosshair OHLCV tooltip;
   - regular/extended-hours switch with honest availability;
   - drawings, fullscreen, compare and saved preferences;
   - delayed-data and last-bar timestamps always visible.
6. Build the universal Ticker Quick View with desktop hover/focus and mobile tap behavior.
7. Build the `IntelligenceContextEnvelope` and contextual action bus.
8. Build Chart Copilot on the existing server-side model router and budget controls, isolated from the public AI Analyst route unless explicitly promoted.
9. Add structured AI annotation support for levels, zones, Radar detection markers and catalyst timestamps.
10. Add EN/ES copy and keyboard/accessibility behavior.

### Chart Copilot guardrails

- Distinguish fact, calculated indicator, model inference and unavailable data.
- Borrow fee/share availability may be shown only from an authorized, timestamped provider. Otherwise state that it is unavailable.
- Never label short interest as borrow cost.
- Never produce guaranteed outcomes or autonomous trade instructions.
- Every answer shows market-data timestamp, delay status, sources and model tier.
- Basic Quick analysis uses existing free quotas; deeper multi-timeframe/historical analysis is plan-gated.

### Internal compatibility gate

Before switching any default renderer, validate:

- React 18/Vite 6 build and bundle splitting;
- CSP and worker behavior on Vercel;
- 1m and daily US-equity bars;
- late/corrected bar updates;
- extended-hours visibility;
- resize, mobile gestures and high-DPI rendering;
- light/dark theme and EN/ES UI;
- keyboard and screen-reader fallback table;
- 80-tile heatmap and 20 simultaneous sparklines without long tasks;
- no unexpected external network connection;
- exact MIT notice and dependency/SBOM review.

If TradeCanvas fails the gate, ship the shared Stocksist interfaces on the existing lightweight renderer and keep the candidate adapter disabled.

## VI-02 — Site-Wide Visual Intelligence Integration

### Surface rollout

| Surface | Visual behavior | AI behavior |
|---|---|---|
| Homepage heatmap | Keep current accessible Recharts map initially; add mini-chart hover and chart navigation | Explain tile, sector and entire map through the shared context |
| Market heatmap | Market-cap, sector, momentum and watchlist map modes | Explain leaders, laggards, breadth and unusual participation |
| Trade Radar | Interactive chart, Radar detection marker, VWAP/volume overlays | Explain signal quality, catalyst, exhaustion and invalidation risks |
| Screeners/movers | Hover chart with cached bars and quick actions | “Why moving?” using row metrics and cited evidence |
| Watchlist/My Assets | Sparklines, quick view and expanded chart | Per-symbol reason plus portfolio/watchlist daily synthesis |
| Stock/ETF pages | Full Chart Workspace and comparison | Multi-timeframe Chart Copilot with citations |
| News/filings | Event marker and surrounding price window | Explain market reaction without asserting causality unless supported |
| Calendar | Event-window chart | What changed before/after the event |
| Trading Journal | Entry/exit/stop/partial-fill markers, equity/drawdown curves, P&L calendar | Review execution quality and deviations from the recorded plan |
| Historical Intelligence | Candle replay with stored detection time | Compare the current setup with stored episodes |

### Heatmap decision

Do not immediately replace the current homepage Recharts treemap. It already supports hover, focus, keyboard navigation and contextual AI. First add the shared quick view and intelligence actions. Replace it with TradeCanvas's sector map only after callback, accessibility and responsive parity is demonstrated.

### Performance controls

- Lazy-load the full chart workspace and drawing/indicator dialogs.
- Use a small, separate quick-view bundle.
- Cache bars by symbol, interval, session and data timestamp.
- Limit hover prefetch concurrency and cancel stale requests.
- Virtualize long ticker tables.
- Never mount a full chart for every table row.

## QT-01 — Isolated Nautilus Quant/Paper Engine

### Stage A: compatibility and historical proof

1. Pin a released NautilusTrader version; do not build against nightly docs.
2. Complete LGPL-3.0 distribution/compliance review and record notices/source-offer obligations.
3. Map existing Stocksist bars, instruments and scanner events to Nautilus identifiers and Parquet/catalog inputs.
4. Replay one bounded historical breakout dataset without production writes.
5. Validate session calendars, corporate actions, halts, splits, timestamps and extended-hours semantics.
6. Compare results against an independent reference calculation.

### Stage B: deterministic Strategy Lab

- Long-only V1.
- Start with one strategy: confirmed high-of-day/VWAP breakout from an existing Radar signal.
- Configuration is versioned, not hard-coded: universe, price/liquidity filters, catalyst requirement, entry, stop, target, max hold, position sizing, slippage, fees and latency.
- Results include winners and losers, rejected signals and reasons.
- No model chooses or changes orders. AI explains deterministic results after the fact.

### Stage C: delayed shadow simulation

- Consume the delayed Stocksist feed and clearly label the experience delayed.
- Proposed initial risk defaults for evaluation: virtual $25,000, long-only, maximum 5 positions, 0.5% account risk per trade, 2% daily loss stop, no overnight positions and end-of-session liquidation.
- Model realistic small-cap constraints: spread, slippage, participation cap, partial fills, halts and stale quotes.
- Persist append-only audit records and reconcile positions after restart.
- Show the feed on an internal/admin page before any public performance module.

### Stage D: public paper-trading visualization

Only after a minimum observation window and acceptance:

- active/closed delayed paper positions;
- chart entry, stop, target and exit markers;
- realized/unrealized P&L from Nautilus projections;
- strategy/version labels;
- daily/weekly/monthly performance including losing trades;
- explicit simulation, delay and cost-model disclosures.

Live broker connectivity, real-time-feed upgrades, autonomous AI order decisions and real-money execution remain separate future decisions.

## Contract model

### ScannerSignalEnvelope

- `signal_id`, `schema_version`, `strategy_candidate`
- symbol/instrument and venue
- detected/event/provider timestamps
- session classification and data-delay state
- price, VWAP, HOD/LOD, volume, RVOL, velocity, acceleration and float fields when verified
- catalyst evidence IDs
- source snapshot/version

### SimulationEvent

- engine run, strategy version and risk-policy version
- input signal ID
- order/fill/position lifecycle event
- market timestamp and processing timestamp
- assumed fee/slippage/latency model
- rejection/exit reason
- immutable sequence number

### ChartAnnotation

- symbol, timeframe and bar timestamp/range
- type: signal, entry, exit, stop, target, catalyst, filing, support, resistance or risk zone
- evidence IDs and provenance
- authoritative source: Radar, Nautilus, deterministic indicator or AI inference

## Release and rollback strategy

- One coordinated program, three substantial PRs/releases; no stream of tiny owner-dependent tasks.
- VI-01 creates reusable contracts and a disabled candidate renderer.
- VI-02 performs the broad UI rollout after the renderer gate passes.
- QT-01 remains a separate worker/repository boundary and cannot activate live execution.
- Each release requires typecheck, production build, focused tests, integrity checks, bundle analysis, accessibility checks and desktop/mobile browser acceptance.
- Market-hours acceptance is separate from weekend/historical acceptance.
- Frontend rollback changes the renderer flag back to lightweight charts.
- Nautilus rollback stops the isolated worker; charts and scanners continue unaffected.
- No automatic merge, Edge deployment, migration, secret change, Fly activation or Vercel production promotion.

## Acceptance criteria

### Visual platform

- One chart facade powers the full chart and quick-view experiences.
- All ticker links still navigate correctly without JavaScript hover support.
- No false real-time claim; timestamp and delay are visible.
- AI answers use structured context and cite stored sources.
- Heatmap, Radar, Watchlist and Journal retain accessible non-chart alternatives.
- Existing chart renderer remains a tested fallback through the first production observation window.

### Nautilus

- Deterministic replay is reproducible from pinned inputs/configuration.
- No path can create a broker/live execution client.
- Every simulated order traces back to a scanner signal, strategy version and risk decision.
- P&L comes from the authoritative simulation ledger and reconciles after restart.
- Small-cap execution assumptions and delayed-feed limitations are disclosed.

## Recommended execution order

1. Start VI-01 immediately as the active chart/intelligence program.
2. Run the TradeCanvas compatibility gate inside VI-01; do not treat it as a separate owner-facing batch.
3. Complete VI-02 only after the adapter gate and full chart workspace pass.
4. Begin QT-01 Stage A in parallel only as an isolated research workstream with zero production writes; advance to Stage B after data mapping and license review pass.
5. Connect Nautilus output to charts only after Nautilus is authoritative and restart reconciliation is proven.

## Immediate implementation assignment

The first Cursor assignment should be **VI-01 — Unified Chart and AI Context Platform**. Cursor is the primary implementer. Claude Code should be used only for a bounded blocker such as TradeCanvas adapter incompatibility, rendering performance or Nautilus catalog mapping. GitHub main and the continuity files remain authoritative throughout.
