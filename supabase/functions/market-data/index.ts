import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { emptyFloatRecord, resolveFloatProviderResult } from "../_shared/market-data/float.ts";
import {
  type FloatStoreDb,
  persistMassiveFloatRecord,
} from "../_shared/market-data/symbol-free-float-store.ts";
import { polygonEquityTicker } from "../_shared/markets/polygon-symbol.ts";
import {
  assembleRadarNewsResponse,
  finnhubDateWindow,
  RADAR_NEWS_CACHE_TTL_MS,
  RADAR_NEWS_LIMIT,
  RADAR_NEWS_LOOKBACK_HOURS,
  shouldCacheRadarNews,
  type ProviderNewsFetch,
} from "../_shared/market-data/radar-news.ts";
import { resolveMarketDataClientIdentity } from "../_shared/market-data/client-identity.ts";
import { consumeInstanceRequestGuard } from "../_shared/market-data/instance-request-guard.ts";
import { fetchMassive } from "../_shared/market-data/massive-fetch.ts";
import { maybeLogMarketDataMeters, noteOtherDeny } from "../_shared/market-data/market-data-meters.ts";
import {
  aggregateCacheKey,
  describeAggregatePayload,
  describeSnapshotPayload,
  isClosedAggregateWindow,
  marketDataCacheHeaders,
  snapshotCacheKey,
} from "../_shared/market-data/market-cache-record.ts";
import { getSharedMarketCacheDeps, resolveSharedMarketData } from "../_shared/market-data/shared-market-cache.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "X-Market-Data-Freshness, X-Market-Data-Cache-Freshness, X-Market-Data-Source-As-Of, X-Market-Data-Cache, X-Market-Data-Cache-Age-Ms, X-Market-Data-Provider-Delay, X-Market-Data-Market-Session",
};

const POLYGON_BASE = "https://api.polygon.io";

const NAME_SUFFIXES = [
  /\s+Common\s+Stock$/i, /\s+Common\s+Shares$/i, /\s+Ordinary\s+Shares?$/i,
  /\s+Class\s+[A-Z]\d?.*$/i, /\s+Warrants?$/i, /\s+Warrant$/i,
  /\s+Rights?\s*\(.*?\)$/i, /\s+Rights?$/i, /\s+Units?$/i,
  /\s+American\s+Depositary\s+Shares?$/i, /\s+Depositary\s+Shares?$/i,
  /\s+Subordinate\s+Voting\s+Shares?$/i, /\s+Multiple\s+Voting\s+Shares?$/i,
  /\s+Trust$/i,
  /,?\s+Inc\.?$/i, /,?\s+Corp\.?$/i, /,?\s+Ltd\.?$/i, /,?\s+LLC$/i,
  /,?\s+plc$/i, /,?\s+N\.?V\.?$/i, /,?\s+S\.?A\.?$/i, /,?\s+Co\.?$/i,
  /\s+\(.*?\)\s*$/,
];

function cleanName(name: string): string {
  let cleaned = name;
  for (let i = 0; i < 3; i++) {
    for (const re of NAME_SUFFIXES) {
      cleaned = cleaned.replace(re, "");
    }
  }
  return cleaned.trim() || name;
}

function polyUrl(path: string, params: Record<string, string> = {}): string {
  const API_KEY = Deno.env.get("POLYGON_API_KEY")!;
  const url = new URL(`${POLYGON_BASE}${path}`);
  url.searchParams.set("apiKey", API_KEY);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return url.toString();
}

const OTHER_GUARDED_ROUTES = new Set([
  "gainers",
  "losers",
  "details",
  "float",
  "news",
  "radar-news",
  "prev-close",
  "dividends",
  "splits",
  "ipos",
  "search",
  "all-dividends",
  "all-splits",
]);

async function fetchWithRetry(url: string, beforeExtraAttempt?: () => boolean): Promise<Response> {
  let first = true;
  const result = await fetchMassive(url, {
    beforeAttempt: () => {
      if (first) {
        first = false;
        return true;
      }
      return beforeExtraAttempt ? beforeExtraAttempt() : true;
    },
  });
  if (result.kind === "response") return result.response;
  throw new Error(result.kind === "quota" ? "rate_limited" : "Max retries exceeded");
}

// --- In-memory cache (persists for edge function instance lifetime) ---
const cache = new Map<string, { data: unknown; ts: number }>();
const lastSuccess = new Map<string, unknown>();
const CACHE_TTL = 60_000;
const FLOAT_CACHE_TTL = 12 * 60 * 60 * 1000;
const RADAR_NEWS_CACHE_TTL = RADAR_NEWS_CACHE_TTL_MS;

function getCached(key: string, ttl: number = CACHE_TTL): unknown | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > ttl) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function getLastSuccess(key: string): unknown | null {
  return lastSuccess.get(key) ?? null;
}

function setCache(key: string, data: unknown): void {
  cache.set(key, { data, ts: Date.now() });
  lastSuccess.set(key, data);
}

const UNAVAILABLE_MOVERS = {
  status: "ERROR",
  message: "Data temporarily unavailable",
  tickers: [],
  results: [],
  data: [],
};

function wrapLastSuccessTickers(tickers: unknown[]): Record<string, unknown> {
  return {
    tickers,
    status: "stale",
    freshness: "last_success",
  };
}

function lastSuccessOrUnavailable(cacheKey: string): unknown {
  const prior = getLastSuccess(cacheKey);
  if (Array.isArray(prior)) {
    return wrapLastSuccessTickers(prior);
  }
  return UNAVAILABLE_MOVERS;
}

function rateLimitedResponse(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: "rate_limited" }), {
    status: 429,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Retry-After": String(retryAfterSeconds),
      "Cache-Control": "no-store",
    },
  });
}

function upstreamUnavailableResponse(): Response {
  return new Response(JSON.stringify({ error: "upstream_unavailable" }), {
    status: 502,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  const cors = corsHeaders;
  let staleFallbackKey: string | null = null;

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const tickerRaw = searchParams.get("ticker");
    const ticker = tickerRaw == null || tickerRaw.trim() === ""
      ? null
      : polygonEquityTicker(tickerRaw);
    if (tickerRaw != null && tickerRaw.trim() !== "" && ticker == null) {
      return new Response(JSON.stringify({ error: "unsupported_symbol", reason_code: "SYMBOL_UNSUPPORTED" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    console.log("[market-data] type:", type, "POLYGON_KEY:", Deno.env.get("POLYGON_API_KEY") ? "KEY_PRESENT" : "KEY_MISSING");
    maybeLogMarketDataMeters(Date.now());

    let extraAttempt: () => boolean = () => true;
    if (type && OTHER_GUARDED_ROUTES.has(type)) {
      if (!consumeInstanceRequestGuard(Date.now())) {
        noteOtherDeny();
        maybeLogMarketDataMeters(Date.now());
        return rateLimitedResponse(60);
      }
      extraAttempt = () => {
        const allowed = consumeInstanceRequestGuard(Date.now());
        if (!allowed) noteOtherDeny();
        return allowed;
      };
    }
    const fetchGuarded = (url: string) => fetchWithRetry(url, extraAttempt);

    let data: unknown;
    let cacheHeaders: Record<string, string> = {};

    switch (type) {
      case "gainers":
      case "losers": {
        const cacheKey = type;
        staleFallbackKey = cacheKey;
        const cached = getCached(cacheKey);
        if (cached) {
          data = cached;
          break;
        }

        const endpoint = type === "gainers" ? "gainers" : "losers";
        let res: Response;
        try {
          res = await fetchGuarded(polyUrl(`/v2/snapshot/locale/us/markets/stocks/${endpoint}`));
        } catch {
          data = lastSuccessOrUnavailable(cacheKey);
          break;
        }
        if (!res.ok) {
          data = lastSuccessOrUnavailable(cacheKey);
          break;
        }
        let json: { tickers?: unknown };
        try {
          json = await res.json();
        } catch {
          data = lastSuccessOrUnavailable(cacheKey);
          break;
        }
        console.log("[market-data] polygon response status:", res.status, "tickers count:", Array.isArray(json.tickers) ? json.tickers.length : 0);
        if (!Array.isArray(json.tickers)) {
          data = lastSuccessOrUnavailable(cacheKey);
          break;
        }
        const tickers = json.tickers.slice(0, 20);

        // Enrich with company names from stocks table first
        const symbols = tickers.map((t: any) => t.ticker).filter(Boolean);
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );
        const { data: stockRows } = await supabase
          .from("stocks")
          .select("symbol, name")
          .in("symbol", symbols);
        const nameMap = new Map((stockRows ?? []).map((r: any) => [r.symbol, r.name]));

        const { data: typeRows } = await supabase
          .from("ticker_search")
          .select("symbol, type")
          .in("symbol", symbols);
        const typeMap = new Map((typeRows ?? []).map((r: { symbol: string; type: string | null }) => [r.symbol, r.type]));

        // For tickers not in DB, batch-fetch names from Massive reference API
        const missing = symbols.filter((s: string) => !nameMap.has(s));
        if (missing.length > 0) {
          const fetches = missing.slice(0, 10).map(async (sym: string) => {
            try {
              const r = await fetchGuarded(polyUrl(`/v3/reference/tickers/${sym}`));
              if (r.ok) {
                const j = await r.json();
                if (j.results?.name) nameMap.set(sym, j.results.name);
              }
            } catch {}
          });
          await Promise.all(fetches);
        }

        data = tickers.flatMap((t: Record<string, unknown>) => {
          const ticker = typeof t.ticker === "string" ? t.ticker : "";
          const day = t.day && typeof t.day === "object" ? t.day as Record<string, unknown> : {};
          const min = t.min && typeof t.min === "object" ? t.min as Record<string, unknown> : {};
          const lastTrade = t.lastTrade && typeof t.lastTrade === "object" ? t.lastTrade as Record<string, unknown> : {};
          const dayC = typeof day.c === "number" && Number.isFinite(day.c) && day.c > 0 ? day.c : null;
          const lastP = typeof lastTrade.p === "number" && Number.isFinite(lastTrade.p) && lastTrade.p > 0 ? lastTrade.p : null;
          const minC = typeof min.c === "number" && Number.isFinite(min.c) && min.c > 0 ? min.c : null;
          const price = dayC ?? lastP ?? minC;
          if (!ticker || price === null) {
            let asOf = "none";
            if (typeof lastTrade.t === "number" && Number.isFinite(lastTrade.t) && lastTrade.t > 0) {
              const ms = lastTrade.t > 1e14 ? Math.round(lastTrade.t / 1e6) : lastTrade.t;
              if (Number.isFinite(ms) && ms > 0) asOf = new Date(ms).toISOString();
            }
            console.log([
              "mover_rejected",
              `symbol=${ticker || "unknown"}`,
              "provider=polygon",
              `provider_as_of=${asOf}`,
              "reason=invalid_current_price",
            ].join(" "));
            return [];
          }
          const instrumentType = typeMap.get(ticker) ?? null;
          return [{
            ...t,
            name: cleanName(nameMap.get(ticker) || ticker),
            price,
            instrument_type: instrumentType,
            type: instrumentType,
          }];
        });

        // GET reads must not silently mutate production mover rows.
        // After-hours classification is persisted by sync-after-hours-movers.
        // Do not persist snapshots here: market_movers has no unique current-row identity.

        if (Array.isArray(data) && data.length > 0) setCache(cacheKey, data);
        break;
      }
      case "snapshot": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const resolved = await resolveSharedMarketData(getSharedMarketCacheDeps(), {
          kind: "snapshot",
          cacheKey: snapshotCacheKey(ticker),
          coalesceKey: snapshotCacheKey(ticker),
          closed: false,
          sharePayload: true,
          surface: "quote",
          identity: resolveMarketDataClientIdentity(req),
          describe: describeSnapshotPayload,
          loadOrigin: async (consumeAttempt) => {
            const fetched = await fetchMassive(
              polyUrl(`/v2/snapshot/locale/us/markets/stocks/tickers/${ticker}`),
              { beforeAttempt: consumeAttempt },
            );
            if (fetched.kind === "quota") return { ok: false, reason: "quota" };
            if (fetched.kind !== "response" || !fetched.response.ok) return { ok: false, reason: "upstream" };
            const json = await fetched.response.json().catch(() => null);
            if (json == null || typeof json !== "object") return { ok: false, reason: "upstream" };
            return { ok: true, payload: (json as { ticker?: unknown }).ticker ?? null };
          },
        });
        if (!resolved.ok) {
          return resolved.error === "rate_limited"
            ? rateLimitedResponse(resolved.retryAfterSeconds)
            : upstreamUnavailableResponse();
        }
        data = resolved.data;
        cacheHeaders = marketDataCacheHeaders(resolved);
        break;
      }
      case "details": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const res = await fetchGuarded(polyUrl(`/v3/reference/tickers/${ticker}`));
        const json = await res.json();
        data = json.results ?? null;
        break;
      }
      case "float": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const cacheKey = `float:${ticker}`;
        const cached = getCached(cacheKey, FLOAT_CACHE_TTL);
        if (cached) {
          data = cached;
          break;
        }
        try {
          const res = await fetchGuarded(polyUrl("/stocks/vX/float", { ticker }));
          const json = res.ok ? await res.json().catch(() => null) : null;
          const result = resolveFloatProviderResult(ticker, { ok: res.ok, status: res.status }, json);
          data = result.data;
          if (result.cache) setCache(cacheKey, data);
          if (result.data.float != null) {
            try {
              const sb = createClient(
                Deno.env.get("SUPABASE_URL")!,
                Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
              );
              await persistMassiveFloatRecord(sb as unknown as FloatStoreDb, result.data, new Date().toISOString());
            } catch (persistErr) {
              console.warn("[market-data] float persist skipped", String(persistErr));
            }
          }
        } catch {
          data = emptyFloatRecord(ticker, "unavailable");
        }
        break;
      }
      case "news": {
        const limit = searchParams.get("limit") ?? "10";
        const newsTicker = ticker ?? "";
        const params: Record<string, string> = { limit, order: "desc" };
        if (newsTicker) params.ticker = newsTicker;
        const res = await fetchGuarded(polyUrl("/v2/reference/news", params));
        const json = await res.json();
        data = json.results ?? [];
        break;
      }
      case "radar-news": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const lookbackHours = Math.max(1, Math.min(Number(searchParams.get("lookback_hours") ?? RADAR_NEWS_LOOKBACK_HOURS) || RADAR_NEWS_LOOKBACK_HOURS, 48));
        const newsLimit = Math.max(1, Math.min(Number(searchParams.get("limit") ?? RADAR_NEWS_LIMIT) || RADAR_NEWS_LIMIT, 10));
        const cacheKey = `radar-news:${ticker}:${lookbackHours}:${newsLimit}`;
        const cachedNews = getCached(cacheKey, RADAR_NEWS_CACHE_TTL);
        if (cachedNews) {
          data = cachedNews;
          break;
        }

        const nowMs = Date.now();
        const dates = finnhubDateWindow(nowMs, lookbackHours);
        const finnhubKey = Deno.env.get("FINNHUB_API_KEY") ?? "";

        const fetchNewsProvider = async (url: string): Promise<ProviderNewsFetch> => {
          try {
            const res = await fetchGuarded(url);
            if (!res.ok) return { ok: false };
            const payload = await res.json().catch(() => null);
            if (payload == null) return { ok: false };
            return { ok: true, payload };
          } catch {
            return { ok: false };
          }
        };

        const [finnhub, massive] = await Promise.all([
          finnhubKey
            ? fetchNewsProvider(`https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(ticker)}&from=${dates.from}&to=${dates.to}&token=${finnhubKey}`)
            : Promise.resolve({ ok: false } as ProviderNewsFetch),
          fetchNewsProvider(polyUrl("/v2/reference/news", { ticker, limit: "20", order: "desc" })),
        ]);

        const assembled = assembleRadarNewsResponse(ticker, finnhub, massive, nowMs, lookbackHours, newsLimit);
        data = assembled;
        if (shouldCacheRadarNews(assembled.status)) setCache(cacheKey, assembled);
        break;
      }
      case "aggregates": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const multiplier = searchParams.get("multiplier") ?? "1";
        const timespan = searchParams.get("timespan") ?? "day";
        const from = searchParams.get("from") ?? "";
        const to = searchParams.get("to") ?? "";
        if (!from || !to) return new Response(JSON.stringify({ error: "from and to required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const cacheKey = aggregateCacheKey({ ticker, multiplier, timespan, from, to });
        const nowMs = Date.now();
        const closed = cacheKey != null && isClosedAggregateWindow(to, nowMs);
        const resolved = await resolveSharedMarketData(getSharedMarketCacheDeps(), {
          kind: "aggregates",
          cacheKey,
          coalesceKey: cacheKey ?? `agg:${ticker}:${multiplier}:${timespan}:${from}:${to}`,
          closed,
          sharePayload: cacheKey != null,
          surface: "bars",
          identity: resolveMarketDataClientIdentity(req),
          describe: describeAggregatePayload,
          loadOrigin: async (consumeAttempt) => {
            const limit = timespan === "minute" ? "50000" : "365";
            const fetched = await fetchMassive(
              polyUrl(`/v2/aggs/ticker/${ticker}/range/${multiplier}/${timespan}/${from}/${to}`, { adjusted: "true", sort: "asc", limit }),
              { beforeAttempt: consumeAttempt },
            );
            if (fetched.kind === "quota") return { ok: false, reason: "quota" };
            if (fetched.kind !== "response" || !fetched.response.ok) return { ok: false, reason: "upstream" };
            const json = await fetched.response.json().catch(() => null);
            if (json == null || typeof json !== "object") return { ok: false, reason: "upstream" };
            const results = (json as { results?: unknown }).results;
            return { ok: true, payload: Array.isArray(results) ? results : [] };
          },
        });
        if (!resolved.ok) {
          return resolved.error === "rate_limited"
            ? rateLimitedResponse(resolved.retryAfterSeconds)
            : upstreamUnavailableResponse();
        }
        data = resolved.data;
        cacheHeaders = marketDataCacheHeaders(resolved);
        break;
      }
      case "prev-close": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const res = await fetchGuarded(polyUrl(`/v2/aggs/ticker/${ticker}/prev`));
        const json = await res.json();
        data = json.results?.[0] ?? null;
        break;
      }
      case "dividends": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const divLimit = searchParams.get("limit") ?? "20";
        const res = await fetchGuarded(polyUrl(`/v3/reference/dividends`, { ticker, limit: divLimit, order: "desc" }));
        const json = await res.json();
        data = json.results ?? [];
        break;
      }
      case "splits": {
        if (!ticker) return new Response(JSON.stringify({ error: "ticker required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
        const splitsLimit = searchParams.get("limit") ?? "20";
        const res = await fetchGuarded(polyUrl(`/v3/reference/splits`, { ticker, limit: splitsLimit, order: "desc" }));
        const json = await res.json();
        data = json.results ?? [];
        break;
      }
      case "ipos": {
        const ipoStatus = searchParams.get("ipoStatus") ?? "history";
        const ipoLimit = searchParams.get("limit") ?? "20";
        const ipoParams: Record<string, string> = {
          status: ipoStatus,
          limit: ipoLimit,
          order: ipoStatus === "pending" ? "asc" : "desc",
          sort: "listing_date",
        };
        if (ipoStatus === "history") {
          const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
          ipoParams.listing_date_gte = ninetyDaysAgo;
        }
        const ipoRes = await fetchGuarded(polyUrl("/vX/reference/ipos", ipoParams));
        const ipoJson = await ipoRes.json();
        data = (ipoJson.results ?? []).map((r: any) => ({
          symbol: r.ticker ?? null,
          name: r.issuer_name ?? r.name ?? null,
          ipo_date: r.listing_date ?? r.announced_date ?? null,
          offer_price: r.final_issue_price ?? r.highest_offer_price ?? null,
          price_range: r.lowest_offer_price && r.highest_offer_price
            ? `$${r.lowest_offer_price} - $${r.highest_offer_price}` : null,
          status: ipoStatus === "pending" ? "upcoming" : "recent",
          exchange: r.primary_exchange ?? null,
          shares_offered: r.max_shares_offered ?? null,
          total_raised: r.total_offer_size ?? null,
        }));
        break;
      }
      case "search": {
        const query = searchParams.get("query")?.trim() ?? "";
        if (!query || query.length < 1) { data = []; break; }

        const supabaseSearch = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        const upperQuery = query.toUpperCase();

        const [exactMatch, prefixMatch, nameMatch] = await Promise.all([
          supabaseSearch
            .from("ticker_search")
            .select("symbol, name, exchange, type")
            .eq("symbol", upperQuery)
            .eq("active", true)
            .limit(1),
          supabaseSearch
            .from("ticker_search")
            .select("symbol, name, exchange, type")
            .ilike("symbol", `${upperQuery}%`)
            .eq("active", true)
            .neq("symbol", upperQuery)
            .order("symbol")
            .limit(5),
          supabaseSearch
            .from("ticker_search")
            .select("symbol, name, exchange, type")
            .ilike("name", `%${query}%`)
            .eq("active", true)
            .order("symbol")
            .limit(5),
        ]);

        const seen = new Set<string>();
        const merged: any[] = [];
        const addResult = (r: any) => {
          if (!seen.has(r.symbol)) {
            seen.add(r.symbol);
            merged.push({ ticker: r.symbol, name: r.name, exchange: r.exchange, type: r.type });
          }
        };

        (exactMatch.data ?? []).forEach(addResult);
        (prefixMatch.data ?? []).forEach(addResult);
        (nameMatch.data ?? []).forEach(addResult);

        data = merged.slice(0, 8);
        break;
      }
      case "all-dividends": {
        const limit = searchParams.get("limit") ?? "50";
        const res = await fetchGuarded(polyUrl(`/vX/reference/dividends`, { limit, sort: "ex_dividend_date", order: "desc" }));
        const json = await res.json();
        return new Response(JSON.stringify(json.results ?? []), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      case "all-splits": {
        const limit = searchParams.get("limit") ?? "50";
        const res = await fetchGuarded(polyUrl(`/vX/reference/splits`, { limit, sort: "execution_date", order: "desc" }));
        const json = await res.json();
        return new Response(JSON.stringify(json.results ?? []), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      default:
        return new Response(JSON.stringify({ error: "Invalid type. Use: gainers, losers, snapshot, details, float, news, radar-news, aggregates, prev-close, dividends, splits, ipos, search" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify(data), {
      headers: {
        ...cors,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=30",
        ...cacheHeaders,
      },
    });
  } catch (e) {
    console.error("market-data error:", e);
    const fallback = staleFallbackKey ? lastSuccessOrUnavailable(staleFallbackKey) : UNAVAILABLE_MOVERS;
    return new Response(JSON.stringify(fallback), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
