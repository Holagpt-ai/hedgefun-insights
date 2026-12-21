# VI-02 Site-Wide Visual Intelligence Integration

**Branch:** `cursor/vi-02-site-wide-visual-intelligence`  
**Status:** review-ready, unmerged  
**Base:** `main` @ VI-01 (`7b37d121`)  
**AI route:** existing `homepage-intelligence` Edge function (auth, pilot allowlist, budget, model router)  
**New AI backend:** none  
**Chart Copilot:** `VITE_STOCKSIST_CHART_COPILOT_ENABLED` defaults **off**; panel shows isolated/disabled copy until integration tests pass  
**Default renderer:** `lightweight-charts`; TradeCanvas remains disabled

## Client architecture

```
TickerQuickViewLink          lazy series via useTickerQuickViewSeries; prefetch on hover/focus
ContextualExplainButton      IntelligenceContextEnvelope -> action bus
VisualIntelligenceProvider   status + answers via intelligence-client -> homepage-intelligence
ChartIntelligencePanel       lazy below full charts (stock, ETF, legacy ChartPage)
homepage-bridge              envelope -> HomepageContext + bounded question suffix
```

Flag: `VITE_STOCKSIST_VISUAL_INTELLIGENCE_ENABLED` (default on unless `false`).

Homepage v21 continues to use `HomepageIntelligenceProvider` for card-level ✦ controls (same Edge contract). Site-wide Explain/Quick View uses the envelope bus and floating answer panel where wired.

## Surface rollout (this PR)

| Surface | Quick View | Contextual Explain / chart AI |
| --- | --- | --- |
| Homepage movers, heatmap table & preview | Yes | Homepage ✦ + envelope Explain on heatmap preview |
| My Assets / watchlist rows | Yes | Homepage ✦ / watchlist Explain via bus on dashboard watchlist |
| Public movers | Yes | Envelope Explain |
| Screeners (desktop + mobile cards) | Yes | Envelope Explain per row |
| Radar panel | Yes | Envelope Explain in actions column |
| ETF holdings | Yes | — |
| Stock / ETF detail charts | — | Lazy `ChartIntelligencePanel` (EN/ES) |
| `/chart/:ticker` workspace | — | Lazy `ChartIntelligencePanel` |
| Stock news | — | Explain per article when id + ticker |
| Filings card | Quick View on symbol | Homepage ✦ on filing id |
| Calendar AI panel | — | Envelope Explain + AI Analyst link |
| Journal workflow chips | Yes | Envelope Explain |
| Public market heatmap | Hover/focus tooltip | Quick View + Explain in tooltip |

**Deferred / unchanged:** dashboard syndicated news list (no per-symbol contract), homepage Recharts treemap cells still navigate via SVG `Link` (preview/tooltip path for Quick View), Historical Intelligence replay, Nautilus, brokers, real-time feeds.

## Performance

- Quick View series loads only on prefetch/open (`useTickerQuickViewSeries`).
- `ChartIntelligencePanel` and chart copilot chunk lazy-loaded.
- No full chart mounted per screener/watchlist row.

## Rollback

Set `VITE_STOCKSIST_VISUAL_INTELLIGENCE_ENABLED=false` or revert the branch. Do not deploy Edge changes for rollback.