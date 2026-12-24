import { describe, expect, it } from "vitest";
import { parseSecArchiveUrl, secArchiveMatchesFiling } from "../sec-archive";

describe("SEC archive URLs", () => {
  it("accepts complete-submission txt links used by the public feed", () => {
    const parsed = parseSecArchiveUrl("https://www.sec.gov/Archives/edgar/data/1703056/0001628280-26-081143.txt");
    expect(parsed).toMatchObject({ cik: "1703056", accession: "0001628280-26-081143" });
    expect(secArchiveMatchesFiling(
      "https://www.sec.gov/Archives/edgar/data/1703056/0001628280-26-081143.txt",
      "sec:0001628280-26-081143:ADT",
      "ADT",
    )?.accessionDigits).toBe("000162828026081143");
  });

  it("accepts undashed accession directories", () => {
    expect(parseSecArchiveUrl("https://www.sec.gov/Archives/edgar/data/123/123456789026000001/report.htm")?.accession)
      .toBe("1234567890-26-000001");
  });

  it("rejects spoofed hosts and mismatched accessions", () => {
    expect(parseSecArchiveUrl("https://www.sec.gov.evil.example/Archives/edgar/data/1703056/0001628280-26-081143.txt")).toBeNull();
    expect(secArchiveMatchesFiling(
      "https://www.sec.gov/Archives/edgar/data/1703056/0001628280-26-081143.txt",
      "sec:0001628280-26-081144:ADT",
      "ADT",
    )).toBeNull();
  });
});
