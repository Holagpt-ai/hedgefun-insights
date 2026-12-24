import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDelayDisclosure } from "@/lib/chart/market-data-feed";
import type { ChartFreshness, OHLCVData } from "@/lib/chart/types";
import {
  buildIntelligenceContextEnvelope,
  type IntelligenceContextEnvelope,
} from "@/lib/visual-intelligence/envelope";
import { visualIntelligenceCopy, type VisualIntelligenceLang } from "@/lib/visual-intelligence/copy";
import { VisualIntelligenceAction } from "./VisualIntelligenceAction";

const QuickViewPlot = lazy(() => import("./TradeCanvasPlots").then(({ TradeCanvasSparkline }) => ({ default: TradeCanvasSparkline })));

export const TICKER_QUICK_VIEW_CLOSE_DELAY_MS = 180;

function isDesktopPointer(): boolean {
  return typeof window !== "undefined"
    && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function nodeContains(root: Node | null, target: EventTarget | null): boolean {
  return Boolean(root && target instanceof Node && root.contains(target));
}

export function TickerQuickView({
  symbol,
  href,
  children,
  lang = "en",
  series = [],
  freshness,
  onPrefetch,
}: {
  symbol: string;
  href: string;
  children: React.ReactNode;
  lang?: VisualIntelligenceLang;
  series?: OHLCVData[];
  freshness?: ChartFreshness;
  onPrefetch?: () => void;
}) {
  const copy = visualIntelligenceCopy[lang];
  const tooltipId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const open = desktopOpen || sheetOpen;

  useEffect(() => {
    if (open) onPrefetch?.();
  }, [open, onPrefetch]);

  useEffect(() => () => {
    if (closeTimerRef.current != null) window.clearTimeout(closeTimerRef.current);
  }, []);

  const delay = freshness ?? {
    lastBarUtcMs: null,
    sourceAsOfMs: null,
    delayClass: "delayed" as const,
    session: "regular" as const,
    usesPriorSessionFallback: false,
    dataTimestamp: null,
  };

  const envelope: IntelligenceContextEnvelope | null = buildIntelligenceContextEnvelope({
    surface: "quick_view",
    instrument: { symbol },
    timeframe: { interval: "5m" },
    visibleWindow: { fromUtcMs: 0, toUtcMs: delay.lastBarUtcMs ?? 0, barCount: series.length },
    session: {
      id: delay.session,
      delayClass: delay.delayClass,
      lastBarUtcMs: delay.lastBarUtcMs,
      sourceAsOfMs: delay.sourceAsOfMs,
    },
    indicators: [],
    annotations: [],
    evidence: [],
    user: { locale: lang, analysisTier: "fast" },
  });

  const cancelClose = () => {
    if (closeTimerRef.current != null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openDesktop = () => {
    if (!isDesktopPointer()) return;
    cancelClose();
    setDesktopOpen(true);
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      const root = wrapRef.current;
      if (root?.contains(document.activeElement)) return;
      setDesktopOpen(false);
    }, TICKER_QUICK_VIEW_CLOSE_DELAY_MS);
  };

  const handlePointerLeave = (event: React.MouseEvent | React.PointerEvent) => {
    if (nodeContains(wrapRef.current, event.relatedTarget)) return;
    scheduleClose();
  };

  const handleBlur = (event: React.FocusEvent) => {
    if (nodeContains(wrapRef.current, event.relatedTarget)) return;
    scheduleClose();
  };

  const renderActions = () => (
    <div className="mt-2 flex flex-wrap gap-2 text-xs">
      <Link
        to={`/chart/${encodeURIComponent(symbol)}`}
        className="text-accent-blue underline"
        data-testid="quick-view-open-chart"
      >
        {copy.openChart}
      </Link>
      {envelope ? (
        <VisualIntelligenceAction
          envelope={envelope}
          question={lang === "es" ? `¿Por qué se mueve ${symbol}?` : `Why is ${symbol} moving?`}
          lang={lang}
          className="text-accent-blue underline"
        />
      ) : null}
    </div>
  );

  const closes = series.map((bar) => bar.close).filter((price) => Number.isFinite(price) && price > 0);
  const lastClose = closes[closes.length - 1];
  const chartLabel = lang === "es" ? `Evolución del precio de ${symbol}` : `${symbol} price trend`;
  const renderChart = () => open && lastClose != null ? (
    <div className="mt-2">
      <p className="text-xs font-semibold tabular-nums">
        {new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", {
          style: "currency", currency: "USD", maximumFractionDigits: lastClose < 1 ? 4 : 2,
        }).format(lastClose)}
      </p>
      {closes.length > 1 && (
        <div className="mt-1 h-28 w-full overflow-hidden rounded bg-muted/30">
          <Suspense fallback={<div className="h-full animate-pulse bg-muted" />}>
            <QuickViewPlot values={closes} positive={lastClose >= closes[0]} label={chartLabel} />
          </Suspense>
        </div>
      )}
    </div>
  ) : null;

  return (
    <div
      ref={wrapRef}
      className="relative inline-flex items-center gap-1"
      data-testid="ticker-quick-view"
      onMouseEnter={openDesktop}
      onMouseLeave={handlePointerLeave}
      onPointerEnter={openDesktop}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={openDesktop}
      onBlurCapture={handleBlur}
    >
      <Link
        to={href}
        className="font-medium text-accent-blue hover:underline"
        aria-expanded={desktopOpen}
        aria-controls={desktopOpen ? tooltipId : undefined}
      >
        {children}
      </Link>
      <button
        type="button"
        className="rounded border border-border px-1 text-[10px] text-muted-foreground md:hidden"
        aria-label={copy.quickView}
        onClick={() => setSheetOpen(true)}
      >
        {copy.quickView}
      </button>
      {desktopOpen ? (
        <div
          id={tooltipId}
          role="dialog"
          aria-labelledby={`${tooltipId}-title`}
          className="absolute left-0 top-full z-40 mt-0 hidden w-[320px] max-w-[90vw] rounded border border-border bg-background p-3 pt-4 shadow-lg md:block"
          data-testid="ticker-quick-view-preview"
          onMouseEnter={openDesktop}
          onPointerEnter={openDesktop}
        >
          <p id={`${tooltipId}-title`} className="text-sm font-semibold">{symbol}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{formatDelayDisclosure(delay, lang)}</p>
          {renderChart()}
          {renderActions()}
        </div>
      ) : null}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="md:hidden">
          <SheetHeader>
            <SheetTitle>{symbol}</SheetTitle>
          </SheetHeader>
          {sheetOpen ? (
            <div className="w-full p-1" data-testid="ticker-quick-view-sheet">
              <p className="text-[11px] text-muted-foreground">{formatDelayDisclosure(delay, lang)}</p>
              {renderChart()}
              {renderActions()}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
