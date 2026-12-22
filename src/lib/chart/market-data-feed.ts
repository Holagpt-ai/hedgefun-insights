import { getEtParts, isTradingDay, MARKET_EARLY_CLOSES } from "@/lib/market-calendar";
import { CHART_FEED_LIMITS } from "@/config/chart-renderer.config";
import { getAggregatesWithMeta } from "@/lib/polygon";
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
  minuteInterval?: number;
  regularHoursOnly?: boolean;
}

export interface CanonicalChartSeries {
  symbol: string;
  interval: ChartIntervalId;
  session: MarketSessionId;
  bars: NormalizedBar[];
  ohlcv: OHLCVData[];
  body: unknown;
  freshness: ChartFreshness;
  request: ChartAggregateRequest;
  usesPriorSessionFallback: boolean;
  cacheKey: string;
  sourceMeta: MarketDataClientMeta | null;
  fromClientCache: boolean;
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

function verifiedDataTimestamp(
  meta: MarketDataClientMeta | null,
  lastBarUtcMs: number | null,
): string | null {
  const sourceMs = meta?.sourceAsOfMs;
  const ms = sourceMs != null && Number.isFinite(sourceMs) ? sourceMs : lastBarUtcMs;
  return ms != null ? new Date(ms).toISOString() : null;
}

function buildFreshness(input: {
  bars: NormalizedBar[];
  meta: MarketDataClientMeta | null;
  session: MarketSessionId;
  usesPriorSessionFallback: boolean;
}): ChartFreshness {
  const lastBarUtcMs = input.bars.length ? input.bars[input.bars.length - 1].utcMs : null;
  const sourceAsOfMs = input.meta?.sourceAsOfMs ?? lastBarUtcMs;
  const parsedSession = parseMarketSession(input.meta?.marketSession);
  const delayClass: DataDelayClass = input.meta
    ? honestDelayClass(input.meta.providerDelay)
    : "delayed";
  return {
    lastBarUtcMs,
    sourceAsOfMs,
    delayClass,
    session: parsedSession === "unknown" ? input.session : parsedSession,
    usesPriorSessionFallback: input.usesPriorSessionFallback,
    dataTimestamp: verifiedDataTimestamp(input.meta, lastBarUtcMs),
  };
}

async function loadRawWindow(
  symbol: string,
  request: ChartAggregateRequest,
  from: string,
  to: string,
): Promise<{
  bars: NormalizedBar[];
  meta: MarketDataClientMeta | null;
  body: unknown;
  fromClientCache: boolean;
}> {
  const result = await getAggregatesWithMeta(
    symbol,
    request.multiplier,
    request.timespan,
    from,
    to,
  );
  return {
    bars: normalizeAggregateBars(extractRawBars(result.body)),
    meta: result.meta ?? null,
    body: result.body,
    fromClientCache: Boolean(result.fromClientCache),
  };
}

export async function loadCanonicalChartSeries(query: ChartFeedQuery): Promise<CanonicalChartSeries> {
  const symbol = query.symbol.trim().toUpperCase();
  const now = query.now ?? new Date();
  const request = resolveChartAggregateRequest(query.rangeId, now);
  if (request.timespan === "minute" && query.minuteInterval !== undefined) {
    request.multiplier = query.minuteInterval;
  }
  const interval = intervalFromAggregateRequest(request);
  const requestedSession = query.session ?? "regular";
  const provisionalKey = JSON.stringify([request.from, request.to, request.rangeId, query.regularHoursOnly, chartFeedCacheKey({
    symbol,
    interval,
    session: requestedSession,
    dataTimestamp: null,
  })]);

  const pending = inflight.get(provisionalKey);
  if (pending) return pending;

  const work = (async () => {
    let usesPriorSessionFallback = false;
    const loadWindow = async (from: string, to: string) => {
      const loaded = await loadRawWindow(symbol, request, from, to);
      if (!query.regularHoursOnly || request.timespan !== "minute") return loaded;
      const bars = loaded.bars.filter((bar) => {
        const { date, weekday, minutes } = getEtParts(new Date(bar.utcMs));
        return isTradingDay(date, weekday) && minutes >= 570
          && minutes + request.multiplier <= (MARKET_EARLY_CLOSES[date] ?? 960);
      });
      return { ...loaded, bars };
    };
    let loaded = await loadWindow(request.from, request.to);
    if (request.granularity === "intraday" && request.rangeId === "1D" && loaded.bars.length === 0) {
      for (const sessionDate of intradayFallbackSessionDates(now).slice(1)) {
        loaded = await loadWindow(sessionDate, sessionDate);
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
      body: loaded.body,
      freshness,
      request,
      usesPriorSessionFallback,
      cacheKey,
      sourceMeta: loaded.meta,
      fromClientCache: loaded.fromClientCache,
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
