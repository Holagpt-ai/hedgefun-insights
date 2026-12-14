import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { enrichAuthoritativeCatalystFacts } from "./catalyst-authoritative-enrich.ts";
import { fetchAuthoritativeContent } from "./catalyst-authoritative-html-fetch.ts";
import type { CatalystRow } from "./catalyst-selection.ts";

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function countingFetch(calls: string[]): typeof fetch {
  return (input) => {
    const url = requestUrl(input);
    calls.push(url);
    if (url.includes("sec.gov")) {
      throw new Error("SEC network request is not allowed");
    }
    if (url.startsWith("https://investor.example/out")) {
      return Promise.resolve(new Response("", {
        status: 302,
        headers: { location: "https://www.sec.gov/Archives/edgar/data/1/doc.htm" },
      }));
    }
    if (url.startsWith("https://www.reuters.com/")) {
      return Promise.resolve(new Response(
        "<html><body>Reuters reported the event without a new numeric target.</body></html>",
        { status: 200, headers: { "content-type": "text/html" } },
      ));
    }
    return Promise.resolve(new Response("<html><body>Company update.</body></html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    }));
  };
}

Deno.test("direct SEC hosts are not requested", async () => {
  const calls: string[] = [];
  const urls = [
    "https://sec.gov/Archives/edgar/data/1/a.htm",
    "https://www.sec.gov/Archives/edgar/data/1/a.htm",
    "https://data.sec.gov/submissions/CIK0001.json",
    "https://efts.sec.gov/LATEST/search-index",
  ];
  for (const url of urls) {
    const result = await fetchAuthoritativeContent(url, { fetchImpl: countingFetch(calls) });
    assertEquals(result.deferredReason, "sec_access_restricted");
    assertEquals(result.body, "");
  }
  assertEquals(calls, []);
});

Deno.test("a redirect into sec.gov is not followed", async () => {
  const calls: string[] = [];
  const result = await fetchAuthoritativeContent("https://investor.example/out", {
    fetchImpl: countingFetch(calls),
  });
  assertEquals(calls, ["https://investor.example/out"]);
  assertEquals(result.deferredReason, "sec_access_restricted");
  assertEquals(result.body, "");
});

Deno.test("non-SEC enrichment still fetches and SEC filing references stay stored", async () => {
  const calls: string[] = [];
  const filing: CatalystRow = {
    eventType: "sec_filing_news",
    eventDate: "2026-12-07",
    title: "Example filed Form 8-K",
    publishedAt: null,
    verificationState: "provider_reported",
    sourceName: "SEC EDGAR",
    sourceUrl: "https://www.sec.gov/Archives/edgar/data/1/0001-26-000001-index.htm",
    officialSource: true,
    evidenceOrigin: "stocksist_catalyst",
  };
  const searchHit: CatalystRow = {
    eventType: "news",
    eventDate: "2026-12-07",
    title: "Example event",
    publishedAt: null,
    verificationState: "provider_reported",
    sourceName: "Reuters",
    sourceUrl: "https://www.reuters.com/markets/example-event",
    officialSource: false,
    evidenceOrigin: "fresh_web_search",
  };
  const enrichment = await enrichAuthoritativeCatalystFacts({
    primaryRow: filing,
    supportingRows: [filing, searchHit],
    fetchContent: (url) => fetchAuthoritativeContent(url, { fetchImpl: countingFetch(calls) }),
  });
  assertEquals(filing.sourceUrl?.includes("sec.gov"), true);
  assertEquals(searchHit.sourceUrl, "https://www.reuters.com/markets/example-event");
  assertEquals(calls.some((url) => url.includes("sec.gov")), false);
  assertEquals(calls.includes("https://www.reuters.com/markets/example-event"), true);
  assertEquals(enrichment.facts, []);
  assertEquals(enrichment.contentFetchedUrls.includes(filing.sourceUrl!), false);
  assertEquals(enrichment.deliveryStatus, "sec_access_deferred");
  assertEquals(
    enrichment.fetchAttempts.some((attempt) => attempt.url === filing.sourceUrl && attempt.outcome === "sec_access_deferred"),
    true,
  );
  assertEquals(enrichment.fetchAttempts.some((attempt) => attempt.url === searchHit.sourceUrl), true);
});
