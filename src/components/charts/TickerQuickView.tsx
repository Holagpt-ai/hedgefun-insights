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

const StocksistChart = lazy(() => import("./StocksistChart"));

function isDesktopPointer(): boolean {
  return typeof window !== "undefined"
    && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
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
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const open = desktopOpen || sheetOpen;

  useEffect(() => {
    if (open) onPrefetch?.();
  }, [open, onPrefetch]);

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

  const preview = (
    <div className="w-[280px] max-w-[90vw] rounded border border-border bg-background p-3 shadow-lg" role="dialog" aria-labelledby={tooltipId}>
      <p id={tooltipId} className="text-sm font-semibold">{symbol}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{formatDelayDisclosure(delay, lang)}</p>
      {open ? (
        <Suspense fallback={<div className="mt-2 h-[140px] animate-pulse rounded bg-muted" />}>
          <StocksistChart data={series} ticker={symbol} height={140} hideToolbar chartType="area" />
        </Suspense>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <Link to={`/chart/${encodeURIComponent(symbol)}`} className="text-accent-blue underline">{copy.openChart}</Link>
        {envelope ? (
          <VisualIntelligenceAction
            envelope={envelope}
            question={lang === "es" ? `¿Por qué se mueve ${symbol}?` : `Why is ${symbol} moving?`}
            lang={lang}
            className="text-accent-blue underline"
          />
        ) : null}
      </div>
    </div>
  );

  return (
    <span ref={wrapRef} className="relative inline-flex items-center gap-1">
      <Link
        to={href}
        className="font-medium text-accent-blue hover:underline"
        onMouseEnter={() => {
          if (isDesktopPointer()) setDesktopOpen(true);
        }}
        onMouseLeave={() => setDesktopOpen(false)}
        onFocus={() => {
          if (isDesktopPointer()) setDesktopOpen(true);
        }}
        onBlur={() => setDesktopOpen(false)}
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
        <span className="absolute left-0 top-full z-40 mt-1 hidden md:block">{preview}</span>
      ) : null}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="md:hidden">
          <SheetHeader>
            <SheetTitle>{symbol}</SheetTitle>
          </SheetHeader>
          {preview}
        </SheetContent>
      </Sheet>
    </span>
  );
}
