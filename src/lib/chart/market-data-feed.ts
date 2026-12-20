import { CHART_FEED_LIMITS } from "@/config/chart-renderer.config";
import { getAggregates } from "@/lib/polygon";
import type { MarketDataClientMeta } from "@/lib/market-data/client-session-cache";
import {
  intradayFallbackSessionDates,
  resolveChartAggregateRequest,
  type ChartAggregateRequest,
} from "@/lib/stock-chart/chart-ranges";
import { normalizeAggregateBars, toOhlcvSeries, type NormalizedBar } from "@/lib/stock-chart/normalize-bars";
import { intervalFromAggregateRequest } from "./intervals";
import { honestDelayClass, parseMarketSession } from "./session";
import type {
  ChartFreshness,
  ChartIntervalId,
  DataDelayClass,
  MarketSessionId,
  OHLCVData,
} from "./types";

export interface ChartFeedQuery {
  symbol: string;
  rangeId: string;
  session?: MarketSessionId;
  now?: Date;
}

export interface CanonicalChartSeries {
  symbol: string;
  interval: ChartIntervalId;
  session: MarketSessionId;
  bars: NormalizedBar[];
  ohlcv: OHLCVData[];
  freshness: ChartFreshness;
  request: ChartAggregateRequest;
  usesPriorSessionFallback: boolean;
  cacheKey: string;
  sourceMeta: MarketDataClientMeta | null;
}

export function chartFeedCacheKey(input: {
  symbol: string;
  interval: ChartIntervalId;
  session: MarketSessionId;
  dataTimestamp?: string | null;
}): string {
  return [
    input.symbol.trim().toUpperCase(),
    input.interval,
    input.session,
    input.dataTimestamp ?? "open",
  ].join("|");
}

const inflight = new Map<string, Promise<CanonicalChartSeries>>();
let prefetchInFlight = 0;
const prefetchWaiters: Array<() => void> = [];

export function resetChartFeedCacheForTests(): void {
  inflight.clear();
  prefetchInFlight = 0;
  prefetchWaiters.length = 0;
}

function extractRawBars(payload: unknown): unknown {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object" && Array.isArray((payload as { results?: unknown }).results)) {
    return (payload as { results: unknown[] }).results;
  }
  return payload;
}

function buildFreshness(input: {
  bars: NormalizedBar[];
  meta: MarketDataClientMeta | null;
  session: MarketSessionId;
  usesPriorSessionFallback: boolean;
}): ChartFreshness {
  const lastBarUtcMs = input.bars.length ? input.bars[input.bars.length - 1].utcMs : null;
  const sourceAsOfMs = input.meta?.sourceAsOfMs ?? lastBarUtcMs;
  const delayClass: DataDelayClass = input.meta
    ? honestDelayClass(input.meta.providerDelay)
    : "delayed";
  return {
    lastBarUtcMs,
    sourceAsOfMs,
    delayClass,
    session: parseMarketSession(input.meta?.marketSession) === "unknown"
      ? input.session
      : parseMarketSession(input.meta?.marketSession),
    usesPriorSessionFallback: input.usesPriorSessionFallback,
    dataTimestamp: sourceAsOfMs != null ? new Date(sourceAsOfMs).toISOString() : null,
  };
}

async function loadRawWindow(
  symbol: string,
  request: ChartAggregateRequest,
  from: string,
  to: string,
): Promise<{ bars: NormalizedBar[]; meta: MarketDataClientMeta | null }> {
  const payload = await getAggregates(
    symbol,
    request.multiplier,
    request.timespan,
    from,
    to,
  );
  return {
    bars: normalizeAggregateBars(extractRawBars(payload)),
    meta: null,
  };
}

export async function loadCanonicalChartSeries(query: ChartFeedQuery): Promise<CanonicalChartSeries> {
  const symbol = query.symbol.trim().toUpperCase();
  const now = query.now ?? new Date();
  const request = resolveChartAggregateRequest(query.rangeId, now);
  const interval = intervalFromAggregateRequest(request);
  const requestedSession = query.session ?? "regular";
  const provisionalKey = chartFeedCacheKey({
    symbol,
    interval,
    session: requestedSession,
    dataTimestamp: null,
  });

  const pending = inflight.get(provisionalKey);
  if (pending) return pending;

  const work = (async () => {
    let usesPriorSessionFallback = false;
    let loaded = await loadRawWindow(symbol, request, request.from, request.to);
    if (request.granularity === "intraday" && request.rangeId === "1D" && loaded.bars.length === 0) {
      for (const sessionDate of intradayFallbackSessionDates(now).slice(1)) {
        loaded = await loadRawWindow(symbol, request, sessionDate, sessionDate);
        if (loaded.bars.length > 0) {
          usesPriorSessionFallback = true;
          break;
        }
      }
    }

    const freshness = buildFreshness({
      bars: loaded.bars,
      meta: loaded.meta,
      session: requestedSession,
      usesPriorSessionFallback,
    });
    const cacheKey = chartFeedCacheKey({
      symbol,
      interval,
      session: freshness.session,
      dataTimestamp: freshness.dataTimestamp,
    });
    const series: CanonicalChartSeries = {
      symbol,
      interval,
      session: freshness.session,
      bars: loaded.bars,
      ohlcv: toOhlcvSeries(loaded.bars, request.granularity),
      freshness,
      request,
      usesPriorSessionFallback,
      cacheKey,
      sourceMeta: loaded.meta,
    };
    return series;
  })().finally(() => {
    inflight.delete(provisionalKey);
  });

  inflight.set(provisionalKey, work);
  return work;
}

async function acquirePrefetchSlot(): Promise<void> {
  if (prefetchInFlight < CHART_FEED_LIMITS.hoverPrefetchConcurrency) {
    prefetchInFlight += 1;
    return;
  }
  await new Promise<void>((resolve) => prefetchWaiters.push(resolve));
  prefetchInFlight += 1;
}

function releasePrefetchSlot(): void {
  prefetchInFlight = Math.max(0, prefetchInFlight - 1);
  const next = prefetchWaiters.shift();
  next?.();
}

/** Bounded hover prefetch. Callers must abort via the returned promise ignore path. */
export async function prefetchCanonicalChartSeries(query: ChartFeedQuery, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return;
  await acquirePrefetchSlot();
  try {
    if (signal?.aborted) return;
    await loadCanonicalChartSeries(query);
  } finally {
    releasePrefetchSlot();
  }
}

export function formatDelayDisclosure(freshness: ChartFreshness, lang: "en" | "es"): string {
  const stamp = freshness.lastBarUtcMs
    ? new Date(freshness.lastBarUtcMs).toLocaleString(lang === "es" ? "es-US" : "en-US", {
      timeZone: "America/New_York",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    })
    : null;
  if (lang === "es") {
    if (!stamp) return "Datos de renta variable retrasados 15 minutos.";
    return `Datos retrasados 15 min. Última barra: ${stamp}.`;
  }
  if (!stamp) return "US equity data is delayed 15 minutes.";
  return `15-minute delayed data. Last bar: ${stamp}.`;
}
