import { describe, expect, it } from "vitest";
import { filingPreview, filingPublication } from "@/lib/filings/filing-preview";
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
  it("accepts the public feed complete-submission txt URL", () => {
    const adt: FilingRow = {
      ...row,
      id: "2083cf7f-7995-47e6-a094-e831ded40cf3",
      dedupe_key: "sec:0001628280-26-081143:ADT",
      symbol: "ADT",
      title: "ADT filed Form 8-K",
      source_url: "https://www.sec.gov/Archives/edgar/data/1703056/0001628280-26-081143.txt",
      event_date: "2026-12-23",
    };
    expect(selectHomepageFilings([adt])[0]).toMatchObject({ symbol: "ADT", kind: "filing", date: "2026-12-23" });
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

it("uses reported timestamps and SEC item metadata without inventing an announcement", () => {
  const filing = selectHomepageFilings([{
    ...row, title: "AAPL filed Form 8-K", description: "Form 8-K — Items 5.07 and 9.01",
    published_at: "2026-12-23T17:30:00Z",
  }])[0];
  expect(filingPreview(filing, "en")).toBe("Shareholder voting results");
  expect(filingPublication(filing.publishedAt, "en", Date.parse("2026-12-23T17:45:00Z")))
    .toMatchObject({ easternDate: "2026-12-23", clock: "12:30 PM EST", age: "15 min. ago" });
  expect(filingPublication(null, "en")).toBeNull();
});
