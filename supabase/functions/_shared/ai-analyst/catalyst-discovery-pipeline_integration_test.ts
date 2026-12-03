import { assertEquals, assertFalse } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { BraveWebHit } from "./brave-search.ts";
import { enrichAnalystIntelligenceWithFreshCatalystSearch } from "./catalyst-fallback-enrich.ts";
import {
  enrichAuthoritativeCatalystFacts,
  AUTHORITATIVE_ENRICH_MAX_FETCHES,
} from "./catalyst-authoritative-enrich.ts";
import { classifyIssuerOfficialSource } from "./catalyst-issuer-source-trust.ts";
import type { CatalystRow } from "./catalyst-selection.ts";

const SESSION = "2026-10-06";

function basePacket(overrides?: Record<string, unknown>) {
  return {
    symbol: "MRVL",
    MODEL_INTERPRETATION: { catalystAnswerMode: "CURRENT_CATALYST_FIRST" },
    CURRENT_CATALYST_ANALYSIS: {
      movementQuestion: true,
      verifiedPrimary: true,
      primaryCatalyst: {
        title: "MRVL earnings preview sparks rally",
        eventType: "earnings",
        eventDate: SESSION,
        sourceUrl: "https://news.example.com/mrvl-earnings-preview",
        officialSource: false,
      },
    },
    VERIFIED_FACTS: {
      catalystRows: [{
        eventType: "earnings",
        eventDate: SESSION,
        title: "MRVL earnings preview sparks rally",
        publishedAt: `${SESSION}T10:00:00Z`,
        verificationState: "provider_reported",
        sourceName: "news",
        sourceUrl: "https://news.example.com/mrvl-earnings-preview",
        officialSource: false,
        attributionClass: "provider_associated",
        tickerSpecific: true,
      }],
    },
    ...overrides,
  };
}

Deno.test("weak verified internal primary still runs discovery and official IR can win", async () => {
  const searchHits: BraveWebHit[] = [{
    title: "Marvell Technology Group Ltd. Investor Day 2026",
    url: "https://investor.marvell.com/news-events/events/event-details/2026/Investor-Day",
    snippet: "MRVL hosted investor day discussing product roadmap",
  }];
  const searchFn = async () => searchHits;
  const fetchContent = async () => ({
    httpStatus: 200,
    contentType: "text/html",
    body: "<html><body>Executives discussed strategy; no numeric guidance in this page.</body></html>",
  });

  const out = await enrichAnalystIntelligenceWithFreshCatalystSearch(basePacket(), {
    userQuestion: "Why was MRVL up on October 6, 2026?",
    now: new Date(`${SESSION}T15:00:00Z`),
    searchFn: async () => searchHits,
    fetchContent,
  });

  const analysis = out.CURRENT_CATALYST_ANALYSIS as Record<string, unknown>;
  const discovery = out.FRESH_CATALYST_DISCOVERY as Record<string, unknown>;
  assertEquals(discovery.succeeded, true);
  const primary = analysis.primaryCatalyst as Record<string, unknown>;
  assertEquals(String(primary.title).includes("Investor Day"), true);
  assertEquals(primary.officialSource, true);
  const facts = (analysis.catalystEvidenceFacts ?? []) as unknown[];
  assertEquals(facts.length, 0);
  const modelInterp = out.MODEL_INTERPRETATION as Record<string, unknown> | undefined;
  const guidance = String(modelInterp?.catalystAnswerGuidance ?? "");
  assertFalse(guidance.includes("$20"));
});

Deno.test("misleading investor hostname cannot establish official attribution", () => {
  const bad = classifyIssuerOfficialSource(
    "MRVL",
    "https://investor.notmarvell.com/fake-ir/mrvl",
    { title: "Marvell investor day" },
  );
  assertEquals(bad.officialSource, false);
  assertEquals(bad.attributionClass, "unverified");
});

Deno.test("authoritative fetch budget counts failed attempts", async () => {
  const row: CatalystRow = {
    eventType: "investor_day",
    eventDate: SESSION,
    title: "Marvell Investor Day",
    publishedAt: `${SESSION}T12:00:00Z`,
    verificationState: "provider_reported",
    sourceName: "official_company_source",
    sourceUrl: "https://investor.marvell.com/events/2026",
    officialSource: true,
    evidenceOrigin: "fresh_web_search",
  };
  const result = await enrichAuthoritativeCatalystFacts({
    primaryRow: row,
    supportingRows: [row],
    maxFetches: AUTHORITATIVE_ENRICH_MAX_FETCHES,
    fetchContent: (() => {
      let n = 0;
      return async () => {
        n += 1;
        if (n === 1) {
          return {
            httpStatus: 200,
            contentType: "text/html",
            body: `<html><a href="https://investor.marvell.com/news-events/event-details/slide-1.html">slide</a>`
              + `<a href="https://investor.marvell.com/news-events/event-details/slide-2.html">slide2</a></html>`,
          };
        }
        return { httpStatus: 503, contentType: "text/html", body: "" };
      };
    })(),
  });
  assertEquals(result.fetchAttempts.length, AUTHORITATIVE_ENRICH_MAX_FETCHES);
});

Deno.test("no authoritative evidence yields honest limitation guidance", async () => {
  const out = await enrichAnalystIntelligenceWithFreshCatalystSearch(basePacket({
    CURRENT_CATALYST_ANALYSIS: { verifiedPrimary: false, explicitNoVerifiedCatalyst: true },
    VERIFIED_FACTS: { catalystRows: [] },
  }), {
    userQuestion: "Why was MRVL up on October 6, 2026?",
    now: new Date(`${SESSION}T15:00:00Z`),
    searchFn: async () => [],
  });
  const analysis = out.CURRENT_CATALYST_ANALYSIS as Record<string, unknown>;
  assertEquals(analysis.verifiedPrimary, false);
  const modelInterp = out.MODEL_INTERPRETATION as Record<string, unknown> | undefined;
  const guidance = String(modelInterp?.catalystAnswerGuidance ?? "");
  assertEquals(guidance.includes("did not verify"), true);
});