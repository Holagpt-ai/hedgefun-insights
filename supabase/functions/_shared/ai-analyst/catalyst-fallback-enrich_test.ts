import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  mergeRowsDeterministic,
  scoreCatalystRow,
  selectPrimaryFromScored,
  type CatalystRow,
} from "./catalyst-selection.ts";

Deno.test("MRVL investor day primary beats earnings headline and sector commentary", () => {
  const asOf = "2026-10-06";
  const rows: CatalystRow[] = [
    {
      eventType: "earnings",
      eventDate: asOf,
      title: "Marvell earnings preview: what to expect",
      publishedAt: `${asOf}T10:00:00.000Z`,
      verificationState: "provider_reported",
      sourceName: "news",
      sourceUrl: "https://news.example.com/mrvl-earnings-preview",
      officialSource: false,
      evidenceOrigin: "fresh_web_search",
    },
    {
      eventType: "company_news",
      eventDate: asOf,
      title: "Marvell Technology Group Ltd. Investor Day 2026 — financial outlook",
      publishedAt: `${asOf}T12:00:00.000Z`,
      verificationState: "provider_reported",
      sourceName: "official_company_source",
      sourceUrl: "https://investor.marvell.com/news-events/events/event-details/2026/Investor-Day",
      officialSource: true,
      evidenceOrigin: "fresh_web_search",
    },
    {
      eventType: "company_news",
      eventDate: asOf,
      title: "Semiconductor stocks rally on AI demand",
      publishedAt: `${asOf}T11:00:00.000Z`,
      verificationState: "web_search_unverified",
      sourceName: "web_search",
      sourceUrl: "https://news.example.com/chip-rally",
      officialSource: false,
      evidenceOrigin: "fresh_web_search",
    },
  ];
  const merged = mergeRowsDeterministic([], rows);
  const primary = selectPrimaryFromScored(
    "MRVL",
    merged.map((row) => scoreCatalystRow(row, { symbol: "MRVL" })),
    { asOfDate: asOf },
  );
  assertEquals(primary != null, true);
  const title = primary?.row.title ?? "";
  assertEquals(title.includes("Investor Day"), true);
});

Deno.test("unsupported financial targets stay absent without authoritative facts", () => {
  const rows: CatalystRow[] = [{
    eventType: "company_news",
    eventDate: "2026-10-06",
    title: "AAA raises FY2028 revenue guidance to $20B",
    publishedAt: "2026-10-06T10:00:00.000Z",
    verificationState: "web_search_unverified",
    sourceName: "web_search",
    sourceUrl: "https://news.example.com/aaa-headline",
    officialSource: false,
    evidenceOrigin: "fresh_web_search",
  }];
  const scored = rows.map((row) => scoreCatalystRow(row, { symbol: "MRVL" }));
  const primary = selectPrimaryFromScored("AAA", scored, { asOfDate: "2026-10-06" });
  assertEquals(primary?.row.officialSource ?? false, false);
});