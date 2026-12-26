import { describe, expect, it } from "vitest";
import { reviewedFilingTakeaway } from "../reviewed-takeaway";

const air = {
  kind: "filing" as const,
  symbol: "AIR",
  url: "https://www.sec.gov/Archives/edgar/data/1750/0001104659-26-140617.txt",
};

describe("reviewed filing takeaway", () => {
  it("supplies the verified AIR amendment point for its complete-submission or primary-document URL", () => {
    const expected = "The Amendment provides the required financial statements and pro forma financial information related to the Acquisition.";
    expect(reviewedFilingTakeaway(air)).toBe(expected);
    expect(reviewedFilingTakeaway({ ...air, url: "https://www.sec.gov/Archives/edgar/data/0000001750/000110465926140617/tm2632182d1_8k.htm" })).toBe(expected);
  });

  it("leaves other filings and unverified URLs on the normal source path", () => {
    expect(reviewedFilingTakeaway({ ...air, symbol: "AIAI" })).toBeUndefined();
    expect(reviewedFilingTakeaway({ ...air, kind: "announcement" })).toBeUndefined();
    expect(reviewedFilingTakeaway({ ...air, url: air.url.replace("140617", "139912") })).toBeUndefined();
    expect(reviewedFilingTakeaway({ ...air, url: air.url.replace("/1750/", "/2096362/") })).toBeUndefined();
    expect(reviewedFilingTakeaway({ ...air, url: air.url.replace("www.sec.gov", "example.com") })).toBeUndefined();
  });
});
