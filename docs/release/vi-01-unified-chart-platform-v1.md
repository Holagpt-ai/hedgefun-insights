# VI-01 Unified Chart and AI Context Platform

**Branch:** `cursor/vi-01-unified-chart-platform`  
**Status:** review-ready, unmerged (PR #356)  
**Default renderer:** `lightweight-charts`  
**TradeCanvas:** installed, lazy-loaded, **disabled** unless `VITE_STOCKSIST_CHART_RENDERER=tradecanvas`  
**Chart Copilot:** source foundation only; `VITE_STOCKSIST_CHART_COPILOT_ENABLED` defaults off and never calls `chat`

## Architecture

```
StocksistChart (facade)
  ├─ LightweightChartsRenderer   production / rollback
  └─ TradeCanvasRenderer         candidate, stream=false, trading=false
TickerQuickView                  hover/focus desktop; tap sheet mobile
ChartWorkspace                   lazy facade + indicators + envelope + copilot panel
StocksistMarketDataFeed          getAggregatesWithMeta; cache key symbol|interval|session|dataTimestamp
IntelligenceContextEnvelope      structured bars/indicators/evidence, never screenshots
Chart indicators                 EMA20/VWAP overlays; RSI/MACD panes on Lightweight Charts
```

Existing callers keep `TradingViewChart`, which re-exports the facade and `OHLCVData` from `src/lib/chart/types.ts`.

## TradeCanvas gate (this PR)

| Check | Result |
| --- | --- |
| React 18 / Vite 6 install | Pass: `@tradecanvas/react@2.0.51`, `@tradecanvas/chart@3.17.0`, peer `react>=18` |
| Bundle splitting | Pass: `vendor-tradecanvas` chunk; lazy import so default graph can omit it until the flag is on |
| External connections | Pass at source: `stream={false}`, no `BinanceAdapter`, no paper broker |
| MIT notice | Pass: `docs/legal/tradecanvas-mit-notice.md` |
| Default production renderer | Pass: remains lightweight-charts |
| CSP / Vercel workers | Not proven here (no production deploy; repo has no CSP header to assert) |
| 80-tile heatmap / 20 sparklines | Out of scope until VI-02 |
| Mobile gestures / high-DPI | Source adapter present; visual browser pass remains owner/local |

TradeCanvas is **not** switched to the default. Lightweight Charts remains the tested fallback.

## Flags

```
VITE_STOCKSIST_CHART_RENDERER=lightweight
VITE_STOCKSIST_CHART_COPILOT_ENABLED=false
```

## Rollback

Set or leave `VITE_STOCKSIST_CHART_RENDERER` unset/`lightweight`. Do not deploy a new AI function.
