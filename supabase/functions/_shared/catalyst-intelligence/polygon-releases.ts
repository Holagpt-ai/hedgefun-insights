import { sha256Hex } from "../catalyst/contract.ts";
import { loadConfiguredSource, safeFetch, SourceFetchError } from "./source-fetch.ts";
import { canonicalHttpsUrl, toIsoDate, toUtcIso } from "./normalize.ts";
import type { SourceRunContext } from "./types.ts";

// Dedicated registry entries only. Never turn a refusal into another request.
const base = "https://api.polygon.io/v2/reference/news?order=desc&sort=published_utc";
export const wireUrl = base + "&limit=100";

function object(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

export function releaseItems(body: string, now: Date) {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new SourceFetchError("invalid_news_payload", 200, false);
  }
  if (!object(data) || data.status !== "OK" || !Array.isArray(data.results)) {
    throw new SourceFetchError("invalid_news_payload", 200, false);
  }
  const seen = new Set<string>();
  const items = [];
  for (const row of data.results.slice(0, 100)) {
    if (!object(row) || typeof row.title !== "string" || !row.title.trim() ||
      typeof row.article_url !== "string" || typeof row.published_utc !== "string") continue;
    const publishedAt = toUtcIso(row.published_utc);
    if (!publishedAt || Date.parse(publishedAt) > now.getTime() || !toIsoDate(row.published_utc.slice(0, 10)) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(row.published_utc)) continue;
    let link: URL;
    try {
      link = new URL(row.article_url);
    } catch {
      continue;
    }
    const domain = "globenewswire.com";
    if (link.protocol !== "https:" || link.username || link.password || link.port ||
      ![domain, "www." + domain].includes(link.hostname)) continue;
    if (!link.pathname.startsWith("/news-release/")) continue;
    link.search = "";
    const url = canonicalHttpsUrl(link.href);
    if (!url || seen.has(url)) continue;
    const title = row.title.trim().slice(0, 500);
    const summary = typeof row.description === "string" ? row.description.slice(0, 1500) : "";
    seen.add(url);
    // The upstream ticker list is a search hint, never an attribution override.
    items.push({ id: url, url, title, summary, publishedAt });
  }
  return items;
}

export async function loadWireNews(ctx: SourceRunContext): Promise<string | null> {
  const s = ctx.source;
  if (s.sourceKey !== "polygon-globenewswire-news") return loadConfiguredSource(ctx);
  const url = wireUrl;
  if (!s.enabled || s.url !== url || s.hostname !== "api.polygon.io" || s.feedFormat !== "json" ||
    s.sourceType !== "NEWS_PR" ||
    s.ticker !== null || s.cik ||
    s.authorityKey !== "globenewswire" ||
    s.evidenceTier !== "TIER_2_STRONG_SECONDARY") {
    throw new SourceFetchError("invalid_news_source", null, false);
  }
  const key = ctx.readNewsKey?.()?.trim();
  if (!key) throw new SourceFetchError("news_access_disabled", null, false);
  const result = await safeFetch({
    url, userAgent: ctx.userAgent, blockSecDestinations: true, rejectRedirects: true,
    fetchImpl: async (target, init) => {
      if (target !== url) throw new Error("unexpected news destination");
      const headers = new Headers(init?.headers);
      headers.set("Authorization", "Bearer " + key);
      return ctx.fetchImpl(url, { ...init, headers, redirect: "manual" });
    },
  });
  // Ignore request_id and next_url. Only parsed content affects continuation.
  const body = JSON.stringify(releaseItems(result.body, ctx.now));
  const hash = await sha256Hex(body);
  ctx.fetchState.contentHash = hash;
  if (!ctx.fetchState.forceFullFetch && s.lastContentHash === hash) {
    ctx.fetchState.unchanged = true;
    return null;
  }
  return body;
}
