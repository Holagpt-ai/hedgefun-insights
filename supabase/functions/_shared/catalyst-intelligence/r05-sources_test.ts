import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { newsPrAdapter } from "./adapters/news-pr.ts";
import { companyEventsAdapter } from "./adapters/company-events.ts";
import { wireUrl } from "./polygon-releases.ts";
import { SourceFetchError } from "./source-fetch.ts";
import type { SourceRunContext } from "./types.ts";

function context(events: boolean, fetchImpl: typeof fetch): SourceRunContext {
  const url = events ? "https://investors.hpe.com/rss/news" : wireUrl;
  return {
    now: new Date("2026-11-03T12:00:00Z"), userAgent: "fixture", itemLimit: 8,
    fetchImpl, readNewsKey: () => "test-only", allowFixtures: true,
    fetchState: { unchanged: false, etag: null, lastModified: null, contentHash: null, checkpoint: null },
    source: {
      sourceKey: events ? "hpe-news-calendar" : "polygon-globenewswire-news",
      id: "fixture", enabled: true, hostname: new URL(url).hostname, url, priority: 1,
      ticker: events ? "HPE" : null, companyName: null, cik: null,
      sourceType: events ? "COMPANY_EVENTS" : "NEWS_PR", feedFormat: events ? "rss" : "json",
      authorityKey: events ? "hpe" : "globenewswire", pollIntervalSeconds: 900,
      evidenceTier: events ? "TIER_1_PRIMARY" : "TIER_2_STRONG_SECONDARY",
      lastSuccessAt: null, lastContentHash: null, lastEtag: null, lastModified: null,
      failureCount: 0, backoffUntil: null, lastErrorCategory: null, metadata: {},
    },
  };
}

const row = {
  title: "Example Co reports quarterly results", description: "Sample earnings",
  article_url: "https://www.globenewswire.com/news-release/2026/11/02/example.html",
  published_utc: "2026-11-02T15:00:00Z", tickers: ["NOTPROOF"],
};

Deno.test("R05 wire uses a pinned bearer request and never trusts provider ticker hints", async () => {
  let requestId = 0;
  const ctx = context(false, (url, init) => {
    assertEquals(url, wireUrl);
    assertEquals(init?.redirect, "manual");
    assertEquals(new Headers(init?.headers).get("Authorization"), "Bearer test-only");
    return Promise.resolve(Response.json({ status: "OK", request_id: ++requestId, results: [
      row, { ...row, article_url: row.article_url + "?utm_campaign=test" },
      { ...row, article_url: "https://globenewswire.com.example.org/news-release/fake" },
      { ...row, article_url: row.article_url + "2", published_utc: "invalid" },
    ] }));
  });
  const items = await newsPrAdapter.discover(ctx);
  assertEquals(items.length, 1);
  assertEquals(items[0].canonicalUrl, row.article_url);
  assertEquals(items[0].metadata.ticker, undefined);
  assertEquals(JSON.stringify(items).includes("test-only"), false);
  ctx.source.lastContentHash = ctx.fetchState.contentHash;
  assertEquals(await newsPrAdapter.discover(ctx), []);
  assertEquals(ctx.fetchState.unchanged, true);
  ctx.fetchState.forceFullFetch = true;
  assertEquals((await newsPrAdapter.discover(ctx)).length, 1);
});

Deno.test("R05 missing access, wrong host or inflated trust makes zero calls", async () => {
  let calls = 0;
  const ctx = context(false, () => { calls++; return Promise.resolve(new Response()); });
  ctx.readNewsKey = () => undefined;
  await assertRejects(() => newsPrAdapter.discover(ctx), SourceFetchError);
  ctx.readNewsKey = () => "test-only";
  ctx.source.url += "&other=1";
  await assertRejects(() => newsPrAdapter.discover(ctx), SourceFetchError);
  ctx.source.url = wireUrl;
  ctx.source.evidenceTier = "TIER_1_PRIMARY";
  await assertRejects(() => newsPrAdapter.discover(ctx), SourceFetchError);
  assertEquals(calls, 0);
});

Deno.test("R05 redirects, rate limits and bad JSON cannot advance a wire checkpoint", async () => {
  for (const response of [
    Response.redirect("https://example.org/"),
    new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    new Response("<html>denied</html>"), Response.json({ status: "ERROR", results: [] }),
  ]) {
    let calls = 0;
    const ctx = context(false, () => { calls++; return Promise.resolve(response); });
    const err = await assertRejects(() => newsPrAdapter.discover(ctx), SourceFetchError);
    if (response.status === 429) assertEquals(err.retryAfterSeconds, 120);
    assertEquals(calls, 1);
    assertEquals(ctx.fetchState.contentHash, null);
  }
});

function feed(summary: string, title = "HPE to host earnings webcast", host = "www.hpe.com") {
  return "<rss><channel><item><title>" + title + "</title><description>" + summary +
    "</description><link>https://" + host + "/newsroom/example</link>" +
    "<pubDate>Mon, 02 Nov 2026 15:00:00 GMT</pubDate></item></channel></rss>";
}

Deno.test("R05 issuer event separates release timestamp from calendar date without inventing a time", async () => {
  const ctx = context(true, () => Promise.resolve(new Response(feed("Call scheduled for Monday, November 23, 2026"))));
  const items = await companyEventsAdapter.discover(ctx);
  assertEquals(items.length, 1);
  const candidate = await companyEventsAdapter.normalize(items[0], ctx);
  assertEquals(candidate?.scheduledDate, "2026-11-23");
  assertEquals(candidate?.scheduledStart, null);
  assertEquals(candidate?.raw.publishedAt, "2026-11-02T15:00:00.000Z");
  assertEquals(candidate?.isAnnouncement, false);
  assertEquals(candidate?.metadata.calendar_only, true);
});

Deno.test("R05 missing, ambiguous, canceled, stale or third-party events stay out", async () => {
  for (const body of [
    "<rss><channel></channel></rss>", feed("On November 23, 2026", ""),
    feed("On November 23"), feed("On November 23, 2026 and on November 25, 2026"),
    feed("On November 23, 2026", "HPE reports quarterly earnings"),
    feed("On November 23, 2026", undefined, "hpe.com.example.org"),
    feed("On October 20, 2026"), feed("Canceled on November 23, 2026"),
  ]) {
    const ctx = context(true, () => Promise.resolve(new Response(body)));
    assertEquals(await companyEventsAdapter.discover(ctx), []);
  }
});

Deno.test("R05 a denial page cannot masquerade as an empty issuer feed", async () => {
  const ctx = context(true, () => Promise.resolve(new Response("<html>blocked</html>")));
  await assertRejects(() => companyEventsAdapter.discover(ctx), SourceFetchError);
});

Deno.test("R05 HPE rejects redirects before forwarding and preserves legacy empty ICS handling", async () => {
  let calls = 0;
  const ctx = context(true, () => { calls++; return Promise.resolve(Response.redirect("https://example.org/")); });
  await assertRejects(() => companyEventsAdapter.discover(ctx), SourceFetchError);
  assertEquals(calls, 1);
  ctx.source.sourceKey = "hpe-events-calendar-ics";
  ctx.source.url = "https://example.test/events.ics";
  ctx.source.feedFormat = "ics";
  ctx.fetchImpl = () => Promise.resolve(new Response("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:\r\nEND:VEVENT\r\nEND:VCALENDAR"));
  const items = await companyEventsAdapter.discover(ctx);
  assertEquals(items.length, 1);
  assertEquals(await companyEventsAdapter.normalize(items[0], ctx), null);
});
