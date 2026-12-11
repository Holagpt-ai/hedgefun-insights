import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  classifyCatalystRowAttribution,
  classifyIssuerOfficialSource,
} from "./catalyst-issuer-source-trust.ts";

/** Parity with src/lib/ai-analyst/__tests__/catalyst-issuer-source-trust.test.ts */
const CASES = [
  {
    name: "legitimate verified corporate IR domain",
    symbol: "MRVL",
    url: "https://investor.marvell.com/news-events/press-releases/detail/2026/investor-day",
    title: "Marvell Technology Group Ltd. Investor Day",
    officialSource: true,
    attributionClass: "direct",
  },
  {
    name: "unrelated investor.* domain mentioning ticker",
    symbol: "NVDA",
    url: "https://investor.example.com/nvidia-outlook",
    title: "NVIDIA raises data center outlook",
    officialSource: false,
    attributionClass: "unverified",
  },
  {
    name: "unrelated ir.* domain mentioning company",
    symbol: "NVDA",
    url: "https://ir.random-news.org/nvda-guidance",
    title: "NVIDIA Corporation guidance update",
    officialSource: false,
    attributionClass: "unverified",
  },
  {
    name: "lookalike corporate domain",
    symbol: "NVDA",
    url: "https://investor.nvida-fake.com/earnings",
    title: "NVIDIA earnings beat",
    officialSource: false,
    attributionClass: "unverified",
  },
  {
    name: "unknown issuer-domain association",
    symbol: "ABC",
    url: "https://investor.abccorp.com/press/q3-earnings",
    title: "ABC Corp reports Q3 earnings beat",
    officialSource: false,
    attributionClass: "unverified",
  },
  {
    name: "SEC with issuer in title",
    symbol: "XYZ",
    url: "https://www.sec.gov/Archives/edgar/data/123/8k.htm",
    title: "XYZ files 8-K regarding agreement",
    officialSource: true,
    attributionClass: "direct",
  },
  {
    name: "SEC without issuer match",
    symbol: "NVDA",
    url: "https://www.sec.gov/Archives/edgar/data/999/form.htm",
    title: "Other company quarterly report",
    officialSource: false,
    attributionClass: "unverified",
  },
] as const;

for (const c of CASES) {
  Deno.test(`classifyIssuerOfficialSource — ${c.name}`, () => {
    const trust = classifyIssuerOfficialSource(c.symbol, c.url, { title: c.title });
    assertEquals(trust.officialSource, c.officialSource);
    assertEquals(trust.attributionClass, c.attributionClass);
  });
}

Deno.test("misleading investor hostname cannot establish official attribution", () => {
  const bad = classifyIssuerOfficialSource(
    "MRVL",
    "https://investor.notmarvell.com/fake-ir/mrvl",
    { title: "Marvell investor day" },
  );
  assertEquals(bad.officialSource, false);
  assertEquals(bad.attributionClass, "unverified");
});

Deno.test("unknown domain with issuer title is provider_associated via row attribution", () => {
  const row = classifyCatalystRowAttribution("ABC", {
    title: "ABC Corp reports Q3 earnings beat",
    sourceUrl: "https://investor.abccorp.com/press/q3-earnings",
  });
  assertEquals(row.officialSource, false);
  assertEquals(row.attributionClass, "provider_associated");
  assertEquals(row.tickerSpecific, true);
});