import { describe, expect, it } from "vitest";
import { selectHomepageFilings, type FilingRow } from "../homepage-filing-selection";

const row: FilingRow = {
  id: "a", dedupe_key: "sec:1234567890-26-000001:AAPL", symbol: "AAPL",
  title: "AAPL filed Form 10-Q", source_name: "SEC EDGAR",
  source_url: "https://www.sec.gov/Archives/edgar/data/123/123456789026000001/report.htm",
  provider: "sec_edgar", event_date: "2026-12-16", attribution_class: null, ticker_specific: null,
};
describe("homepage filing selection", () => {
  it("includes matched SEC forms with official archive links", () => {
    expect(selectHomepageFilings([row])[0]).toMatchObject({ symbol: "AAPL", kind: "filing" });
  });
  it("rejects mismatched accession, ticker, host, and form", () => {
    for (const patch of [
      { dedupe_key: "sec:1234567890-26-000002:AAPL" }, { symbol: "MSFT" },
      { source_url: "https://www.sec.gov.evil.example/Archives/edgar/data/123/123456789026000001/report.htm" },
      { title: "AAPL filed Form 4" },
    ]) expect(selectHomepageFilings([{ ...row, ...patch }])).toEqual([]);
  });
  it("requires direct ticker attribution for company announcements", () => {
    const ir = { ...row, id: "b", provider: "company_ir", source_url: "https://investor.example.com/news", title: "Announcement" };
    expect(selectHomepageFilings([ir])).toEqual([]);
    expect(selectHomepageFilings([{ ...ir, attribution_class: "direct", ticker_specific: true }])[0].kind).toBe("announcement");
  });
  it("deduplicates and sorts dates", () => {
    expect(selectHomepageFilings([row, row, { ...row, id: "b", event_date: "2026-12-17" }]).map(x => x.id)).toEqual(["b", "a"]);
  });
});
