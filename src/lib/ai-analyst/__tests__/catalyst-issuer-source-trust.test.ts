import { describe, expect, it } from "vitest";
import {
  classifyCatalystRowAttribution,
  classifyIssuerOfficialSource,
} from "@/lib/ai-analyst/catalyst-issuer-source-trust";

/** Shared fixture expectations — mirrored in Deno catalyst-issuer-source-trust_test.ts */
const CASES = {
  legitimateIr: {
    symbol: "MRVL",
    url: "https://investor.marvell.com/news-events/press-releases/detail/2026/investor-day",
    title: "Marvell Technology Group Ltd. Investor Day",
    expect: { officialSource: true, attributionClass: "direct" as const },
  },
  unrelatedInvestorPrefix: {
    symbol: "NVDA",
    url: "https://investor.example.com/nvidia-outlook",
    title: "NVIDIA raises data center outlook",
    expect: { officialSource: false, attributionClass: "unverified" as const },
  },
  unrelatedIrPrefix: {
    symbol: "NVDA",
    url: "https://ir.random-news.org/nvda-guidance",
    title: "NVIDIA Corporation guidance update",
    expect: { officialSource: false, attributionClass: "unverified" as const },
  },
  lookalikeCorporate: {
    symbol: "NVDA",
    url: "https://investor.nvida-fake.com/earnings",
    title: "NVIDIA earnings beat",
    expect: { officialSource: false, attributionClass: "unverified" as const },
  },
  unknownIssuerDomain: {
    symbol: "ABC",
    url: "https://investor.abccorp.com/press/q3-earnings",
    title: "ABC Corp reports Q3 earnings beat",
    expect: { officialSource: false, attributionClass: "unverified" as const },
  },
  secWithIssuer: {
    symbol: "XYZ",
    url: "https://www.sec.gov/Archives/edgar/data/123/8k.htm",
    title: "XYZ files 8-K regarding agreement",
    expect: { officialSource: true, attributionClass: "direct" as const },
  },
  secWithoutIssuer: {
    symbol: "NVDA",
    url: "https://www.sec.gov/Archives/edgar/data/999/form.htm",
    title: "Other company quarterly report",
    expect: { officialSource: false, attributionClass: "unverified" as const },
  },
} as const;

describe("classifyIssuerOfficialSource — issuer domain association", () => {
  for (const [name, c] of Object.entries(CASES)) {
    it(name, () => {
      const trust = classifyIssuerOfficialSource(c.symbol, c.url, { title: c.title });
      expect(trust.officialSource).toBe(c.expect.officialSource);
      expect(trust.attributionClass).toBe(c.expect.attributionClass);
    });
  }

  it("unknown ticker on legitimate third-party domain stays unverified", () => {
    const trust = classifyIssuerOfficialSource("ZZZ", "https://www.apple.com/newsroom/", {
      title: "ZZZ unrelated",
    });
    expect(trust.officialSource).toBe(false);
    expect(trust.attributionClass).toBe("unverified");
  });

  it("title-only association on unknown domain is provider_associated not direct", () => {
    const row = classifyCatalystRowAttribution("ABC", {
      title: "ABC Corp reports Q3 earnings beat",
      sourceUrl: "https://investor.abccorp.com/press/q3-earnings",
    });
    expect(row.officialSource).toBe(false);
    expect(row.attributionClass).toBe("provider_associated");
    expect(row.tickerSpecific).toBe(true);
  });
});