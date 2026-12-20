import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { CHART_WORKSPACE_PREFS_KEY } from "@/config/chart-renderer.config";
import { formatDelayDisclosure } from "@/lib/chart/market-data-feed";
import { calcEMA, calcMACD, calcRSI, calcVWAP } from "@/lib/chart/indicators";
import {
  isChartIndicatorDrawable,
  WORKSPACE_INDICATOR_CONTROLS,
} from "@/lib/chart/indicator-draw-plan";
import type {
  ChartAnnotation,
  ChartFreshness,
  ChartIndicatorId,
  ChartIntervalId,
  ChartSeriesType,
  MarketSessionId,
  OHLCVData,
} from "@/lib/chart/types";
import {
  buildIntelligenceContextEnvelope,
  type IntelligenceContextEnvelope,
} from "@/lib/visual-intelligence/envelope";
import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import { AccessibleBarTable } from "./AccessibleBarTable";
import { ChartCopilotPanel } from "./ChartCopilotPanel";
import { VisualIntelligenceAction } from "./VisualIntelligenceAction";

const StocksistChart = lazy(() => import("./StocksistChart"));

function readPrefs(): { chartType: ChartSeriesType; session: MarketSessionId } {
  try {
    const raw = localStorage.getItem(CHART_WORKSPACE_PREFS_KEY);
    if (!raw) return { chartType: "candlestick", session: "regular" };
    const parsed = JSON.parse(raw) as { chartType?: ChartSeriesType; session?: MarketSessionId };
    return {
      chartType: parsed.chartType ?? "candlestick",
      session: parsed.session ?? "regular",
    };
  } catch {
    return { chartType: "candlestick", session: "regular" };
  }
}

export function ChartWorkspace({
  ticker,
  companyName,
  data,
  freshness,
  annotations = [],
  lang = "en",
  height = 480,
  loading = false,
  rangeId = "1D",
  interval = "5m",
}: {
  ticker: string;
  companyName?: string;
  data: OHLCVData[];
  freshness: ChartFreshness;
  annotations?: ChartAnnotation[];
  lang?: VisualIntelligenceLang;
  height?: number;
  loading?: boolean;
  rangeId?: string;
  interval?: ChartIntervalId;
}) {
  const copy = visualIntelligenceCopy[lang];
  const containerRef = useRef<HTMLDivElement>(null);
  const prefs = useMemo(() => readPrefs(), []);
  const [chartType, setChartType] = useState<ChartSeriesType>(prefs.chartType);
  const [session, setSession] = useState<MarketSessionId>(prefs.session);
  const [indicators, setIndicators] = useState<Set<ChartIndicatorId>>(new Set(["volume", "vwap"]));
  const [compareHint, setCompareHint] = useState(false);
  const extendedSupported = false;

  const envelope: IntelligenceContextEnvelope | null = useMemo(() => {
    const last = data[data.length - 1];
    const first = data[0];
    const rsi = calcRSI(data);
    const ema = calcEMA(data, 20);
    const vwap = calcVWAP(data);
    const macd = calcMACD(data);
    return buildIntelligenceContextEnvelope({
      surface: "chart",
      instrument: { symbol: ticker, kind: "equity" },
      timeframe: { interval, rangeId },
      visibleWindow: {
        fromUtcMs: first && typeof first.time === "number" ? first.time * 1000 : freshness.lastBarUtcMs ?? 0,
        toUtcMs: last && typeof last.time === "number" ? last.time * 1000 : freshness.lastBarUtcMs ?? 0,
        barCount: data.length,
      },
      session: {
        id: freshness.session,
        delayClass: freshness.delayClass,
        lastBarUtcMs: freshness.lastBarUtcMs,
        sourceAsOfMs: freshness.sourceAsOfMs,
      },
      indicators: [
        { id: "rsi", factClass: rsi.length ? "calculated_indicator" : "unavailable", value: rsi.at(-1)?.value ?? null, asOfBarUtcMs: freshness.lastBarUtcMs },
        { id: "ema20", factClass: ema.length ? "calculated_indicator" : "unavailable", value: ema.at(-1)?.value ?? null, asOfBarUtcMs: freshness.lastBarUtcMs },
        { id: "vwap", factClass: vwap.length ? "calculated_indicator" : "unavailable", value: vwap.at(-1)?.value ?? null, asOfBarUtcMs: freshness.lastBarUtcMs },
        { id: "macd", factClass: macd.macd.length ? "calculated_indicator" : "unavailable", value: macd.macd.at(-1)?.value ?? null, asOfBarUtcMs: freshness.lastBarUtcMs },
      ],
      annotations,
      evidence: [],
      user: { locale: lang, analysisTier: "fast" },
    });
  }, [annotations, data, freshness, interval, lang, rangeId, ticker]);

  const persist = (nextType: ChartSeriesType, nextSession: MarketSessionId) => {
    localStorage.setItem(CHART_WORKSPACE_PREFS_KEY, JSON.stringify({ chartType: nextType, session: nextSession }));
  };

  const toggle = (id: ChartIndicatorId) => {
    setIndicators((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section ref={containerRef} className="flex flex-col gap-2" data-testid="chart-workspace">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <span data-testid="chart-delay-disclosure">{formatDelayDisclosure(freshness, lang)}</span>
        <span>{copy.noRealtime}</span>
        {envelope ? (
          <VisualIntelligenceAction
            envelope={envelope}
            question={lang === "es" ? `¿Qué muestran las barras de ${ticker}?` : `What do the ${ticker} bars show?`}
            lang={lang}
          />
        ) : null}
        <button
          type="button"
          className="rounded border border-border px-2 py-1"
          onClick={() => containerRef.current?.requestFullscreen?.()}
        >
          {copy.fullscreen}
        </button>
        <button
          type="button"
          className="rounded border border-border px-2 py-1"
          onClick={() => setCompareHint(true)}
        >
          Compare
        </button>
      </div>
      <div className="flex flex-wrap gap-1">
        {(["regular", "extended"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={`rounded border px-2 py-1 text-xs ${session === value ? "border-accent-blue" : "border-border"}`}
            onClick={() => {
              setSession(value);
              persist(chartType, value);
            }}
          >
            {value === "regular" ? copy.regularSession : copy.extendedSession}
          </button>
        ))}
        {session === "extended" && !extendedSupported ? (
          <span className="text-xs text-muted-foreground">{copy.extendedUnavailable}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1">
        {WORKSPACE_INDICATOR_CONTROLS.map((id) => {
          const drawable = isChartIndicatorDrawable(id);
          const active = indicators.has(id);
          return (
            <button
              key={id}
              type="button"
              data-testid={`workspace-indicator-${id}`}
              aria-pressed={drawable ? active : false}
              disabled={!drawable}
              title={drawable ? undefined : `${id.toUpperCase()} ${copy.unavailable.toLowerCase()}`}
              className={`rounded border px-2 py-1 text-xs ${
                !drawable
                  ? "cursor-not-allowed opacity-60 border-border"
                  : active
                    ? "border-accent-blue"
                    : "border-border"
              }`}
              onClick={() => {
                if (drawable) toggle(id);
              }}
            >
              {id.toUpperCase()}
              {!drawable ? ` · ${copy.unavailable}` : ""}
            </button>
          );
        })}
        <span className="text-xs text-muted-foreground">{copy.drawingsSoon}</span>
      </div>
      {compareHint ? <p className="text-xs text-muted-foreground">{copy.compareSoon}</p> : null}
      <Suspense fallback={<div className="h-[480px] animate-pulse rounded bg-muted" />}>
        <StocksistChart
          data={data}
          ticker={ticker}
          companyName={companyName}
          height={height}
          loading={loading}
          chartType={chartType}
          onChartTypeChange={(type) => {
            setChartType(type);
            persist(type, session);
          }}
          hideToolbar={false}
          activeIndicators={indicators}
          onToggleIndicator={toggle}
          showCrosshairTooltip
        />
      </Suspense>
      <AccessibleBarTable data={data} lang={lang} />
      {annotations.length ? (
        <ul className="text-xs text-muted-foreground" data-testid="chart-annotations">
          {annotations.map((item) => (
            <li key={`${item.type}-${item.barTimestampMs}`}>{item.type}: {item.label ?? item.provenance}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-[11px] text-muted-foreground">{copy.borrowUnavailable}</p>
      <ChartCopilotPanel lang={lang} />
    </section>
  );
}
